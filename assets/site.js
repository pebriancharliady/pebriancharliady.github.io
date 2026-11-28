/* PEB-01 subpages: scroll mechanics + 3D machinery (shared with the homepage) */
// retire the old Gatsby offline service worker so returning visitors get the new pages
if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistrations().then(function (r) { r.forEach(function (x) { x.unregister(); }); }).catch(function () {});

(function () {
  var btn = document.getElementById('copy'), mail = document.getElementById('mail');
  if (!btn || !mail) return;
  btn.addEventListener('click', function () {
    var done = function () { btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = 'Copy email'; }, 1600); };
    if (navigator.clipboard) navigator.clipboard.writeText(mail.textContent).then(done, function () {});
  });
})();

/* Scroll mechanics: hazard belts move with scroll, rows slide in like drawers, stencil headings get sprayed on. */
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;
  var belts = document.querySelectorAll('.hazard'), ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var off = -((window.scrollY * 0.35) % 34.18);
      belts.forEach(function (b, i) { b.style.setProperty('--belt', (i % 2 ? -off - 34.18 : off) + 'px'); });
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  if (!('IntersectionObserver' in window)) return;
  // arm only what is still below the fold, so nothing visible on load ever hides
  var all = [].slice.call(document.querySelectorAll('main .st, .drawer'));
  var targets = all.filter(function (el) { return el.getBoundingClientRect().top > window.innerHeight; });
  all.forEach(function (el) { if (targets.indexOf(el) === -1) el.classList.add('in-static'); });
  document.documentElement.classList.add('arm');
  var io = new IntersectionObserver(function (en) {
    en.forEach(function (e) {
      if (!e.isIntersecting) return;
      var el = e.target, sib = el.parentNode ? [].indexOf.call(el.parentNode.children, el) : 0;
      if (el.classList.contains('drawer')) el.style.setProperty('--d', Math.min(sib, 5) * 0.07 + 's');
      el.classList.add('in'); io.unobserve(el);
    });
  }, { rootMargin: '0px 0px -12% 0px' });
  targets.forEach(function (el) { io.observe(el); });
})();

/* Load three.js only on wide screens that have a machine slot. */
(function () {
  if (window.innerWidth < 900 || !document.querySelector('.mech')) return;
  var s = document.createElement('script');
  s.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  s.onload = function () { start3D(); };
  document.head.appendChild(s);
})();

/* 3D machinery: one WebGL renderer, three small scenes, copied into slot canvases. Renders only visible slots, ~20fps idle, full rate while scrolling. */
function start3D() {
  if (!window.THREE || window.innerWidth < 900) return;
  var slots = [].slice.call(document.querySelectorAll('.mech'));
  if (!slots.length) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return; }
  renderer.setClearColor(0x000000, 0);
  renderer.outputEncoding = THREE.sRGBEncoding;
  var DPR = Math.min(window.devicePixelRatio || 1, 1.5);

  var C = { plate: 0x3a2d5c, steel: 0x24212e, dark: 0x15141b, acid: 0xb4c93e, orange: 0xe0913a };
  function mat(color, metal, rough, emissive) {
    var m = new THREE.MeshStandardMaterial({ color: color, metalness: metal, roughness: rough, emissive: emissive || 0x000000, emissiveIntensity: emissive ? 0.9 : 0 });
    m.color.convertSRGBToLinear(); m.emissive.convertSRGBToLinear(); return m;
  }
  function rig(scene) {
    scene.add(new THREE.HemisphereLight(0xcfc6ff, 0x120d1c, 0.9));
    var key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(4, 6, 5); scene.add(key);
    var rim = new THREE.PointLight(0xb4c93e, 1.4, 20); rim.position.set(-4, -2, 3); scene.add(rim);
    var warm = new THREE.PointLight(0xe0913a, 0.8, 18); warm.position.set(3, -4, -2); scene.add(warm);
  }
  function gearGeo(teeth, rPitch, depth) {
    var shape = new THREE.Shape(), rOut = rPitch + 0.09, rIn = rPitch - 0.11, step = Math.PI * 2 / teeth;
    for (var i = 0; i < teeth; i++) {
      var a = i * step;
      var pts = [[rIn, a], [rOut, a + step * 0.22], [rOut, a + step * 0.48], [rIn, a + step * 0.7]];
      pts.forEach(function (q, j) { var x = Math.cos(q[1]) * q[0], y = Math.sin(q[1]) * q[0]; (i === 0 && j === 0) ? shape.moveTo(x, y) : shape.lineTo(x, y); });
    }
    shape.closePath();
    var hole = new THREE.Path(); hole.absarc(0, 0, rPitch * 0.28, 0, Math.PI * 2, true); shape.holes.push(hole);
    for (var k = 0; k < 5; k++) {
      var h = new THREE.Path(), ang = k * Math.PI * 2 / 5, rr = rPitch * 0.58;
      h.absarc(Math.cos(ang) * rr, Math.sin(ang) * rr, rPitch * 0.14, 0, Math.PI * 2, true); shape.holes.push(h);
    }
    var g = new THREE.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 1, curveSegments: 18 });
    g.center(); return g;
  }

  // --- scene 1: gear train (services)
  function gears() {
    var scene = new THREE.Scene(); rig(scene);
    var cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50); cam.position.set(0.6, -0.4, 9.6); cam.lookAt(0.25, 0.1, 0);
    var group = new THREE.Group(); group.rotation.set(-0.35, 0.45, 0.1); scene.add(group);
    var m = 0.1; // module: pitch radius = teeth * m / 2
    var spec = [[24, C.plate, 0x000000], [14, C.steel, 0x000000], [10, C.plate, 0x000000], [18, C.steel, 0x000000]];
    var gs = [], x = -1.05, y = 0.35, prev = null, angle = -0.55;
    spec.forEach(function (sp, i) {
      var r = sp[0] * m / 2, g = new THREE.Mesh(gearGeo(sp[0], r, 0.32), mat(sp[1], 0.6, 0.55));
      if (prev) { var d = prev.r + r; x = prev.x + Math.cos(angle) * d; y = prev.y + Math.sin(angle) * d; angle += 1.1; }
      g.position.set(x, y, (i % 2) * 0.05);
      var hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.22, r * 0.22, 0.5, 20), mat(C.dark, 0.6, 0.5));
      hub.rotation.x = Math.PI / 2; g.add(hub);
      var cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.12, r * 0.12, 0.54, 16), mat(C.acid, 0.2, 0.4, i === 0 ? C.acid : 0));
      cap.rotation.x = Math.PI / 2; g.add(cap);
      group.add(g);
      var item = { mesh: g, r: r, x: x, y: y, teeth: sp[0], dir: i % 2 ? -1 : 1, phase: i % 2 ? Math.PI / sp[0] : 0 };
      gs.push(item); prev = item;
    });
    return { scene: scene, cam: cam, update: function (t) {
      var base = t; // radians of the first gear
      gs.forEach(function (g) { g.mesh.rotation.z = g.dir * base * (gs[0].teeth / g.teeth) + g.phase; });
    } };
  }

  // --- scene 2: piston and crank (notes)
  function piston() {
    var scene = new THREE.Scene(); rig(scene);
    var cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(3.6, 1.2, 8.6); cam.lookAt(0, 0.75, 0);
    var g = new THREE.Group(); scene.add(g);
    var r = 0.55, Lr = 1.6;
    var wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.28, 40), mat(C.plate, 0.7, 0.4)); wheel.rotation.x = Math.PI / 2; g.add(wheel);
    var spokes = new THREE.Group(); g.add(spokes);
    for (var i = 0; i < 4; i++) { var sp = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.34), mat(C.dark, 0.6, 0.5)); sp.rotation.z = i * Math.PI / 4; spokes.add(sp); }
    var pin = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.6, 16), mat(C.acid, 0.2, 0.4, C.acid)); pin.rotation.x = Math.PI / 2; g.add(pin);
    var rod = new THREE.Mesh(new THREE.BoxGeometry(0.14, Lr, 0.14), mat(C.steel, 0.85, 0.3)); g.add(rod);
    var head = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.5, 28), mat(C.steel, 0.9, 0.25)); g.add(head);
    var sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 1.5, 28, 1, true, 0, Math.PI * 1.25), mat(C.plate, 0.6, 0.5)); sleeve.material.side = THREE.DoubleSide; sleeve.position.y = 2.35; sleeve.rotation.y = 1.9; g.add(sleeve);
    var band = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.12, 28, 1, true, 0, Math.PI * 1.25), mat(C.orange, 0.3, 0.6)); band.material.side = THREE.DoubleSide; band.position.y = 3.05; band.rotation.y = 1.9; g.add(band);
    var base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 1.2), mat(C.dark, 0.5, 0.7)); base.position.y = -1.15; g.add(base);
    g.position.y = -0.6;
    return { scene: scene, cam: cam, update: function (t) {
      var a = t * 1.6;
      wheel.rotation.y = -a; spokes.rotation.z = a;
      var px = Math.sin(a) * r, py = Math.cos(a) * r;
      pin.position.set(px, py, 0.2);
      var hy = py + Math.sqrt(Lr * Lr - px * px);
      head.position.set(0, hy + 0.25, 0.2);
      rod.position.set(px / 2, (py + hy) / 2, 0.2);
      rod.rotation.z = Math.atan2(px, hy - py);
    } };
  }

  // --- scene 3: gimballed core (contact)
  function gyro() {
    var scene = new THREE.Scene(); rig(scene);
    var cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0, 0.4, 7.2); cam.lookAt(0, 0, 0);
    var rings = [], spec = [[1.75, 0.09, C.plate], [1.38, 0.08, C.steel], [1.02, 0.07, C.plate]];
    var parent = scene;
    spec.forEach(function (s, i) {
      var ring = new THREE.Mesh(new THREE.TorusGeometry(s[0], s[1], 14, 80), mat(s[2], 0.8, 0.3));
      for (var k = 0; k < 2; k++) { var stud = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.3), mat(i === 1 ? C.orange : C.acid, 0.3, 0.5)); stud.position.x = (k ? 1 : -1) * s[0]; ring.add(stud); }
      parent.add(ring); rings.push(ring); parent = ring;
    });
    var core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.58, 1), mat(0x2a3110, 0.3, 0.35, C.acid)); core.material.emissiveIntensity = 0.55; core.material.flatShading = true; parent.add(core);
    var cage = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 1), new THREE.MeshBasicMaterial({ color: C.acid, wireframe: true, transparent: true, opacity: 0.35 })); parent.add(cage);
    return { scene: scene, cam: cam, update: function (t) {
      rings[0].rotation.y = t * 0.5; rings[0].rotation.x = 0.4;
      rings[1].rotation.x = t * 0.8;
      rings[2].rotation.y = t * 1.2;
      core.rotation.y = -t * 0.6; cage.rotation.x = t * 0.4;
      core.material.emissiveIntensity = 0.45 + Math.sin(t * 2.2) * 0.15;
    } };
  }

  var makers = { gears: gears, piston: piston, gyro: gyro };
  var views = slots.map(function (el) {
    var v = makers[el.dataset.mech](); v.el = el; v.canvas = el.querySelector('canvas'); v.ctx = v.canvas.getContext('2d'); v.visible = false; return v;
  });

  var scrollBoost = 0, lastY = window.scrollY, t = 0, last = performance.now(), running = false, frame = 0;
  window.addEventListener('scroll', function () {
    var dy = window.scrollY - lastY; lastY = window.scrollY;
    scrollBoost += dy * 0.004;   // scrolling winds the machines
    kick();
  }, { passive: true });

  function draw(v) {
    var w = v.el.clientWidth, h = v.el.clientHeight; if (!w || !h) return;
    var cw = Math.round(w * DPR), ch = Math.round(h * DPR);
    if (v.canvas.width !== cw || v.canvas.height !== ch) { v.canvas.width = cw; v.canvas.height = ch; }
    renderer.setSize(cw, ch, false);
    v.cam.aspect = w / h; v.cam.updateProjectionMatrix();
    v.update(t);
    renderer.render(v.scene, v.cam);
    v.ctx.clearRect(0, 0, cw, ch);
    v.ctx.drawImage(renderer.domElement, 0, 0);
  }
  function loop(now) {
    var dt = Math.min((now - last) / 1000, 0.05); last = now;
    var any = views.some(function (v) { return v.visible; });
    if (!any || document.hidden) { running = false; return; }
    var moving = Math.abs(scrollBoost) > 0.002;
    t += dt * 0.6 + scrollBoost * (reduce ? 0 : 1);
    scrollBoost *= 0.82;
    frame++;
    if (moving || frame % 3 === 0) views.forEach(function (v) { if (v.visible) draw(v); }); // ~20fps idle
    requestAnimationFrame(loop);
  }
  function kick() { if (!running && !reduce) { running = true; last = performance.now(); requestAnimationFrame(loop); } }

  var io = new IntersectionObserver(function (en) {
    en.forEach(function (e) {
      var v = views.filter(function (x) { return x.el === e.target; })[0];
      v.visible = e.isIntersecting;
      if (v.visible && reduce) draw(v); // one still frame, no motion
    });
    kick();
  }, { rootMargin: '100px' });
  views.forEach(function (v) { io.observe(v.el); });
  document.addEventListener('visibilitychange', kick);
  window.addEventListener('resize', function () { views.forEach(function (v) { if (v.visible) draw(v); }); });
}
