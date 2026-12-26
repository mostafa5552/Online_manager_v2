/* ملعب 3D بمكتبة three.js — بيرسم نفس حركة اللاعيبة والكورة بتاعة محرك الماتش (الرسم بس اللي اتغير) */
(function () {
  const PW = 68, PL = 105;                       // مقاس الملعب بالمتر
  const luma = c => { const x = parseInt(c.slice(1, 3), 16), y = parseInt(c.slice(3, 5), 16), z = parseInt(c.slice(5, 7), 16); return .3 * x + .59 * y + .11 * z; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  class Match3D {
    constructor(W, H, F, seed) {
      const T = window.THREE; this.T = T; this.W = W; this.H = H; this.F = F;
      this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H;
      const r = this.r = new T.WebGLRenderer({canvas:this.canvas, antialias:true, preserveDrawingBuffer:true});
      r.setPixelRatio(1); r.setSize(W, H, false);
      const sc = this.scene = new T.Scene();
      this.cam = new T.PerspectiveCamera(52, W / H, .5, 400);
      this.cam.position.set(0, 40, 30); this.look = new T.Vector3(0, 0, 0); this.camPos = new T.Vector3(0, 40, 30);
      // وقت اليوم والطقس حسب رقم الماتش
      const mode = seed % 6 < 2 ? 'day' : seed % 6 < 4 ? 'dusk' : 'night', rain = seed % 3 === 0;
      const sky = {day:0x8fc4ff, dusk:0xe9906a, night:0x050a1c}[mode];
      sc.background = new T.Color(sky); sc.fog = new T.Fog(sky, 90, 230);
      const hemi = new T.HemisphereLight(mode === 'night' ? 0x8fa8ff : 0xffffff, 0x2d5a34, mode === 'night' ? .55 : mode === 'dusk' ? .75 : .95); sc.add(hemi);
      const sun = new T.DirectionalLight(mode === 'dusk' ? 0xffc48a : 0xffffff, mode === 'night' ? .55 : .85); sun.position.set(-30, 60, 25); sc.add(sun);
      this.mode = mode; this.rain = rain;
      this.buildPitch(); this.buildStadium(mode); this.buildGoals();
      if (rain) this.buildRain();
      this.ball = this.buildBall(); sc.add(this.ball.g);
      this.kitKey = ''; this.figs = new Map(); this.numTex = new Map(); this.phase = 0;
    }
    // ---------- الملعب ----------
    buildPitch() {
      const T = this.T, c = document.createElement('canvas'); c.width = 800; c.height = 1170; const g = c.getContext('2d'), k = 10;
      const X = m => (m + 40) * k, Z = m => (m + 58.5) * k;
      g.fillStyle = '#2f7a3c'; g.fillRect(0, 0, 800, 1170);
      for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#2b7137' : '#33843f'; g.fillRect(X(-PW / 2), Z(-PL / 2 + i * PL / 14), PW * k, PL / 14 * k + 1); }
      g.strokeStyle = '#fff'; g.lineWidth = 2.6; g.globalAlpha = .92;
      g.strokeRect(X(-PW / 2), Z(-PL / 2), PW * k, PL * k);
      g.beginPath(); g.moveTo(X(-PW / 2), Z(0)); g.lineTo(X(PW / 2), Z(0)); g.stroke();
      g.beginPath(); g.arc(X(0), Z(0), 9.15 * k, 0, 7); g.stroke(); g.beginPath(); g.arc(X(0), Z(0), 3, 0, 7); g.fillStyle = '#fff'; g.fill();
      for (const d of [-1, 1]) {
        const gl = d * PL / 2;
        g.strokeRect(X(-20.16), Z(d < 0 ? gl : gl - 16.5), 40.32 * k, 16.5 * k);
        g.strokeRect(X(-9.16), Z(d < 0 ? gl : gl - 5.5), 18.32 * k, 5.5 * k);
        g.beginPath(); g.arc(X(0), Z(gl - d * 11), 3, 0, 7); g.fill();
        g.beginPath(); g.arc(X(0), Z(gl - d * 11), 9.15 * k, d < 0 ? 0.64 : Math.PI + 0.64, d < 0 ? Math.PI - 0.64 : 2 * Math.PI - 0.64); g.stroke();
      }
      const tex = new T.CanvasTexture(c);
      const m = new T.Mesh(new T.PlaneGeometry(80, 117), new T.MeshLambertMaterial({map:tex}));
      m.rotation.x = -Math.PI / 2; this.scene.add(m);
      const ground = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshLambertMaterial({color:0x1d3f25})); ground.rotation.x = -Math.PI / 2; ground.position.y = -.05; this.scene.add(ground);
    }
    buildStadium(mode) {
      const T = this.T, c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
      g.fillStyle = '#1a1414'; g.fillRect(0, 0, 256, 64);
      const cols = ['#c8102e', '#f2f2f2', '#d4af37', '#2a2a2a', '#8a1c25', '#e6d8a8'];
      for (let i = 0; i < 1100; i++) { g.fillStyle = cols[(Math.random() * cols.length) | 0]; g.fillRect(Math.random() * 256, Math.random() * 64, 3, 3); }
      const tex = new T.CanvasTexture(c); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(6, 1);
      const mat = new T.MeshLambertMaterial({map:tex});
      const sides = [[0, -PL / 2 - 9, 0, PW + 40, 0], [0, PL / 2 + 9, Math.PI, PW + 40, 0], [-PW / 2 - 9, 0, Math.PI / 2, PL + 20, 0], [PW / 2 + 9, 0, -Math.PI / 2, PL + 20, 0]];
      for (const [x, z, ry, len] of sides) {
        const m = new T.Mesh(new T.PlaneGeometry(len, 20), mat);
        m.position.set(x, 9, z); m.rotation.y = ry; m.rotation.x = -.55; this.scene.add(m);   // مدرج مائل
        const wall = new T.Mesh(new T.BoxGeometry(len, 1.2, .4), new T.MeshLambertMaterial({color:0x2a2020})); wall.position.set(x * .985, .6, z * .985); wall.rotation.y = ry; this.scene.add(wall);
      }
      // كشافات
      for (const [x, z] of [[-PW / 2 - 12, -PL / 2 - 12], [PW / 2 + 12, -PL / 2 - 12], [-PW / 2 - 12, PL / 2 + 12], [PW / 2 + 12, PL / 2 + 12]]) {
        const pole = new T.Mesh(new T.CylinderGeometry(.4, .6, 32, 6), new T.MeshLambertMaterial({color:0x555555})); pole.position.set(x, 16, z); this.scene.add(pole);
        const lamp = new T.Mesh(new T.BoxGeometry(5, 2.5, 1), new T.MeshBasicMaterial({color: mode === 'day' ? 0xdddddd : 0xfff3c0})); lamp.position.set(x, 32, z); lamp.lookAt(0, 0, 0); this.scene.add(lamp);
      }
    }
    buildGoals() {
      const T = this.T, white = new T.MeshLambertMaterial({color:0xffffff}), net = new T.MeshBasicMaterial({color:0xffffff, wireframe:true, transparent:true, opacity:.35});
      for (const d of [-1, 1]) {
        const z = d * PL / 2, gp = new T.Group();
        for (const x of [-3.66, 3.66]) { const p = new T.Mesh(new T.CylinderGeometry(.06, .06, 2.44, 8), white); p.position.set(x, 1.22, 0); gp.add(p); }
        const bar = new T.Mesh(new T.CylinderGeometry(.06, .06, 7.32, 8), white); bar.rotation.z = Math.PI / 2; bar.position.set(0, 2.44, 0); gp.add(bar);
        const back = new T.Mesh(new T.BoxGeometry(7.32, 2.44, 2.2, 10, 5, 4), net); back.position.set(0, 1.22, d * 1.1); gp.add(back);
        gp.position.z = z; this.scene.add(gp);
      }
    }
    buildRain() {
      const T = this.T, n = 1400, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = (Math.random() - .5) * 90; a[i * 3 + 1] = Math.random() * 40; a[i * 3 + 2] = (Math.random() - .5) * 130; }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(a, 3));
      this.rainPts = new T.Points(geo, new T.PointsMaterial({color:0xbfd4ff, size:.16, transparent:true, opacity:.7})); this.scene.add(this.rainPts);
    }
    buildBall() {
      const T = this.T, c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#111';
      for (const [x, y] of [[10, 10], [42, 12], [26, 32], [54, 40], [12, 50], [34, 56]]) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
      const grp = new T.Group(), mesh = new T.Mesh(new T.SphereGeometry(.36, 14, 12), new T.MeshLambertMaterial({map:new T.CanvasTexture(c)}));
      const shadow = new T.Mesh(new T.CircleGeometry(.42, 12), new T.MeshBasicMaterial({color:0x000000, transparent:true, opacity:.35})); shadow.rotation.x = -Math.PI / 2; shadow.position.y = .02;
      this.scene.add(shadow); grp.add(mesh); return {g:grp, mesh, shadow};
    }
    // ---------- اللاعب ----------
    numTexture(n, dark) {
      const key = n + (dark ? 'd' : 'l');
      if (!this.numTex.has(key)) { const T = this.T, c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.font = 'bold 46px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = dark ? '#111' : '#fff'; g.fillText(n, 32, 34); this.numTex.set(key, new T.CanvasTexture(c)); }
      return this.numTex.get(key);
    }
    nameTag(txt, col) {
      const key = txt + col; this.tagTex = this.tagTex || new Map(); let t = this.tagTex.get(key);
      if (!t) {
        const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
        x.font = 'bold 30px Cairo, Arial, sans-serif'; const w = Math.min(244, x.measureText(txt).width + 30);
        x.fillStyle = col; x.strokeStyle = '#ffffff'; x.lineWidth = 3; x.beginPath(); x.roundRect ? x.roundRect(128 - w / 2, 8, w, 48, 14) : x.rect(128 - w / 2, 8, w, 48); x.fill(); x.stroke();
        x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 128, 33, 230);
        t = new this.T.CanvasTexture(c); this.tagTex.set(key, t);
      }
      return t;
    }
    makeFigure(p) {
      const T = this.T, gk = p.gk;
      const kit0 = (this.kits || window.kitsFor({}))[p.s], hx = c => parseInt(c.slice(1), 16);
      const kit = gk ? (kit0.gk || {shirt:'#10b981', shirt2:'#065f46', shorts:'#222222', socks:'#10b981', pattern:'plain'}) : kit0;
      const shirt = hx(kit.shirt), shorts = hx(kit.shorts), socks = hx(kit.socks);
      if (!this.kitTex) this.kitTex = {};
      const kk = p.s + (gk ? 'g' : '') + JSON.stringify(kit);
      if (!this.kitTex[kk]) { const c = document.createElement('canvas'); c.width = c.height = 128; drawKitPattern(c.getContext('2d'), 128, 128, kit); this.kitTex[kk] = new T.CanvasTexture(c); }
      const shirtMat = new T.MeshLambertMaterial({map:this.kitTex[kk]});
      const L = window.lookFor(p.info, p.pid), SK = [0xf6d3b3, 0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0x4a2c17], HC = [0x111111, 0x2b1a0e, 0x5a3a1a, 0xd9b45a, 0xb5561f, 0x9a9a9a];
      const skin = SK[L.skin], hair = HC[L.hc];
      const mat = c => new T.MeshLambertMaterial({color:c}), g = new T.Group(), body = new T.Group(); g.add(body);
      const add = (geo, m, x, y, z, par) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); (par || body).add(o); return o; };
      // جسم صغير مدوّر + حزام أسود زي الشخصيات الكرتونية
      add(new T.CylinderGeometry(.27, .24, .46, 16), shirtMat, 0, .9, 0);
      add(new T.CylinderGeometry(.255, .255, .07, 16), mat(0x111111), 0, .72, 0);
      add(new T.CylinderGeometry(.24, .26, .24, 14), mat(shorts), 0, .58, 0);
      // رأس كبير
      const HY = 1.5, HR = .4;
      const head = add(new T.SphereGeometry(HR, 20, 16), mat(skin), 0, HY, 0); head.scale.set(1, .96, .95);
      const eye = sx => { add(new T.SphereGeometry(.1, 12, 10), mat(0xffffff), sx * .15, HY + .04, .33); add(new T.SphereGeometry(.052, 10, 8), mat(0x111111), sx * .15, HY + .03, .415); add(new T.SphereGeometry(.018, 6, 6), mat(0xffffff), sx * .15 + .015, HY + .05, .455); };
      eye(-1); eye(1);
      add(new T.SphereGeometry(.05, 8, 6), mat(SK[Math.min(5, L.skin + 1)]), 0, HY - .06, .385);                                 // أنف
      const mouth = add(new T.TorusGeometry(.085, .014, 6, 12, Math.PI), mat(0x5a1a1a), 0, HY - .17, .36); mouth.rotation.z = Math.PI;      // ابتسامة
      add(new T.SphereGeometry(.07, 8, 6), mat(skin), -HR + .01, HY, 0).scale.set(.6, 1, 1); add(new T.SphereGeometry(.07, 8, 6), mat(skin), HR - .01, HY, 0).scale.set(.6, 1, 1);   // ودان
      if (L.beard) { const b = add(new T.SphereGeometry(HR + .015, 18, 10, 0, Math.PI * 2, Math.PI * .56, Math.PI * .44), mat(hair), 0, HY, .01); b.scale.set(1, .96, .95); }
      // قصّة الشعر
      const H = L.hair, hm = mat(hair);
      if (H === 1 || H === 5 || H === 6 || H === 7) { const cap = add(new T.SphereGeometry(HR + .03, 18, 10, 0, Math.PI * 2, 0, Math.PI * .5), hm, 0, HY + .04, -.03); cap.rotation.x = -.18; }
      if (H === 2) add(new T.SphereGeometry(HR + .16, 14, 12), hm, 0, HY + .12, -.08);
      if (H === 3) for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; add(new T.SphereGeometry(.15, 8, 6), hm, Math.cos(a) * .22, HY + .32 + (i % 2) * .04, Math.sin(a) * .2 - .04); }
      if (H === 3) add(new T.SphereGeometry(.2, 8, 6), hm, 0, HY + .38, -.03);
      if (H === 4) for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, c = add(new T.ConeGeometry(.08, .26, 6), hm, Math.cos(a) * .2, HY + .4, Math.sin(a) * .18 - .03); c.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5); }
      if (H === 5) add(new T.BoxGeometry(.62, .55, .14), hm, 0, HY - .12, -.3);
      if (H === 6) add(new T.SphereGeometry(.15, 10, 8), hm, 0, HY + .52, -.08);
      if (H === 7) add(new T.BoxGeometry(.5, .09, .1), hm, -.06, HY + .3, .3);
      if (H === 8) add(new T.BoxGeometry(.09, .2, .6), hm, 0, HY + .42, -.02);
      // دراعات + إيدين
      const arm = x => { const a = new T.Group(); a.position.set(x, 1.04, 0); add(new T.CylinderGeometry(.07, .06, .3, 8), shirtMat, 0, -.15, 0, a); add(new T.SphereGeometry(.085, 10, 8), mat(gk ? 0xffe14d : skin), 0, -.33, 0, a); body.add(a); return a; };
      // رجلين قصيرة + شراب + حذاء ملوّن
      const dark = luma(kit.shirt) < 90, boot = dark ? 0xff7a1a : 0xf5f5f5;
      const leg = x => { const l = new T.Group(); l.position.set(x, .46, 0); add(new T.CylinderGeometry(.1, .09, .16, 8), mat(shorts), 0, -.04, 0, l); add(new T.CylinderGeometry(.075, .07, .26, 8), mat(socks), 0, -.2, 0, l); const b = add(new T.SphereGeometry(.12, 10, 8), mat(boot), 0, -.36, .05, l); b.scale.set(.95, .62, 1.45); body.add(l); return l; };
      const parts = {body, armL:arm(-.34), armR:arm(.34), legL:leg(-.13), legR:leg(.13)};
      const num = new T.Mesh(new T.PlaneGeometry(.3, .3), new T.MeshBasicMaterial({map:this.numTexture(p.num, luma(kit.shirt) > 150), transparent:true})); num.position.set(0, .92, -.26); num.rotation.y = Math.PI; body.add(num);
      const shadow = new T.Mesh(new T.CircleGeometry(.45, 12), new T.MeshBasicMaterial({color:0x000000, transparent:true, opacity:.32})); shadow.rotation.x = -Math.PI / 2; shadow.position.y = .02; g.add(shadow);
      const ring = new T.Mesh(new T.RingGeometry(.52, .64, 20), new T.MeshBasicMaterial({color:0x22f5d4, transparent:true, opacity:.9, side:T.DoubleSide})); ring.rotation.x = -Math.PI / 2; ring.position.y = .04; ring.visible = false; g.add(ring);
      let tag = null;
      if (p.nm) { tag = new T.Sprite(new T.SpriteMaterial({map:this.nameTag(window.T ? window.T(p.nm) : p.nm, p.s === 'h' ? 'rgba(200,16,46,.92)' : 'rgba(31,41,55,.92)'), transparent:true, depthTest:false})); tag.scale.set(1.5, .375, 1); tag.position.y = 2.3; tag.renderOrder = 9; g.add(tag); }
      g.scale.setScalar(1.35); this.scene.add(g); return {g, ...parts, ring, tag, ph:p.seed * 6, yaw:p.s === 'h' ? 0 : Math.PI, num:p.num, kit:this.kitKey, nm:p.nm || '', pid:p.pid || 0};
    }
    setCam(m) { this.camMode = m; this.curMode = null; }
    // ---------- كل فريم ----------
    render(M, ts, dt, F) {
      const T = this.T, P = M.P, k = PW / F.w, kz = PL / F.h, cx = F.x + F.w / 2, cz = F.y + F.h / 2;
      const wx = x => (x - cx) * k, wz = y => (y - cz) * kz;
      // مسح اللي خرج
      for (const [key, f] of this.figs) if (!P.has(key)) { this.scene.remove(f.g); this.figs.delete(key); }
      for (const [key, p] of P) {
        let f = this.figs.get(key); if (!f || f.num !== p.num || f.kit !== this.kitKey || f.nm !== (p.nm || '') || f.pid !== (p.pid || 0)) { if (f) this.scene.remove(f.g); f = this.makeFigure(p); this.figs.set(key, f); }
        const sp = Math.hypot(p.vx, p.vy) * k, tx = wx(p.x), tz = wz(p.y);
        f.g.position.set(tx, 0, tz);
        // الاتجاه: ناحية الحركة، أو ناحية الكورة لو واقف
        const bx = wx(M.ball.x), bz = wz(M.ball.y);
        const want = sp > .6 ? Math.atan2(p.vx * k, p.vy * kz) : Math.atan2(bx - tx, bz - tz);
        let d = want - f.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); f.yaw += d * Math.min(1, dt * 7); f.g.rotation.y = f.yaw;
        f.ph += sp * dt * 2.3;
        const amp = Math.min(.95, sp / 5.5), sw = Math.sin(f.ph) * amp;
        f.legL.rotation.x = sw; f.legR.rotation.x = -sw; f.armL.rotation.x = -sw * .8; f.armR.rotation.x = sw * .8;
        f.body.rotation.x = Math.min(.18, sp / 40); f.body.position.y = Math.abs(Math.cos(f.ph)) * .035 * Math.min(1, sp / 3);
        f.body.rotation.z = 0;
        if (p.gk && p.dive > 0) {                                   // ارتماء الحارس
          const side = Math.sign((p.diveTo?.x ?? p.x) - p.x) || 1;
          f.body.rotation.z = -side * 1.25; f.body.position.y = .35; f.armL.rotation.x = f.armR.rotation.x = Math.PI; f.legL.rotation.x = f.legR.rotation.x = 0;
        }
        if (M.script?.tackler === p) { f.body.rotation.x = .9; f.body.position.y = .2; f.legL.rotation.x = -1.3; }   // زحلقة
        f.ring.visible = p === M.owner; if (f.ring.visible) f.ring.rotation.z += dt;
      }
      // الكورة
      const b = M.ball, h = .36 + b.z * .06;
      this.ball.g.position.set(wx(b.x), h, wz(b.y));
      const fl = M.flight; const spd = fl ? 9 : M.owner ? Math.hypot(M.owner.vx, M.owner.vy) * k : 0;
      this.ball.mesh.rotation.x += spd * dt * 2.5; this.ball.mesh.rotation.z += spd * dt * .6;
      this.ball.shadow.position.set(wx(b.x) + h * .3, .03, wz(b.y)); this.ball.shadow.scale.setScalar(Math.max(.5, 1.3 - h * .12));
      // ---------- الكاميرا ----------
      const side = (M.data && M.data.mine === 'a') ? -1 : 1, sc = M.script || {}, bxw = wx(b.x), bzw = wz(b.y);
      if (this.pbz === undefined) { this.pbz = bzw; this.svz = 0; this.fz = bzw; this.fx = bxw; this.cp = new T.Vector3(side * 48, 20, bzw); this.cl = new T.Vector3(0, 0, bzw); this.autoT = 0; }
      const vz = (bzw - this.pbz) / Math.max(dt, .001); this.pbz = bzw; this.svz += (vz - this.svz) * Math.min(1, dt * 2);
      const kf = Math.min(1, dt * 2.4); this.fz += (bzw + clamp(this.svz * .45, -9, 9) - this.fz) * kf; this.fx += (bxw - this.fx) * kf;
      let mode = this.camMode || 'auto';
      if (mode === 'auto') {                                     // إخراج تلفزيوني: لقطة حسب الحدث
        let want = 'tv';
        if (sc.pen || (sc.shot && !sc.free)) want = 'goal'; else if (sc.cheer && M.pause > 0) want = 'celebrate'; else if (sc.free || sc.corner) want = 'tvclose';
        this.autoT -= dt; if (want !== this.autoMode && (this.autoT <= 0 || want === 'goal')) { this.autoMode = want; this.autoT = 2.2; }
        mode = this.autoMode || 'tv';
      }
      const fz = clamp(this.fz, -44, 44), fx = this.fx; let pos, look, fov;
      if (mode === 'coach') { pos = [side * (PW / 2 + 3), 3.2, clamp(fz * .35, -18, 18)]; look = [-side * 4, 1.3, fz]; fov = 62; }
      else if (mode === 'crowd') { if (this.crowdEnd === undefined || (Math.sign(fz) === this.crowdEnd && Math.abs(fz) > 22)) this.crowdEnd = fz >= 0 ? -1 : 1; pos = [-side * 10, 9, this.crowdEnd * (PL / 2 + 9)]; look = [0, 0, fz * .75]; fov = 48; }
      else if (mode === 'goal') { const gs = sc.ev ? (sc.ev.s === 'h' ? -1 : 1) : (Math.sign(fz) || 1); pos = [clamp(fx * .5, -12, 12), 3.6, gs * (PL / 2 + 8)]; look = [fx * .6, 1.3, gs * (PL / 2 - 14)]; fov = 56; }
      else if (mode === 'celebrate' && sc.cheer) { const cx = wx(sc.cheer.x), cz = wz(sc.cheer.y); pos = [cx + side * 9, 2.4, cz]; look = [cx, 1.7, cz]; fov = 50; }
      else if (mode === 'top') { pos = [side * 6, 72, fz * .6 + .1]; look = [0, 0, fz * .6]; fov = 46; }
      else { const close = mode === 'tvclose'; pos = [side * 48, close ? 15 : 20, fz]; look = [clamp(fx * .85, -30, 30), 0, fz]; fov = close ? 32 : Math.abs(fz) > 38 ? 34 : 40; }
      if (this.curMode !== mode) { this.curMode = mode; this.cp.set(...pos); this.cl.set(...look); this.cam.fov = fov; }   // قطع مباشر بين اللقطات
      const kc = Math.min(1, dt * 3.2); this.cp.x += (pos[0] - this.cp.x) * kc; this.cp.y += (pos[1] - this.cp.y) * kc; this.cp.z += (pos[2] - this.cp.z) * kc;
      this.cl.x += (look[0] - this.cl.x) * kc; this.cl.y += (look[1] - this.cl.y) * kc; this.cl.z += (look[2] - this.cl.z) * kc;
      if (Math.abs(this.cam.fov - fov) > .05) { this.cam.fov += (fov - this.cam.fov) * kc; this.cam.updateProjectionMatrix(); }
      this.cam.position.copy(this.cp); this.cam.lookAt(this.cl);
      if (this.rainPts) { const a = this.rainPts.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let y = a.getY(i) - dt * 28; if (y < 0) y += 40; a.setY(i, y); } a.needsUpdate = true; }
      this.r.render(this.scene, this.cam);
    }
    dispose() { try { this.r.dispose(); this.r.forceContextLoss?.(); } catch (e) {} }
  }
  // ---------- زي الفريق: ألوان ونقوش ----------
  const GKD = {shirt:'#10b981', shirt2:'#065f46', shorts:'#222222', socks:'#10b981', pattern:'plain'};
  const DEF = {h:{shirt:'#c8102e', shirt2:'#ffffff', shorts:'#ffffff', socks:'#c8102e', pattern:'plain', gk:GKD}, a:{shirt:'#f2f2f2', shirt2:'#222222', shorts:'#1a1a1a', socks:'#f2f2f2', pattern:'plain', gk:GKD}};
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const cdist = (a, b) => { const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
  window.PATTERNS = {plain:'سادة', stripes:'خطوط طولية', hoops:'خطوط عرضية', halves:'نصفين', sash:'شريط مائل', checks:'مربعات', pinstripe:'خطوط رفيعة'};
  window.KITNAMES = {home:'الأساسي', away:'البديل', third:'الثالث', gk:'الحارس'};
  window.KITDEF = {home:{shirt:'#c8102e', shirt2:'#ffffff', shorts:'#ffffff', socks:'#c8102e', pattern:'plain'}, away:{shirt:'#f2f2f2', shirt2:'#222222', shorts:'#1a1a1a', socks:'#f2f2f2', pattern:'plain'},
    third:{shirt:'#1d1d1d', shirt2:'#d4af37', shorts:'#1d1d1d', socks:'#d4af37', pattern:'stripes'}, gk:GKD};
  window.normKit = k => { k = k || {}; const o = {}; for (const n of ['home', 'away', 'third', 'gk']) o[n] = {...KITDEF[n], ...((n === 'home' && k.shirt) ? k : (k[n] || {}))}; return o; };
  window.kitsFor = d => {
    const k = {h:{...DEF.h, ...(d.hk || {})}, a:{...DEF.a, ...(d.ak || {})}};
    if (cdist(k.h.shirt, k.a.shirt) < 110) {                       // تشابه الألوان: الضيف يلبس اللون التاني
      const alt = cdist(k.h.shirt, k.a.shirt2) >= 110 ? k.a.shirt2 : cdist(k.h.shirt, '#f2f2f2') >= 110 ? '#f2f2f2' : '#111111';
      k.a = {...k.a, shirt:alt, shirt2:k.a.shirt, pattern:'plain'};
    }
    for (const s of ['h', 'a']) {                                  // الحارس لازم يتميز عن كل القمصان
      let g = {...GKD, ...(k[s].gk || {})}; const others = [k.h.shirt, k.a.shirt];
      if (others.some(c => cdist(c, g.shirt) < 90)) { const alt = ['#ff8800', '#10b981', '#7c3aed', '#facc15', '#111111'].find(c => others.every(o => cdist(o, c) >= 90)) || '#ff8800'; g = {...g, shirt:alt, socks:alt}; }
      k[s] = {...k[s], gk:g};
    }
    return k;
  };

  // شكل اللاعب: لو متحدد من السيرفر نستخدمه، وإلا عشوائي ثابت حسب الجنسية
  window.lookFor = (info, pid) => {
    if (info && info.l && info.l.skin !== undefined) return info.l;
    const nat = (info && info.nat) || 'مصر', id = pid || 1;
    let h = (id * 2654435761) >>> 0; const rnd = () => { h = (Math.imul(h ^ (h >>> 15), 2246822519) + 374761393) >>> 0; return h / 4294967296; };
    const pick = w => { let t = rnd() * w.reduce((a, b) => a + b, 0), i = 0; for (; i < w.length - 1; i++) { t -= w[i]; if (t < 0) break; } return i; };
    const AF = ['نيجيريا', 'السنغال', 'الكاميرون', 'غانا', 'كوت ديفوار', 'مالي', 'الجابون', 'جنوب أفريقيا', 'الكونغو', 'غينيا'];
    const EU = ['فرنسا', 'ألمانيا', 'إسبانيا', 'إيطاليا', 'إنجلترا', 'هولندا', 'بلجيكا', 'البرتغال', 'كرواتيا', 'صربيا', 'بولندا', 'السويد', 'الدنمارك', 'سويسرا', 'تركيا', 'روسيا', 'أوكرانيا', 'النرويج', 'اسكتلندا', 'ويلز'];
    const SA = ['البرازيل', 'الأرجنتين', 'أوروغواي', 'كولومبيا', 'تشيلي', 'المكسيك', 'الإكوادور', 'باراغواي', 'بيرو', 'فنزويلا'];
    const g = AF.includes(nat) ? 'af' : EU.includes(nat) ? 'eu' : SA.includes(nat) ? 'sa' : 'ar';
    const skin = g === 'af' ? [0, 0, 0, 1, 4, 5][pick([0, 0, 0, 5, 40, 55]) ] : g === 'eu' ? pick([45, 42, 10, 3, 0, 0]) : g === 'sa' ? pick([0, 15, 35, 35, 15, 0]) : pick([0, 12, 40, 36, 12, 0]);
    const hair = g === 'af' ? [0, 1, 2, 3, 8][pick([10, 30, 25, 25, 10])] : [0, 1, 1, 1, 3, 4, 5, 6, 7, 8][pick([4, 20, 15, 15, 10, 8, 4, 4, 14, 6])];
    const hc = g === 'eu' ? pick([25, 25, 20, 20, 7, 3]) : g === 'af' ? pick([85, 12, 3, 0, 0, 0]) : pick([55, 28, 14, 2, 1, 0]);
    return {skin, hair, hc, beard: rnd() < (g === 'ar' ? .4 : g === 'af' ? .2 : .25) ? 1 : 0};
  };
  window.drawKitPattern = (g, w, h, k) => {
    g.fillStyle = k.shirt; g.fillRect(0, 0, w, h); g.fillStyle = k.shirt2;
    switch (k.pattern) {
      case 'stripes': for (let i = 0; i < 8; i += 2) g.fillRect(i * w / 8, 0, w / 8, h); break;
      case 'pinstripe': for (let i = 0; i < 16; i++) g.fillRect(i * w / 16 + w / 40, 0, w / 60, h); break;
      case 'hoops': for (let i = 0; i < 6; i += 2) g.fillRect(0, i * h / 6, w, h / 6); break;
      case 'halves': g.fillRect(0, 0, w / 2, h); break;
      case 'sash': g.save(); g.translate(w / 2, h / 2); g.rotate(-.7); g.fillRect(-w, -h / 8, w * 2, h / 4); g.restore(); break;
      case 'checks': for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) if ((x + y) % 2) g.fillRect(x * w / 6, y * h / 6, w / 6, h / 6); break;
    }
  };
  window.Match3D = Match3D;
  // تحميل three.js: الأول من assets (شغال أوفلاين)، وبعدين من الإنترنت
  window.loadThree = () => window.THREE ? Promise.resolve(true) : new Promise(res => {
    const add = src => { const s = document.createElement('script'); s.src = src; s.onload = () => res(!!window.THREE); s.onerror = () => { s.remove(); next(); }; document.head.appendChild(s); };
    const urls = ['assets/three.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js']; let i = 0;
    const next = () => i < urls.length ? add(urls[i++]) : res(false); next();
  });
})();
