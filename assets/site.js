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

/* 3D machinery: one WebGL renderer draws the PEB-01 unit as a hidden-line wireframe into each visible slot. A scan band sweeps the hull; scrolling turns the unit. ~20fps idle, full rate while scrolling. */
function start3D() {
  if (!window.THREE || window.innerWidth < 900) return;
  var slots = [].slice.call(document.querySelectorAll('.mech'));
  if (!slots.length) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return; }
  renderer.setClearColor(0x000000, 0);
  renderer.localClippingEnabled = true;
  var DPR = Math.min(window.devicePixelRatio || 1, 1.5);

/* PEB-01 unit: an original humanoid mecha built from tapered slabs. Shared by the live 3D views and the blueprint generator.
   Units are metres, feet at y = 0, facing +z. */
function buildMecha(THREE) {
  var root = new THREE.Group(), parts = {}, meshes = [];

  // tapered box: bottom w1 x d1, top w2 x d2, height h, base at y=0; skew shifts the top along z
  function slab(w1, d1, w2, d2, h, skew) {
    var g = new THREE.BoxGeometry(1, h, 1, 1, 1, 1), p = g.attributes.position;
    for (var i = 0; i < p.count; i++) {
      var y = p.getY(i), top = y > 0;
      p.setX(i, p.getX(i) * (top ? w2 : w1));
      p.setZ(i, p.getZ(i) * (top ? d2 : d1) + (top ? (skew || 0) : 0));
      p.setY(i, y + h / 2);
    }
    g.computeVertexNormals(); return g;
  }
  function add(parent, geo, x, y, z, rx, ry, rz, tag) {
    var m = new THREE.Mesh(geo); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0);
    m.userData.tag = tag || 'hull'; parent.add(m); meshes.push(m); return m;
  }
  function joint(name, parent, x, y, z) { var j = new THREE.Group(); j.name = name; j.position.set(x, y, z); parent.add(j); parts[name] = j; return j; }

  // pelvis and spine
  var hips = joint('hips', root, 0, 3.55, 0);
  add(hips, slab(0.78, 0.56, 1.02, 0.62, 0.5), 0, 0, 0);
  add(hips, slab(0.3, 0.26, 0.4, 0.3, 0.42, 0.05), 0, -0.3, 0.2); // codpiece
  var torso = joint('torso', hips, 0, 0.55, 0);
  add(torso, new THREE.CylinderGeometry(0.28, 0.34, 0.55, 8, 1), 0, 0.27, 0);
  add(torso, new THREE.TorusGeometry(0.33, 0.04, 4, 8), 0, 0.2, 0, Math.PI / 2);
  add(torso, slab(0.74, 0.6, 1.42, 0.82, 1.3, 0.14), 0, 0.5, 0);                // chest
  add(torso, slab(0.5, 0.1, 0.96, 0.1, 0.9, 0.02), 0, 0.74, 0.44, -0.08);        // breastplate
  add(torso, new THREE.IcosahedronGeometry(0.15, 0), 0, 1.0, 0.56, 0, 0, 0, 'core');
  add(torso, slab(0.5, 0.46, 0.66, 0.56, 0.3), 0, 1.8, -0.02);                    // collar
  add(torso, new THREE.CylinderGeometry(0.13, 0.13, 0.9, 8), 0, 1.25, -0.62, Math.PI / 2 - 0.25, 0, 0, 'accent'); // dorsal coupling
  add(torso, new THREE.CylinderGeometry(0.2, 0.2, 0.22, 8), 0, 1.4, -0.98, Math.PI / 2 - 0.25, 0, 0, 'accent');

  // shoulder pylons: tall angled blocks
  [-1, 1].forEach(function (s) {
    var sh = joint(s < 0 ? 'shoulderR' : 'shoulderL', torso, s * 0.84, 1.62, 0);
    add(sh, slab(0.5, 0.62, 0.16, 0.34, 1.0, -0.12), s * 0.08, -0.12, -0.04, 0, 0, s * 0.1, 'accent');
    add(sh, slab(0.14, 0.66, 0.1, 0.4, 0.7), s * 0.3, -0.2, -0.04, 0, 0, -s * 0.18, 'accent');
    // arm
    var up = joint(s < 0 ? 'armR' : 'armL', sh, s * 0.12, -0.3, 0.02); up.rotation.z = s * 0.06;
    add(up, new THREE.CylinderGeometry(0.17, 0.14, 1.45, 8), 0, -0.75, 0);
    var el = joint(s < 0 ? 'elbowR' : 'elbowL', up, 0, -1.5, 0); el.rotation.x = -0.12;
    add(el, new THREE.SphereGeometry(0.15, 8, 4), 0, 0, 0);
    add(el, slab(0.2, 0.24, 0.3, 0.34, 1.3), 0, -1.38, 0);
    add(el, slab(0.05, 0.42, 0.05, 0.22, 0.9), s * 0.17, -1.2, -0.02, 0, 0, 0, 'accent'); // forearm fin
    add(el, slab(0.2, 0.26, 0.22, 0.24, 0.4), 0, -1.8, 0.02);                       // hand
    for (var f = 0; f < 3; f++) add(el, slab(0.05, 0.06, 0.04, 0.05, 0.34), -0.06 + f * 0.06, -2.1, 0.09, 0.12);
  });

  // head: long helm, visor slit, jaw, two swept fins
  var neck = joint('neck', torso, 0, 2.08, 0.1); neck.rotation.x = 0.22;
  add(neck, new THREE.CylinderGeometry(0.13, 0.17, 0.3, 8), 0, 0.12, 0);
  var head = joint('head', neck, 0, 0.3, 0.02); head.rotation.x = -0.18; head.scale.setScalar(1.35);
  add(head, slab(0.36, 0.58, 0.3, 0.44, 0.42, 0.08), 0, 0, 0);                         // cranium
  [-1, 1].forEach(function (s) { add(head, slab(0.04, 0.42, 0.04, 0.3, 0.34, 0.04), s * 0.2, -0.04, 0.06, 0, 0, s * 0.12, 'accent'); }); // cheek plates
  add(head, slab(0.18, 0.24, 0.3, 0.3, 0.26, 0.08), 0, -0.1, 0.33, -0.25);           // snout / jaw
  add(head, new THREE.BoxGeometry(0.36, 0.028, 0.06), 0, 0.19, 0.27, 0, 0, 0, 'visor');
  add(head, slab(0.06, 0.34, 0.02, 0.06, 0.62, -0.36), 0, 0.38, 0.08, -0.35, 0, 0, 'accent'); // crest fin
  [-1, 1].forEach(function (s) { add(head, slab(0.04, 0.2, 0.01, 0.04, 0.4, -0.3), s * 0.2, 0.28, -0.06, -0.6, 0, -s * 0.45, 'accent'); });
  add(head, slab(0.44, 0.08, 0.36, 0.06, 0.16), 0, -0.2, 0.18);                       // chin guard

  // legs: long thighs, knee guards, swept shins, wedge feet
  [-1, 1].forEach(function (s) {
    var th = joint(s < 0 ? 'thighR' : 'thighL', hips, s * 0.3, 0.05, 0);
    add(th, slab(0.3, 0.36, 0.42, 0.48, 1.55), 0, -1.6, 0);
    var kn = joint(s < 0 ? 'kneeR' : 'kneeL', th, 0, -1.62, 0.04);
    add(kn, slab(0.28, 0.16, 0.36, 0.2, 0.46, 0.1), 0, -0.14, 0.22, 0, 0, 0, 'accent');
    add(kn, slab(0.26, 0.32, 0.38, 0.44, 1.6, 0.06), 0, -1.68, -0.02);
    add(kn, slab(0.05, 0.26, 0.05, 0.5, 1.1, -0.16), 0, -1.4, -0.3, 0, 0, 0, 'accent'); // calf fin
    add(kn, slab(0.36, 0.86, 0.3, 0.46, 0.26, 0.12), 0, -1.94, 0.16);                       // foot
  });

  head.traverse(function (o) { o.userData.inHead = true; });
  return { root: root, parts: parts, meshes: meshes };
}


  var COL = { hull: 0xb4c93e, accent: 0xe0913a, core: 0xe0913a, visor: 0xcfe050, fill: 0x18122a, scan: 0xf4ffc2 };
  function unit(opts) {
    var scene = new THREE.Scene(), u = buildMecha(THREE);
    var fill = new THREE.MeshBasicMaterial({ color: COL.fill, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    var glow = { core: new THREE.MeshBasicMaterial({ color: COL.core, transparent: true, opacity: 0.55 }), visor: new THREE.MeshBasicMaterial({ color: COL.visor }) };
    var lineMat = {}, scanPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)];
    ['hull', 'accent', 'core', 'visor'].forEach(function (k) { lineMat[k] = new THREE.LineBasicMaterial({ color: COL[k], transparent: true, opacity: k === 'hull' ? 0.8 : 1 }); });
    var scanMat = new THREE.LineBasicMaterial({ color: COL.scan, clippingPlanes: scanPlanes });
    u.meshes.forEach(function (m) {
      var tag = m.userData.tag;
      m.material = glow[tag] || fill;
      var eg = new THREE.EdgesGeometry(m.geometry, 18);
      m.add(new THREE.LineSegments(eg, lineMat[tag]));
      m.add(new THREE.LineSegments(eg, scanMat));
    });
    scene.add(u.root);
    // floor: range rings and a crosshair, the unit stands in a cage
    var floor = new THREE.Group(), fm = new THREE.LineBasicMaterial({ color: 0x8d889a, transparent: true, opacity: 0.45 });
    [1.6, 2.4, 3.4].forEach(function (r, i) {
      var pts = []; for (var a = 0; a <= 64; a++) pts.push(new THREE.Vector3(Math.cos(a / 64 * Math.PI * 2) * r, 0, Math.sin(a / 64 * Math.PI * 2) * r));
      floor.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), i === 1 ? lineMat.accent : fm));
    });
    floor.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-4, 0, 0), new THREE.Vector3(4, 0, 0), new THREE.Vector3(0, 0, -4), new THREE.Vector3(0, 0, 4)]), fm));
    for (var t = 0; t < 24; t++) { var a = t / 24 * Math.PI * 2; floor.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(Math.cos(a) * 3.4, 0, Math.sin(a) * 3.4), new THREE.Vector3(Math.cos(a) * (t % 6 ? 3.6 : 3.9), 0, Math.sin(a) * (t % 6 ? 3.6 : 3.9))]), fm)); }
    scene.add(floor);
    var P = u.parts, cam = new THREE.PerspectiveCamera(opts.fov, 1, 0.1, 80);
    return { scene: scene, cam: cam, parts: P, root: u.root, floor: floor, scan: scanPlanes, glow: glow };
  }

  // full unit on a turntable
  function full() {
    var v = unit({ fov: 28 });
    v.cam.position.set(0, 4.4, 17.5); v.cam.lookAt(0, 3.75, 0);
    return { scene: v.scene, cam: v.cam, update: function (t) {
      v.root.rotation.y = 0.5 + t * 0.35;
      v.floor.rotation.y = -t * 0.1;
      // idle: breathing torso, slight head track, arms swing a touch
      v.parts.torso.rotation.x = Math.sin(t * 1.3) * 0.025;
      v.parts.head.rotation.y = Math.sin(t * 0.7) * 0.35;
      v.parts.armL.rotation.x = Math.sin(t * 1.1) * 0.06; v.parts.armR.rotation.x = -Math.sin(t * 1.1) * 0.06;
      var h = ((t * 0.9) % 1.4) / 1.4 * 9.5 - 0.6; v.scan[0].constant = -h; v.scan[1].constant = h + 0.18;
      v.glow.core.opacity = 0.4 + Math.sin(t * 2.4) * 0.2;
    } };
  }
  // head close-up: the helm scans the room
  function head() {
    var v = unit({ fov: 26 });
    var hp = new THREE.Vector3(); v.root.updateMatrixWorld(true); v.parts.head.getWorldPosition(hp);
    v.cam.position.set(hp.x + 3.6, hp.y + 0.9, hp.z + 5.6); v.cam.lookAt(hp.x, hp.y - 0.55, hp.z);
    v.floor.visible = false;
    return { scene: v.scene, cam: v.cam, update: function (t) {
      v.parts.head.rotation.y = Math.sin(t * 0.6) * 0.6;
      v.parts.head.rotation.x = -0.18 + Math.sin(t * 0.9) * 0.08;
      v.parts.neck.rotation.z = Math.sin(t * 0.45) * 0.05;
      var h = hp.y - 2.2 + ((t * 0.45) % 1) * 3.4; v.scan[0].constant = -h; v.scan[1].constant = h + 0.1;
      v.glow.visor.color.setHex(Math.sin(t * 3) > 0.92 ? 0xffffff : COL.visor);
    } };
  }

  var makers = { unit: full, head: head };
  var views = slots.map(function (el) {
    var v = (makers[el.dataset.mech] || full)(); v.el = el; v.canvas = el.querySelector('canvas'); v.ctx = v.canvas.getContext('2d'); v.visible = false; return v;
  });

  var scrollBoost = 0, lastY = window.scrollY, t = 0, last = performance.now(), running = false, frame = 0;
  window.addEventListener('scroll', function () {
    var dy = window.scrollY - lastY; lastY = window.scrollY;
    scrollBoost += dy * 0.004;   // scrolling turns the unit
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
