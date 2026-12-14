import { buildGelato, buildBurger, buildCoffee, buildPizza } from './site-food-models.js';
import { productScenes } from './site-product-models.js';
/* SeekerAI · Modelos 3D procedurais (fonte única)
   Usado por:
   - sites gerados: scripts/build-vendor.js empacota este módulo e expõe window.SKR_MODELS
     (consumido por public/site-cinematic-3d.js);
   - vitrine React: app/components/studio-showcase.tsx importa direto.
   Não importa nada: quem chama passa o namespace do three (T) com RoundedBoxGeometry incluído.
   Depois de editar, rode `node scripts/build-vendor.js` para atualizar os sites gerados. */

/* ------------------------------------------------------------------ utils */
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------ 3D: helpers */
function canvasTex(T, w, h, draw, isColor) {
  var c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  var tex = new T.CanvasTexture(c);
  if (isColor !== false) tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
function wormPattern(g, w, h, rnd, color, count, minW, maxW) {
  g.strokeStyle = color;
  g.lineCap = "round";
  g.lineJoin = "round";
  for (var i = 0; i < count; i++) {
    var x = rnd() * w, y = rnd() * h, a = rnd() * Math.PI * 2;
    g.lineWidth = minW + rnd() * (maxW - minW);
    g.beginPath();
    g.moveTo(x, y);
    var steps = 12 + Math.floor(rnd() * 22);
    for (var s = 0; s < steps; s++) {
      a += (rnd() - 0.5) * 1.5;
      x += Math.cos(a) * 14;
      y += Math.sin(a) * 14;
      g.lineTo(x, y);
    }
    g.stroke();
  }
}
function textTex(T, w, h, bg, fg, lines, font) {
  return canvasTex(T, w, h, function (g) {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } else { g.clearRect(0, 0, w, h); }
    g.fillStyle = fg;
    g.textAlign = "center";
    g.textBaseline = "middle";
    lines.forEach(function (ln) {
      g.font = ln.font || font;
      g.fillText(ln.text, w / 2, ln.y * h);
    });
  });
}
function ribbonGeometry(T, curve, width, segs, twist) {
  var pos = [], uv = [], idx = [];
  var up = new T.Vector3(0, 1, 0);
  for (var i = 0; i <= segs; i++) {
    var u = i / segs;
    var p = curve.getPointAt(u);
    var tg = curve.getTangentAt(u);
    var bn = new T.Vector3().crossVectors(tg, up);
    if (bn.lengthSq() < 1e-4) bn.set(1, 0, 0);
    bn.normalize().applyAxisAngle(tg, Math.sin(u * Math.PI * 2) * twist);
    var a = p.clone().addScaledVector(bn, width / 2);
    var b = p.clone().addScaledVector(bn, -width / 2);
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    uv.push(u, 0, u, 1);
    if (i < segs) {
      var k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  var geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function makeMaterials(T, P) {
  var A = new T.Color(P.accent);
  var carbonTex = canvasTex(T, 128, 128, function (g, w, h) {
    g.fillStyle = "#0c0d0f";
    g.fillRect(0, 0, w, h);
    var s = 16;
    for (var y = 0; y < h; y += s) {
      for (var x = 0; x < w; x += s) {
        var odd = ((x / s + y / s) % 2) === 0;
        var grd = odd ? g.createLinearGradient(x, y, x + s, y) : g.createLinearGradient(x, y, x, y + s);
        grd.addColorStop(0, "#0b0c0e");
        grd.addColorStop(0.5, "#2a2c31");
        grd.addColorStop(1, "#0b0c0e");
        g.fillStyle = grd;
        g.fillRect(x + 1, y + 1, s - 2, s - 2);
      }
    }
  });
  carbonTex.wrapS = carbonTex.wrapT = T.RepeatWrapping;
  carbonTex.repeat.set(7, 7);
  return {
    A: A,
    carbon: new T.MeshPhysicalMaterial({ map: carbonTex, metalness: 0.35, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.05 }),
    black: new T.MeshPhysicalMaterial({ color: 0x101012, metalness: 0.15, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.18 }),
    softTouch: new T.MeshStandardMaterial({ color: 0x141416, metalness: 0.05, roughness: 0.62 }),
    rubber: new T.MeshStandardMaterial({ color: 0x0a0a0b, metalness: 0, roughness: 0.92 }),
    chrome: new T.MeshStandardMaterial({ color: 0xf3f5f9, metalness: 1, roughness: 0.07 }),
    brushed: new T.MeshStandardMaterial({ color: 0xc9cdd4, metalness: 1, roughness: 0.28 }),
    gold: new T.MeshStandardMaterial({ color: 0xe2b45c, metalness: 1, roughness: 0.18 }),
    accent: new T.MeshPhysicalMaterial({ color: A, metalness: 0.1, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.06 }),
    accentGlow: new T.MeshStandardMaterial({ color: A, emissive: A, emissiveIntensity: 1.6, roughness: 0.35 }),
    porcelain: new T.MeshPhysicalMaterial({ color: 0xf8f4ee, metalness: 0, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.04, side: T.DoubleSide }),
    pearl: new T.MeshPhysicalMaterial({
      color: 0xfbf3ee, metalness: 0, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.04,
      sheen: 1, sheenColor: new T.Color(0xffd7df), sheenRoughness: 0.3, iridescence: 0.6, iridescenceIOR: 1.4,
    }),
  };
}

/* Vidro: transmissão real em fundo claro; vidro simulado em fundo escuro
   (a passada de transmissão do three limpa para branco quando o canvas é transparente). */
function glassPair(T, tint, attn, thickness) {
  var light = new T.MeshPhysicalMaterial({
    color: tint, metalness: 0, roughness: 0.03, transmission: 1, thickness: thickness || 0.8, ior: 1.5,
    clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1, envMapIntensity: 1.25,
    attenuationColor: new T.Color(attn || 0xffffff), attenuationDistance: 2.6,
  });
  var dark = new T.MeshPhysicalMaterial({
    color: tint, metalness: 0.05, roughness: 0.02, transparent: true, opacity: 0.32,
    clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.4, depthWrite: false, side: T.DoubleSide,
  });
  return { light: light, dark: dark };
}

/* ---------------------------------------------------------- 3D: modelos */

// Capacete estilo F1 com viseira iridescente e pintura "squiggle"
function buildHelmet(T, M, P) {
  var g = new T.Group();
  var rnd = mulberry32(42);
  function deform(v) {
    v.x *= 0.9;
    v.z *= 1.08;
    if (v.y < 0.12 && v.z > 0) v.z += (0.12 - v.y) * 0.34 * v.z;
    if (v.y < -0.2 && v.z < 0) v.y -= (-0.2 - v.y) * 0.18;
    if (v.y > 0.62) v.y = 0.62 + (v.y - 0.62) * 0.86;
    return v;
  }
  function deformGeo(geo, r) {
    var p = geo.attributes.position, v = new T.Vector3();
    for (var i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).multiplyScalar(1 / r);
      deform(v).multiplyScalar(r);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return geo;
  }
  function dir(theta, phi) {
    return new T.Vector3(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta));
  }
  var accentHex = "#" + M.A.getHexString();
  var livery = canvasTex(T, 1024, 512, function (c, w, h) {
    c.fillStyle = accentHex;
    c.fillRect(0, 0, w, h);
    wormPattern(c, w, h, rnd, "#0d0e0f", 90, 9, 17);
    c.fillStyle = "#0d0e0f";
    c.fillRect(0, h * 0.86, w, h * 0.14);
    c.fillStyle = accentHex;
    c.font = "900 54px Arial, sans-serif";
    c.textAlign = "center";
    c.fillText(P.initials, w * 0.0 + 70, h * 0.955);
    c.fillText(P.initials, w * 0.5, h * 0.955);
    c.fillText(P.initials, w - 70, h * 0.955);
  });
  var shellMat = new T.MeshPhysicalMaterial({ map: livery, metalness: 0.05, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 });
  var THETA_END = Math.PI * 0.8;
  var shell = new T.Mesh(deformGeo(new T.SphereGeometry(1, 128, 72, 0, Math.PI * 2, 0, THETA_END), 1), shellMat);
  g.add(shell);
  var liner = new T.Mesh(deformGeo(new T.SphereGeometry(0.965, 64, 36, 0, Math.PI * 2, 0, THETA_END), 0.965),
    new T.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.95, side: T.BackSide }));
  g.add(liner);
  // aro inferior
  var rim = [];
  for (var ri = 0; ri <= 96; ri++) rim.push(deform(dir(THETA_END, (ri / 96) * Math.PI * 2)).multiplyScalar(0.985));
  g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(rim, true), 160, 0.045, 12, true), M.rubber));
  // viseira
  var ts = Math.PI * 0.39, tl = Math.PI * 0.175, ps = Math.PI / 2 - 1.08, pl = 2.16;
  var visorMat = new T.MeshPhysicalMaterial({
    color: 0x07080b, metalness: 0.9, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02,
    iridescence: 1, iridescenceIOR: 1.75, iridescenceThicknessRange: [160, 640], envMapIntensity: 1.8,
  });
  var visor = new T.Mesh(deformGeo(new T.SphereGeometry(1.018, 96, 32, ps, pl, ts, tl), 1.018), visorMat);
  g.add(visor);
  // moldura da viseira
  var loop = [], k;
  for (k = 0; k <= 24; k++) loop.push(deform(dir(ts, ps + (pl * k) / 24)).multiplyScalar(1.03));
  for (k = 1; k <= 6; k++) loop.push(deform(dir(ts + (tl * k) / 6, ps + pl)).multiplyScalar(1.03));
  for (k = 23; k >= 0; k--) loop.push(deform(dir(ts + tl, ps + (pl * k) / 24)).multiplyScalar(1.03));
  for (k = 5; k >= 1; k--) loop.push(deform(dir(ts + (tl * k) / 6, ps)).multiplyScalar(1.03));
  g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(loop, true, "centripetal"), 220, 0.022, 10, true), M.black));
  // pivôs laterais
  [ps - 0.02, ps + pl + 0.02].forEach(function (phi) {
    var d = deform(dir(ts + tl * 0.35, phi));
    var n = d.clone().normalize();
    var piv = new T.Group();
    var disc = new T.Mesh(new T.CylinderGeometry(0.11, 0.12, 0.05, 32), M.chrome);
    disc.rotation.x = Math.PI / 2;
    piv.add(disc);
    var inner = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.06, 24), M.accentGlow);
    inner.rotation.x = Math.PI / 2;
    inner.position.z = 0.01;
    piv.add(inner);
    piv.position.copy(d.multiplyScalar(1.03));
    piv.lookAt(piv.position.clone().add(n));
    g.add(piv);
  });
  // entradas de ar no queixo
  for (var vi = -1; vi <= 1; vi++) {
    var vd = deform(dir(Math.PI * 0.66, Math.PI / 2 + vi * 0.22));
    var vent = new T.Mesh(new T.RoundedBoxGeometry(0.2, 0.045, 0.06, 2, 0.02), M.black);
    vent.position.copy(vd.multiplyScalar(1.01));
    vent.lookAt(vent.position.clone().multiplyScalar(2));
    g.add(vent);
  }
  // aerofólio traseiro
  var wing = new T.Shape();
  wing.moveTo(-0.02, 0);
  wing.bezierCurveTo(0.12, 0.09, 0.42, 0.1, 0.56, 0.03);
  wing.lineTo(0.56, -0.01);
  wing.bezierCurveTo(0.4, 0.03, 0.14, 0.02, -0.02, -0.03);
  var wingGeo = new T.ExtrudeGeometry(wing, { depth: 0.5, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 16 });
  wingGeo.translate(0, 0, -0.25);
  wingGeo.scale(0.8, 0.8, 1);
  var wingM = new T.Mesh(wingGeo, M.carbon);
  wingM.rotation.y = Math.PI / 2;
  wingM.rotation.z = 0.0;
  wingM.position.set(0, 0.6, -0.72);
  wingM.rotation.x = 0.22;
  g.add(wingM);
  // spoiler lip accent
  var lipPts = [];
  for (k = 0; k <= 20; k++) lipPts.push(deform(dir(Math.PI * 0.5, -Math.PI / 2 - 0.9 + (1.8 * k) / 20)).multiplyScalar(1.012));
  g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(lipPts), 60, 0.018, 8, false), M.accentGlow));
  g.userData.baseRotY = -0.5;
  g.userData.baseRotX = 0.08;
  return g;
}

// Máquina de corte (barbearia)
function buildClipper(T, M, P) {
  var g = new T.Group();
  var body = new T.Group();
  var prof = [[0.0, -1.3], [0.2, -1.3], [0.3, -1.27], [0.35, -1.19], [0.37, -0.95], [0.4, -0.55], [0.415, -0.15], [0.415, 0.25], [0.435, 0.55], [0.48, 0.8], [0.505, 0.92], [0.49, 0.99], [0.0, 0.99]];
  var lathePts = prof.map(function (p) { return new T.Vector2(p[0], p[1]); });
  var grip = canvasTex(T, 512, 512, function (c, w, h) {
    c.fillStyle = "#131315";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "rgba(255,255,255,0.06)";
    c.lineWidth = 2;
    for (var i = -h; i < w + h; i += 9) {
      c.beginPath(); c.moveTo(i, h * 0.18); c.lineTo(i + h * 0.42, h * 0.6); c.stroke();
      c.beginPath(); c.moveTo(i + h * 0.42, h * 0.18); c.lineTo(i, h * 0.6); c.stroke();
    }
  });
  var bodyMat = new T.MeshPhysicalMaterial({ map: grip, metalness: 0.2, roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  var shellGeo = new T.LatheGeometry(lathePts, 96);
  var shellMesh = new T.Mesh(shellGeo, bodyMat);
  body.add(shellMesh);
  function band(y, r, mat, tube) {
    var b = new T.Mesh(new T.TorusGeometry(r, tube || 0.022, 16, 96), mat);
    b.rotation.x = Math.PI / 2;
    b.position.y = y;
    body.add(b);
  }
  band(-1.21, 0.355, M.gold, 0.03);
  band(0.3, 0.425, M.gold, 0.018);
  band(0.92, 0.51, M.gold, 0.02);
  body.scale.z = 0.74;
  g.add(body);
  // cabeça + lâminas
  var head = new T.Mesh(new T.RoundedBoxGeometry(1.06, 0.26, 0.6, 4, 0.08), M.black);
  head.position.y = 1.08;
  g.add(head);
  function comb(width, height, teeth) {
    var s = new T.Shape();
    var w = width / 2, tw = width / teeth;
    s.moveTo(-w, 0);
    s.lineTo(w, 0);
    s.lineTo(w, height * 0.55);
    for (var i = 0; i < teeth; i++) {
      var x0 = w - i * tw;
      s.lineTo(x0 - tw * 0.12, height);
      s.lineTo(x0 - tw * 0.52, height);
      s.lineTo(x0 - tw * 0.7, height * 0.55);
    }
    s.lineTo(-w, height * 0.55);
    s.lineTo(-w, 0);
    var geo = new T.ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 4 });
    geo.translate(0, 0, -0.0225);
    return geo;
  }
  var bladeFixed = new T.Mesh(comb(1.14, 0.36, 22), M.chrome);
  bladeFixed.position.set(0, 1.16, 0.1);
  bladeFixed.rotation.x = -0.22;
  g.add(bladeFixed);
  var bladeMove = new T.Mesh(comb(1.02, 0.28, 20), M.gold);
  bladeMove.position.set(0, 1.15, 0.16);
  bladeMove.rotation.x = -0.22;
  g.add(bladeMove);
  // alavanca de ajuste
  var lever = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0.47, 0.96, 0), new T.Vector3(0.6, 0.82, 0.04), new T.Vector3(0.62, 0.6, 0.06)]), 24, 0.03, 10), M.chrome);
  g.add(lever);
  var knob = new T.Mesh(new T.SphereGeometry(0.075, 24, 16), M.gold);
  knob.position.set(0.62, 0.58, 0.06);
  g.add(knob);
  // botão liga
  var sw = new T.Mesh(new T.RoundedBoxGeometry(0.16, 0.24, 0.06, 3, 0.03), M.accentGlow);
  sw.position.set(0, 0.52, 0.31);
  sw.rotation.x = -0.12;
  g.add(sw);
  // plaqueta com iniciais
  var plate = new T.Mesh(new T.PlaneGeometry(0.2, 0.46), new T.MeshStandardMaterial({
    map: textTex(T, 128, 300, null, "#e2b45c", [{ text: P.initials, y: 0.5, font: "700 74px Georgia, serif" }]),
    transparent: true, metalness: 0.8, roughness: 0.3,
  }));
  plate.position.set(0, -0.42, 0.305);
  g.add(plate);
  // cabo espiral
  var cord = [];
  for (k = 0; k <= 140; k++) {
    var tt = k / 140;
    cord.push(new T.Vector3(Math.cos(tt * Math.PI * 14) * 0.09, -1.32 - tt * 0.85, Math.sin(tt * Math.PI * 14) * 0.09 + tt * 0.1));
  }
  var k;
  g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(cord), 400, 0.022, 8), M.rubber));
  var plug = new T.Mesh(new T.CylinderGeometry(0.12, 0.16, 0.14, 32), M.black);
  plug.position.y = -1.33;
  g.add(plug);
  g.userData.tilt = { x: 0, z: -0.2 };
  g.userData.baseRotY = -0.55;
  g.userData.baseRotX = 0.1;
  g.userData.tick = function (t, st) {
    bladeMove.position.x = Math.sin(t * 90) * 0.006 * (0.4 + st.pulse * 3);
  };
  return g;
}

// Frasco de perfume de vidro + pérolas + fita de seda (salão)
function buildFlacon(T, M, P) {
  var g = new T.Group();
  var glass = glassPair(T, 0xffffff, P.accent, 0.9);
  var bottle = new T.Mesh(new T.RoundedBoxGeometry(1.3, 1.5, 0.78, 8, 0.22), glass.light);
  bottle.userData.glass = glass;
  g.add(bottle);
  var liquid = new T.Mesh(new T.RoundedBoxGeometry(1.1, 0.98, 0.58, 6, 0.16), new T.MeshPhysicalMaterial({
    color: new T.Color(P.accent), roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.4,
  }));
  liquid.position.y = -0.2;
  g.add(liquid);
  var neck = new T.Mesh(new T.CylinderGeometry(0.15, 0.17, 0.18, 40), M.gold);
  neck.position.y = 0.83;
  g.add(neck);
  var collar = new T.Mesh(new T.TorusGeometry(0.19, 0.03, 16, 48), M.gold);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.76;
  g.add(collar);
  var cap = new T.Mesh(new T.CylinderGeometry(0.34, 0.36, 0.62, 8, 1), M.gold);
  cap.position.y = 1.23;
  g.add(cap);
  var capTop = new T.Mesh(new T.CylinderGeometry(0.2, 0.34, 0.08, 8, 1), M.gold);
  capTop.position.y = 1.58;
  g.add(capTop);
  var label = new T.Mesh(new T.PlaneGeometry(0.74, 0.44), new T.MeshStandardMaterial({
    map: textTex(T, 512, 300, "#f7efe6", "#2a1a20", [
      { text: P.name.toUpperCase().slice(0, 18), y: 0.42, font: "italic 600 46px " + P.serifFont },
      { text: P.segment.toUpperCase(), y: 0.66, font: "700 22px Arial, sans-serif" },
    ]),
    roughness: 0.55,
  }));
  label.position.set(0, -0.08, 0.392);
  g.add(label);
  // fita de seda
  var rib = [];
  for (var i = 0; i <= 40; i++) {
    var u = i / 40, a = u * Math.PI * 2.4 - 0.6;
    rib.push(new T.Vector3(Math.cos(a) * (1.25 + Math.sin(u * 9) * 0.08), -0.9 + u * 1.9, Math.sin(a) * (1.0 + Math.cos(u * 7) * 0.06)));
  }
  var silk = new T.MeshPhysicalMaterial({
    color: new T.Color(P.accentDeep), roughness: 0.42, metalness: 0, sheen: 1, sheenColor: new T.Color(P.accent), sheenRoughness: 0.35, side: T.DoubleSide,
  });
  g.add(new T.Mesh(ribbonGeometry(T, new T.CatmullRomCurve3(rib), 0.16, 220, 1.1), silk));
  // pérolas em órbita
  var pearls = [];
  for (var p = 0; p < 9; p++) {
    var pr = new T.Mesh(new T.SphereGeometry(0.07 + (p % 3) * 0.022, 32, 24), M.pearl);
    pr.userData = { a: (p / 9) * Math.PI * 2, r: 1.45 + (p % 2) * 0.16, y: Math.sin(p * 1.7) * 0.7 };
    pearls.push(pr);
    g.add(pr);
  }
  g.userData.baseRotY = -0.45;
  g.userData.baseRotX = 0.06;
  g.userData.fit = 1.1;
  g.userData.tick = function (t) {
    for (var j = 0; j < pearls.length; j++) {
      var d = pearls[j].userData, a2 = d.a + t * 0.35;
      pearls[j].position.set(Math.cos(a2) * d.r, d.y + Math.sin(t * 1.3 + d.a) * 0.1, Math.sin(a2) * d.r * 0.85);
    }
  };
  return g;
}

// Prato assinatura + cloche que se abre no scroll (restaurante)
function buildCloche(T, M, P) {
  var g = new T.Group();
  var plate = new T.Mesh(new T.LatheGeometry([[0, -0.1], [0.9, -0.1], [1.0, -0.07], [1.12, 0.0], [1.42, 0.09], [1.52, 0.13], [1.49, 0.165], [1.12, 0.075], [0.95, 0.01], [0, 0.01]].map(function (p) { return new T.Vector2(p[0], p[1]); }), 96), M.porcelain);
  g.add(plate);
  var rim = new T.Mesh(new T.TorusGeometry(1.48, 0.012, 12, 128), M.gold);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.158;
  g.add(rim);
  var sauce = new T.Mesh(new T.CircleGeometry(0.66, 64), new T.MeshPhysicalMaterial({ color: new T.Color(P.accentDeep), roughness: 0.1, clearcoat: 1 }));
  sauce.rotation.x = -Math.PI / 2;
  sauce.position.y = 0.016;
  sauce.scale.set(1, 0.82, 1);
  g.add(sauce);
  var meat = new T.Mesh(new T.LatheGeometry([[0, 0], [0.4, 0], [0.45, 0.05], [0.46, 0.18], [0.42, 0.25], [0, 0.26]].map(function (p) { return new T.Vector2(p[0], p[1]); }), 64),
    new T.MeshPhysicalMaterial({ color: 0x4a2414, roughness: 0.48, clearcoat: 0.55, clearcoatRoughness: 0.25 }));
  meat.position.y = 0.02;
  meat.scale.set(1, 1, 0.86);
  g.add(meat);
  var leafShape = new T.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.08, 0.06, 0, 0.18);
  leafShape.quadraticCurveTo(-0.08, 0.06, 0, 0);
  var leafGeo = new T.ExtrudeGeometry(leafShape, { depth: 0.004, bevelEnabled: false });
  var leafMat = new T.MeshPhysicalMaterial({ color: 0x4f8f3a, roughness: 0.4, clearcoat: 0.4, side: T.DoubleSide });
  for (var l = 0; l < 7; l++) {
    var leaf = new T.Mesh(leafGeo, leafMat);
    leaf.position.set(Math.cos(l * 0.9) * 0.12, 0.28, Math.sin(l * 0.9) * 0.1);
    leaf.rotation.set(-1.1 + Math.sin(l) * 0.4, l * 0.9, 0.3);
    g.add(leaf);
  }
  var tomatoMat = new T.MeshPhysicalMaterial({ color: 0xc62d1f, roughness: 0.18, clearcoat: 1 });
  [[0.62, 0.3], [0.5, -0.5], [-0.62, 0.22]].forEach(function (p) {
    var tm = new T.Mesh(new T.SphereGeometry(0.11, 32, 24), tomatoMat);
    tm.position.set(p[0], 0.11, p[1]);
    g.add(tm);
  });
  var dots = new T.InstancedMesh(new T.SphereGeometry(0.012, 8, 6), new T.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.5 }), 60);
  var m4 = new T.Matrix4(), rr = mulberry32(5);
  for (var d = 0; d < 60; d++) {
    var ang = rr() * Math.PI * 2, rad = 0.5 + rr() * 0.5;
    m4.makeTranslation(Math.cos(ang) * rad, 0.03, Math.sin(ang) * rad * 0.9);
    dots.setMatrixAt(d, m4);
  }
  g.add(dots);
  // cloche
  var cloche = new T.Group();
  var dome = new T.Mesh(new T.LatheGeometry([[0, 1.02], [0.24, 1.0], [0.55, 0.88], [0.86, 0.64], [1.07, 0.36], [1.19, 0.1], [1.23, 0.02], [1.27, 0.0], [1.27, -0.02]].map(function (p) { return new T.Vector2(p[0], p[1]); }), 96),
    new T.MeshStandardMaterial({ color: 0xeef1f5, metalness: 1, roughness: 0.06, side: T.DoubleSide }));
  cloche.add(dome);
  var knobStem = new T.Mesh(new T.CylinderGeometry(0.05, 0.08, 0.1, 24), M.gold);
  knobStem.position.y = 1.06;
  cloche.add(knobStem);
  var knobBall = new T.Mesh(new T.SphereGeometry(0.11, 32, 24), M.gold);
  knobBall.position.y = 1.17;
  cloche.add(knobBall);
  var clRim = new T.Mesh(new T.TorusGeometry(1.265, 0.02, 12, 128), M.gold);
  clRim.rotation.x = Math.PI / 2;
  cloche.add(clRim);
  // dobradiça na borda traseira: a tampa abre para trás revelando o prato
  var hinge = new T.Group();
  hinge.position.set(0, 0.16, -1.27);
  cloche.position.set(0, 0, 1.27);
  hinge.add(cloche);
  g.add(hinge);
  // vapor
  var N = 70, sp = new Float32Array(N * 3), seeds = [];
  for (var s = 0; s < N; s++) { seeds.push(rr()); sp[s * 3] = (rr() - 0.5) * 0.7; sp[s * 3 + 2] = (rr() - 0.5) * 0.6; }
  var steamGeo = new T.BufferGeometry();
  steamGeo.setAttribute("position", new T.Float32BufferAttribute(sp, 3));
  var steamMat = new T.PointsMaterial({ color: 0xffffff, size: 0.05, transparent: true, opacity: 0.0, depthWrite: false, blending: T.AdditiveBlending });
  var steam = new T.Points(steamGeo, steamMat);
  steam.userData.noBounds = true;
  g.add(steam);
  g.userData.tilt = { x: 0.5, z: 0 };
  g.userData.fit = 1.12;
  g.userData.baseRotY = -0.3;
  g.userData.baseRotX = 0.0;
  g.userData.tick = function (t, st) {
    var open = st.zone === "stage" ? clamp(0.15 + st.p * 1.5, 0, 1) : st.zone === "hero" ? 0.28 + st.p * 0.7 : 0.35;
    var e = easeInOut(open);
    hinge.rotation.x = -e * 1.15;
    hinge.position.y = 0.16 + e * 0.25 + Math.sin(t * 1.4) * 0.015 * e;
    steamMat.opacity = 0.5 * e;
    var arr = steamGeo.attributes.position.array;
    for (var q = 0; q < N; q++) {
      var life = (t * 0.28 + seeds[q]) % 1;
      arr[q * 3 + 1] = 0.3 + life * 1.4;
      arr[q * 3] += Math.sin(t * 2 + q) * 0.0015;
    }
    steamGeo.attributes.position.needsUpdate = true;
  };
  return g;
}

// Peça em tecido animado no cabide + hangtag (moda)
function buildGarment(T, M, P) {
  var g = new T.Group();
  var Wd = 1.9, Ht = 2.3, SX = 40, SY = 48, TOP = 0.78;
  function shoulderY(x) { return TOP - 0.3 * Math.min(1, Math.abs(x) / 0.86) - (Math.abs(x) < 0.16 ? 0 : 0.0); }
  var accentHex = "#" + M.A.getHexString();
  var tex = canvasTex(T, 512, 620, function (c, w, h) {
    c.clearRect(0, 0, w, h);
    var X = function (x) { return (x / Wd + 0.5) * w; };
    var Y = function (y) { return ((TOP - y) / Ht) * h; };
    c.beginPath();
    c.moveTo(X(-0.16), Y(TOP));
    c.quadraticCurveTo(X(0), Y(TOP - 0.16), X(0.16), Y(TOP));
    c.lineTo(X(0.86), Y(TOP - 0.3));
    c.lineTo(X(0.95), Y(TOP - 1.05));
    c.lineTo(X(0.66), Y(TOP - 1.12));
    c.lineTo(X(0.62), Y(TOP - 0.7));
    c.lineTo(X(0.66), Y(TOP - 2.2));
    c.quadraticCurveTo(X(0), Y(TOP - 2.26), X(-0.66), Y(TOP - 2.2));
    c.lineTo(X(-0.62), Y(TOP - 0.7));
    c.lineTo(X(-0.66), Y(TOP - 1.12));
    c.lineTo(X(-0.95), Y(TOP - 1.05));
    c.lineTo(X(-0.86), Y(TOP - 0.3));
    c.closePath();
    c.save();
    c.clip();
    c.fillStyle = "#141416";
    c.fillRect(0, 0, w, h);
    var rr = mulberry32(9);
    for (var n = 0; n < 9000; n++) {
      c.fillStyle = rr() > 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.25)";
      c.fillRect(rr() * w, rr() * h, 2, 1);
    }
    c.fillStyle = accentHex;
    c.fillRect(X(-0.95), Y(TOP - 0.86), X(0.95) - X(-0.95), 14);
    c.fillRect(X(-0.95), Y(TOP - 0.94), X(0.95) - X(-0.95), 5);
    c.fillRect(X(0.1), Y(TOP - 0.12), 6, Y(TOP - 2.2) - Y(TOP - 0.12));
    c.font = "900 40px Arial, sans-serif";
    c.textAlign = "center";
    c.fillText(P.initials, X(-0.36), Y(TOP - 0.5));
    c.restore();
  });
  var clothMat = new T.MeshPhysicalMaterial({
    map: tex, alphaTest: 0.5, side: T.DoubleSide, roughness: 0.82, metalness: 0,
    sheen: 0.7, sheenColor: new T.Color(0x45454a), sheenRoughness: 0.7, envMapIntensity: 0.6,
  });
  var geo = new T.PlaneGeometry(Wd, Ht, SX, SY);
  geo.translate(0, TOP - Ht / 2, 0);
  var rest = Float32Array.from(geo.attributes.position.array);
  var cloth = new T.Mesh(geo, clothMat);
  g.add(cloth);
  // cabide
  var hook = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([
    new T.Vector3(0, TOP + 0.02, 0), new T.Vector3(0, TOP + 0.28, 0), new T.Vector3(0.02, TOP + 0.46, 0),
    new T.Vector3(0.16, TOP + 0.56, 0), new T.Vector3(0.26, TOP + 0.46, 0), new T.Vector3(0.2, TOP + 0.36, 0),
  ]), 64, 0.022, 10), M.chrome);
  g.add(hook);
  var bar = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([
    new T.Vector3(-0.9, TOP - 0.31, 0.02), new T.Vector3(-0.45, TOP - 0.15, 0.03), new T.Vector3(0, TOP + 0.02, 0.03),
    new T.Vector3(0.45, TOP - 0.15, 0.03), new T.Vector3(0.9, TOP - 0.31, 0.02),
  ]), 80, 0.04, 12), M.black);
  g.add(bar);
  // hangtag
  var tag = new T.Group();
  var tagBody = new T.Mesh(new T.RoundedBoxGeometry(0.26, 0.4, 0.012, 2, 0.03), new T.MeshStandardMaterial({
    map: textTex(T, 200, 300, accentHex, "#0b0b0c", [{ text: P.initials, y: 0.42, font: "900 84px Arial, sans-serif" }, { text: "DROP 01", y: 0.72, font: "700 26px Arial, sans-serif" }]),
    roughness: 0.5,
  }));
  tagBody.position.y = -0.26;
  tag.add(tagBody);
  tag.add(new T.Mesh(new T.CylinderGeometry(0.004, 0.004, 0.08, 6), M.rubber));
  tag.position.set(0.86, TOP - 1.1, 0.05);
  g.add(tag);
  g.userData.baseRotY = -0.35;
  g.userData.baseRotX = 0.02;
  var pos = geo.attributes.position;
  var frame = 0;
  g.userData.tick = function (t, st) {
    frame++;
    var wind = 1 + st.pulse * 2.2 + (st.zone === "stage" ? 0.6 : 0);
    for (var i = 0; i < pos.count; i++) {
      var x0 = rest[i * 3], y0 = rest[i * 3 + 1];
      var s = clamp((shoulderY(x0) - y0) / 2.1, 0, 1);
      var sw = Math.pow(s, 1.25);
      var z = Math.sin(x0 * 2.3 + t * 1.7) * 0.09 * sw * wind + Math.sin(y0 * 3.1 + t * 1.2) * 0.05 * sw * wind + Math.cos(x0 * 6 - t * 2.4) * 0.02 * sw;
      var x = x0 * (1 + 0.04 * sw) + Math.sin(t * 0.9 + y0 * 1.5) * 0.03 * sw * wind;
      pos.setXYZ(i, x, y0 + Math.abs(z) * 0.15 * s, z);
    }
    pos.needsUpdate = true;
    if (frame % 2 === 0) geo.computeVertexNormals();
    tag.rotation.z = Math.sin(t * 1.6) * 0.18 * wind;
    tag.rotation.y = Math.sin(t * 1.1) * 0.5;
  };
  return g;
}

// Esfera de vidro com núcleo iridescente + anéis de precisão (clínica)
function buildSphere(T, M, P) {
  var g = new T.Group();
  var glass = glassPair(T, 0xffffff, P.accent, 1.4);
  var shell = new T.Mesh(new T.SphereGeometry(0.88, 96, 64), glass.light);
  shell.userData.glass = glass;
  g.add(shell);
  var coreGeo = new T.IcosahedronGeometry(0.42, 24);
  var cp = coreGeo.attributes.position, v = new T.Vector3();
  for (var i = 0; i < cp.count; i++) {
    v.fromBufferAttribute(cp, i);
    var n = 1 + 0.08 * Math.sin(v.x * 7) * Math.sin(v.y * 6) * Math.sin(v.z * 5);
    v.multiplyScalar(n);
    cp.setXYZ(i, v.x, v.y, v.z);
  }
  coreGeo.computeVertexNormals();
  var core = new T.Mesh(coreGeo, new T.MeshPhysicalMaterial({
    color: new T.Color(P.accent), metalness: 0.25, roughness: 0.12, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [120, 520],
  }));
  g.add(core);
  var rings = [];
  var ringMats = [M.chrome, new T.MeshStandardMaterial({ color: new T.Color(P.accentDeep), metalness: 0.8, roughness: 0.22 }), M.chrome];
  [1.18, 1.34, 1.5].forEach(function (r, ix) {
    var ring = new T.Group();
    ring.add(new T.Mesh(new T.TorusGeometry(r, 0.014, 12, 200), ringMats[ix]));
    if (ix === 2) {
      var ticks = new T.InstancedMesh(new T.BoxGeometry(0.008, 0.06, 0.008), M.chrome, 72);
      var m4 = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(1, 1, 1);
      for (var k = 0; k < 72; k++) {
        var a = (k / 72) * Math.PI * 2;
        q.setFromAxisAngle(new T.Vector3(0, 0, 1), a - Math.PI / 2);
        s.set(1, k % 6 === 0 ? 2 : 1, 1);
        m4.compose(new T.Vector3(Math.cos(a) * (r + 0.05), Math.sin(a) * (r + 0.05), 0), q, s);
        ticks.setMatrixAt(k, m4);
      }
      ring.add(ticks);
    }
    ring.rotation.set(0.5 + ix * 0.75, ix * 0.9, 0.2);
    ring.userData.speed = (ix % 2 ? -1 : 1) * (0.18 + ix * 0.05);
    rings.push(ring);
    g.add(ring);
  });
  var drops = [];
  var dropGlass = glassPair(T, 0xffffff, P.accent, 0.3);
  for (var d = 0; d < 5; d++) {
    var dr = new T.Mesh(new T.SphereGeometry(0.06 + (d % 2) * 0.04, 32, 24), dropGlass.light);
    dr.userData.glass = dropGlass;
    dr.userData.o = { a: (d / 5) * Math.PI * 2, r: 1.7 + (d % 2) * 0.1, y: (d - 2) * 0.22 };
    drops.push(dr);
    g.add(dr);
  }
  g.userData.baseRotY = 0;
  g.userData.baseRotX = 0.05;
  g.userData.fit = 1.32;
  g.userData.tick = function (t) {
    for (var j = 0; j < rings.length; j++) rings[j].rotation.z += rings[j].userData.speed * 0.01;
    core.rotation.y = t * 0.3;
    core.rotation.x = t * 0.17;
    for (var q2 = 0; q2 < drops.length; q2++) {
      var o = drops[q2].userData.o, a2 = o.a + t * 0.4;
      drops[q2].position.set(Math.cos(a2) * o.r, o.y + Math.sin(t + o.a) * 0.1, Math.sin(a2) * o.r);
    }
  };
  return g;
}

// Pin de localização com as iniciais sobre um mapa topográfico (negócio local genérico)
function buildPin(T, M, P) {
  var g = new T.Group();
  var deepHex = "#" + new T.Color(P.accentDeep).getHexString();
  var accentHex = "#" + M.A.getHexString();
  var rnd = mulberry32(21);
  // mapa: ruas + curvas de nível
  var mapTex = canvasTex(T, 1024, 1024, function (c, w, h) {
    c.fillStyle = "#f2f1ec";
    c.fillRect(0, 0, w, h);
    c.lineCap = "round";
    c.strokeStyle = "rgba(18,19,23,0.09)";
    for (var i = 0; i < 7; i++) {
      c.lineWidth = 10 + rnd() * 14;
      var a = rnd() * Math.PI, ox = rnd() * w, oy = rnd() * h;
      c.beginPath();
      c.moveTo(ox - Math.cos(a) * w, oy - Math.sin(a) * h);
      c.lineTo(ox + Math.cos(a) * w, oy + Math.sin(a) * h);
      c.stroke();
    }
    c.strokeStyle = deepHex;
    c.globalAlpha = 0.35;
    c.lineWidth = 2.5;
    var ph = [rnd() * 6, rnd() * 6, rnd() * 6];
    for (var k = 1; k <= 13; k++) {
      var base = k * 36;
      c.beginPath();
      for (var s2 = 0; s2 <= 96; s2++) {
        var an = (s2 / 96) * Math.PI * 2;
        var rr = base * (1 + 0.1 * Math.sin(3 * an + ph[0] + k * 0.2) + 0.06 * Math.sin(5 * an + ph[1]) + 0.04 * Math.sin(7 * an + ph[2] - k * 0.1));
        var x = w / 2 + Math.cos(an) * rr, y = h / 2 + Math.sin(an) * rr;
        if (s2 === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
    }
    c.globalAlpha = 1;
    var grd = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.22);
    grd.addColorStop(0, accentHex + "55");
    grd.addColorStop(1, accentHex + "00");
    c.fillStyle = grd;
    c.fillRect(0, 0, w, h);
  });
  var tileTop = new T.MeshPhysicalMaterial({ map: mapTex, roughness: 0.55, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  var tileSide = new T.MeshPhysicalMaterial({ color: new T.Color(P.accentDeep), roughness: 0.35, metalness: 0.2, clearcoat: 1 });
  var tile = new T.Mesh(new T.CylinderGeometry(1.5, 1.5, 0.1, 128), [tileSide, tileTop, M.black]);
  tile.position.y = -0.05;
  g.add(tile);
  var rim = new T.Mesh(new T.TorusGeometry(1.5, 0.018, 12, 160), M.chrome);
  rim.rotation.x = Math.PI / 2;
  g.add(rim);

  // sombra suave sob o pin
  var shadowTex = canvasTex(T, 256, 256, function (c, w, h) {
    var gr = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, "rgba(10,12,20,0.55)");
    gr.addColorStop(1, "rgba(10,12,20,0)");
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
  });
  var shadow = new T.Mesh(new T.PlaneGeometry(1.1, 1.1), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.006;
  g.add(shadow);

  // ondas de sinal pulsando no mapa
  var rings = [];
  for (var r = 0; r < 3; r++) {
    var rm = new T.MeshBasicMaterial({ color: M.A, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false });
    var ring = new T.Mesh(new T.RingGeometry(0.96, 1, 96), rm);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.012 + r * 0.001;
    ring.userData.offset = r / 3;
    rings.push(ring);
    g.add(ring);
  }

  // pin (gota) via lathe
  var pinG = new T.Group();
  var R = 0.62, CY = 1.32, pts = [];
  var END = Math.PI * 0.64;
  for (var i2 = 0; i2 <= 28; i2++) {
    var a2 = (i2 / 28) * END;
    pts.push(new T.Vector2(Math.sin(a2) * R, Math.cos(a2) * R + CY));
  }
  var p0 = pts[pts.length - 1], cx = 0.4, cy = 0.62, p2x = 0.0, p2y = 0.14;
  for (var j = 1; j <= 24; j++) {
    var t = j / 24, u = 1 - t;
    pts.push(new T.Vector2(u * u * p0.x + 2 * u * t * cx + t * t * p2x, u * u * p0.y + 2 * u * t * cy + t * t * p2y));
  }
  var pinMat = new T.MeshPhysicalMaterial({ color: M.A, metalness: 0.15, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.04, sheen: 0.3 });
  // lathe precisa do perfil de baixo para cima (senão as normais ficam para dentro)
  pts.reverse();
  pinG.add(new T.Mesh(new T.LatheGeometry(pts, 96), pinMat));
  // emblemas com as iniciais (frente e verso)
  var faceTex = canvasTex(T, 512, 512, function (c, w, h) {
    c.fillStyle = "#f6f5f1";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#121317";
    c.textAlign = "center";
    c.textBaseline = "middle";
    var fs = P.initials && P.initials.length > 2 ? 170 : 220;
    c.font = "900 " + fs + "px Arial, sans-serif";
    c.fillText(P.initials || "", w / 2, h / 2 + 8);
  });
  faceTex.center.set(0.5, 0.5);
  faceTex.rotation = Math.PI / 2;
  var faceMat = new T.MeshPhysicalMaterial({ map: faceTex, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 });
  // um único emblema atravessando a cabeça: só as faces (e um aro fino) aparecem
  var badge = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 1.32, 64), [M.chrome, faceMat, faceMat]);
  badge.rotation.x = Math.PI / 2;
  badge.position.set(0, CY, 0);
  pinG.add(badge);
  pinG.scale.z = 0.58; // pin achatado, como o ícone de mapa
  g.add(pinG);

  g.userData.tilt = { x: 0.38, z: 0 };
  g.userData.baseRotY = -0.45;
  g.userData.baseRotX = 0.02;
  g.userData.fit = 1.12;
  g.userData.tick = function (time, st) {
    var speed = st.zone === "stage" ? 0.55 : 0.38;
    var hover = 0.12 + Math.sin(time * 1.6) * 0.07 + st.pulse * 0.1;
    pinG.position.y = hover;
    pinG.rotation.y = Math.sin(time * 0.7) * 0.25;
    var sh = 0.95 - hover * 0.9;
    shadow.scale.set(sh, sh, sh);
    shadow.material.opacity = 0.75 - hover;
    for (var q = 0; q < rings.length; q++) {
      var life = (time * speed + rings[q].userData.offset) % 1;
      var sc = 0.25 + life * 1.2;
      rings[q].scale.set(sc, sc, sc);
      rings[q].material.opacity = (1 - life) * 0.7;
    }
  };
  return g;
}

var BUILDERS = {
  ...productScenes,
  gelato: buildGelato, burger: buildBurger, coffee: buildCoffee, pizza: buildPizza,
  helmet: buildHelmet,
  clipper: buildClipper,
  beauty: buildFlacon,
  gastro: buildCloche,
  fashion: buildGarment,
  clinic: buildSphere,
  pin: buildPin,
};

/**
 * Monta o modelo do segmento já normalizado (raio 1) e com a hierarquia
 * pivot (posição/escala) → tilt (inclinação no espaço da câmera) → norm (giro) → inner.
 */
export function createModelRig(T, P) {
  var M = makeMaterials(T, P);
  var inner = (BUILDERS[P.mode] || buildHelmet)(T, M, P);

  // normaliza com as peças animadas já posicionadas, ignorando partículas
  if (inner.userData.tick) inner.userData.tick(0, { zone: "hero", p: 0, pulse: 0 });
  inner.updateMatrixWorld(true);
  var box = new T.Box3();
  inner.traverse(function (o) { if ((o.isMesh || o.isInstancedMesh) && !o.userData.noBounds) box.expandByObject(o); });
  if (box.isEmpty()) box.setFromObject(inner);
  var sph = new T.Sphere();
  box.getBoundingSphere(sph);
  inner.position.sub(sph.center);

  var norm = new T.Group();
  norm.add(inner);
  norm.scale.setScalar(1 / (sph.radius || 1));
  var tilt = inner.userData.tilt || { x: 0, z: 0 };
  var tiltG = new T.Group();
  tiltG.rotation.set(tilt.x || 0, 0, tilt.z || 0);
  tiltG.add(norm);
  var pivot = new T.Group();
  pivot.add(tiltG);

  var glassMeshes = [];
  inner.traverse(function (o) { if (o.userData && o.userData.glass) glassMeshes.push(o); });
  var glassMode = "";

  return {
    pivot: pivot,
    norm: norm,
    inner: inner,
    fit: inner.userData.fit || 1,
    baseRotX: inner.userData.baseRotX || 0,
    baseRotY: inner.userData.baseRotY || 0,
    /** "dark" usa vidro simulado; "paper" usa transmissão real (fundo claro). */
    setGlass: function (theme) {
      if (theme === glassMode) return;
      glassMode = theme;
      for (var i = 0; i < glassMeshes.length; i++) {
        glassMeshes[i].material = glassMeshes[i].userData.glass[theme === "dark" ? "dark" : "light"];
      }
    },
    tick: function (t, st) {
      if (inner.userData.tick) inner.userData.tick(t, st);
    },
    dispose: function () {
      var mats = new Set();
      pivot.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { mats.add(m); });
        if (o.userData && o.userData.glass) { mats.add(o.userData.glass.light); mats.add(o.userData.glass.dark); }
      });
      mats.forEach(function (m) {
        for (var k in m) { var v = m[k]; if (v && v.isTexture) v.dispose(); }
        m.dispose();
      });
    },
  };
}


/* =====================================================================
   Fundo "aurora líquida" em GLSL (skill shader-glsl: simplex + fbm +
   domain warping). Quad em clip-space desenhado só dentro da zona 3D
   (viewport/scissor), translúcido para não tapar o DOM (a mistura do three pré-multiplica o alfa).
   ===================================================================== */
var AURORA_VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
var AURORA_FRAG = [
  "precision highp float;",
  "varying vec2 vUv;",
  "uniform float uTime, uAlpha, uProgress, uLight;",
  "uniform vec2 uRes, uMouse, uFocus;",
  "uniform float uFocusR;",
  "uniform vec3 uColA, uColB;",
  "vec3 mod289(vec3 x){ return x - floor(x * (1.0/289.0)) * 289.0; }",
  "vec2 mod289(vec2 x){ return x - floor(x * (1.0/289.0)) * 289.0; }",
  "vec3 permute(vec3 x){ return mod289(((x * 34.0) + 1.0) * x); }",
  "float snoise(vec2 v){",
  "  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);",
  "  vec2 i = floor(v + dot(v, C.yy)); vec2 x0 = v - i + dot(i, C.xx);",
  "  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);",
  "  vec4 x12 = x0.xyxy + C.xxzz; x12.xy -= i1; i = mod289(i);",
  "  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));",
  "  vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);",
  "  m = m * m; m = m * m;",
  "  vec3 x = 2.0 * fract(p * C.www) - 1.0; vec3 h = abs(x) - 0.5; vec3 ox = floor(x + 0.5); vec3 a0 = x - ox;",
  "  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);",
  "  vec3 g; g.x = a0.x * x0.x + h.x * x0.y; g.yz = a0.yz * x12.xz + h.yz * x12.yw;",
  "  return 130.0 * dot(m, g);",
  "}",
  "float fbm(vec2 p){",
  "  float v = 0.0, a = 0.5; mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);",
  "  for (int i = 0; i < 4; i++){ v += a * snoise(p); p = rot * p * 2.0; a *= 0.5; }",
  "  return v * 0.5 + 0.5;",
  "}",
  "void main(){",
  "  float asp = uRes.x / max(1.0, uRes.y);",
  "  vec2 p = vUv; p.x *= asp;",
  "  vec2 m = uMouse; m.x *= asp;",
  "  vec2 f = uFocus; f.x *= asp;",
  "  float t = uTime * 0.05 + uProgress * 0.7;",
  "  vec2 q = vec2(fbm(p * 1.1 + vec2(0.0, t)), fbm(p * 1.1 + vec2(5.2, 1.3) - t));",
  "  vec2 dm = p - m; float md = length(dm);",
  "  q += 0.3 * normalize(dm + 1e-4) * smoothstep(0.6, 0.0, md);",
  "  float n = fbm(p * 1.1 + 3.0 * q + vec2(1.7, 9.2) + 0.35 * t);",
  "  float fd = length(p - f);",
  "  float focus = smoothstep(uFocusR, uFocusR * 0.18, fd);",
  "  float band = smoothstep(mix(0.46, 0.56, uLight), 0.92, n);",
  "  float glow = smoothstep(0.45, 0.0, md) * 0.35;",
  "  vec3 col = mix(uColB, uColA, smoothstep(0.35, 0.95, n + glow * 0.5));",
  "  col = mix(col, uColA, uLight);",
  "  col += uColA * pow(band, 3.0) * 0.3 * (1.0 - uLight);",
  "  float halo = smoothstep(uFocusR * 0.9, 0.0, fd) * 0.22;",
  "  float a = (band * mix(0.8, 0.42, uLight) + glow * mix(0.9, 0.5, uLight) + halo) * focus * uAlpha;",
  "  a = clamp(a, 0.0, 1.0);",
  "  col = pow(max(col, vec3(0.0)), vec3(0.4545));",
  "  gl_FragColor = vec4(col, a);",
  "}",
].join("\n");

/** Camada de fundo GLSL. render(renderer, zoneRect, vw, vh) desenha só na zona. */
export function createAuroraLayer(T, P) {
  var uniforms = {
    uTime: { value: 0 },
    uAlpha: { value: 0.5 },
    uProgress: { value: 0 },
    uLight: { value: 0 },
    uRes: { value: new T.Vector2(1, 1) },
    uMouse: { value: new T.Vector2(0.5, 0.5) },
    uFocus: { value: new T.Vector2(0.5, 0.5) },
    uFocusR: { value: 0.6 },
    uColA: { value: new T.Color(P.accent) },
    uColB: { value: new T.Color(P.accentDeep) },
  };
  var mat = new T.ShaderMaterial({
    uniforms: uniforms,
    vertexShader: AURORA_VERT,
    fragmentShader: AURORA_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
  var geo = new T.PlaneGeometry(2, 2);
  var quad = new T.Mesh(geo, mat);
  quad.frustumCulled = false;
  var scene = new T.Scene();
  scene.add(quad);
  var cam = new T.Camera();
  return {
    uniforms: uniforms,
    enabled: true,
    /** theme "dark" = brilho mais forte; "paper" = véu suave. */
    setTheme: function (theme) {
      uniforms.uLight.value = theme === "dark" ? 0 : 1;
      uniforms.uAlpha.value = theme === "dark" ? 0.58 : 0.85;
    },
    /** focus: retângulo (coordenadas de tela) do elemento em volta do qual a nebulosa aparece. */
    render: function (renderer, rect, vw, vh, mouseX, mouseY, focus) {
      if (!this.enabled) return;
      if (focus) {
        uniforms.uFocus.value.set(
          (focus.left + focus.width / 2 - rect.left) / Math.max(1, rect.width),
          1 - (focus.top + focus.height / 2 - rect.top) / Math.max(1, rect.height)
        );
        uniforms.uFocusR.value = (1.0 * Math.min(focus.width, focus.height)) / Math.max(1, rect.height);
      } else {
        uniforms.uFocus.value.set(0.5, 0.5);
        uniforms.uFocusR.value = 0.62;
      }
      var x0 = Math.max(0, rect.left), x1 = Math.min(vw, rect.right);
      var y0 = Math.max(0, rect.top), y1 = Math.min(vh, rect.bottom);
      if (x1 - x0 < 2 || y1 - y0 < 2) return;
      uniforms.uRes.value.set(rect.width, rect.height);
      uniforms.uMouse.value.set((mouseX - rect.left) / Math.max(1, rect.width), 1 - (mouseY - rect.top) / Math.max(1, rect.height));
      renderer.setViewport(rect.left, vh - rect.bottom, rect.width, rect.height);
      renderer.setScissor(x0, vh - y1, x1 - x0, y1 - y0);
      renderer.setScissorTest(true);
      renderer.render(scene, cam);
    },
    dispose: function () { geo.dispose(); mat.dispose(); },
  };
}

/* =====================================================================
   Poeira luminosa na GPU (skill particle-system: Points + ShaderMaterial,
   simulação inteira no vertex shader, sem custo de CPU por partícula).
   ===================================================================== */
var DUST_VERT = [
  "uniform float uTime, uSize, uPixelRatio, uSwirl;",
  "attribute float aSeed, aScale;",
  "varying float vAlpha;",
  "void main(){",
  "  vec3 p = position;",
  "  float ang = uTime * (0.05 + aSeed * 0.09) * uSwirl;",
  "  float c = cos(ang), s = sin(ang);",
  "  p.xz = mat2(c, -s, s, c) * p.xz;",
  "  float life = fract(aSeed * 7.13 + uTime * (0.03 + aSeed * 0.04));",
  "  p.y += (life - 0.5) * 0.9;",
  "  p += 0.07 * vec3(sin(uTime * 0.7 + p.y * 2.3 + aSeed * 10.0), cos(uTime * 0.5 + p.x * 2.1), sin(uTime * 0.6 + p.z * 1.9));",
  "  vAlpha = sin(life * 3.14159) * (0.55 + 0.45 * sin(uTime * 2.2 + aSeed * 40.0));",
  "  vec4 mv = modelViewMatrix * vec4(p, 1.0);",
  "  gl_PointSize = uSize * aScale * uPixelRatio * (8.0 / -mv.z);",
  "  gl_Position = projectionMatrix * mv;",
  "}",
].join("\n");
var DUST_FRAG = [
  "uniform vec3 uColor; uniform float uOpacity;",
  "varying float vAlpha;",
  "void main(){",
  "  float d = length(gl_PointCoord - 0.5);",
  "  if (d > 0.5) discard;",
  "  float soft = pow(smoothstep(0.5, 0.0, d), 1.6);",
  "  float a = soft * vAlpha * uOpacity;",
  "  vec3 c = pow(max(uColor, vec3(0.0)), vec3(0.4545));",
  "  gl_FragColor = vec4(c, a);",
  "}",
].join("\n");

/** Campo de partículas em casca ao redor do modelo (unidades do modelo: raio 1). */
export function createParticleField(T, P, count) {
  var N = count || 600;
  var rnd = mulberry32(1234);
  var pos = new Float32Array(N * 3), seed = new Float32Array(N), scale = new Float32Array(N);
  for (var i = 0; i < N; i++) {
    var u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, r = 1.15 + Math.pow(rnd(), 0.7) * 1.0;
    var sq = Math.sqrt(1 - u * u);
    pos[i * 3] = Math.cos(th) * sq * r;
    pos[i * 3 + 1] = u * r * 0.8;
    pos[i * 3 + 2] = Math.sin(th) * sq * r;
    seed[i] = rnd();
    scale[i] = 0.4 + Math.pow(rnd(), 3) * 1.8;
  }
  var geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("aSeed", new T.Float32BufferAttribute(seed, 1));
  geo.setAttribute("aScale", new T.Float32BufferAttribute(scale, 1));
  var uniforms = {
    uTime: { value: 0 },
    uSize: { value: 2.2 },
    uPixelRatio: { value: 1 },
    uSwirl: { value: 1 },
    uColor: { value: new T.Color(P.accent) },
    uOpacity: { value: 0.9 },
  };
  var mat = new T.ShaderMaterial({
    uniforms: uniforms,
    vertexShader: DUST_VERT,
    fragmentShader: DUST_FRAG,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  var points = new T.Points(geo, mat);
  points.frustumCulled = false;
  points.userData.noBounds = true;
  var accent = new T.Color(P.accent), deep = new T.Color(P.accentDeep);
  return {
    points: points,
    uniforms: uniforms,
    setTheme: function (theme) {
      var dark = theme === "dark";
      mat.blending = dark ? T.AdditiveBlending : T.NormalBlending;
      uniforms.uColor.value.copy(dark ? accent : deep);
      uniforms.uOpacity.value = dark ? 0.95 : 0.55;
      mat.needsUpdate = true;
    },
    /** Reduz a quantidade desenhada (qualidade adaptativa). */
    setDensity: function (f) { geo.setDrawRange(0, Math.max(0, Math.floor(N * f))); },
    dispose: function () { geo.dispose(); mat.dispose(); },
  };
}

/* =====================================================================
   Awwwards Video-Texture GLSL Shader Layer
   Combina Three.js VideoTexture com shaders inspirados em:
   0 = meraia.it (lente líquida refrativa + halo poético)
   1 = ethiack.com (campo vetorial fluido + grade cyber + íris óptica)
   2 = falsesaint.space (aberração cromática RGB + grão 35mm + malha curva)
   3 = landonorris.com (zoom cinético + contraste editorial OFF+BRAND)
   ===================================================================== */
var VIDEO_SHADER_VERT = [
  "varying vec2 vUv;",
  "uniform float uTime, uScrollVel, uBend;",
  "uniform vec2 uMouse, uVel;",
  "void main(){",
  "  vUv = uv;",
  "  vec3 p = position;",
  "  float dist = distance(uv, uMouse);",
  "  float ripple = smoothstep(0.55, 0.0, dist) * sin(dist * 18.0 - uTime * 3.8) * 0.024 * uBend;",
  "  float wave = sin(uv.x * 3.14159 + uTime * 0.9) * cos(uv.y * 3.14159 - uTime * 0.7) * (0.012 + abs(uScrollVel) * 0.03);",
  "  p.x += (uv.x - 0.5) * (ripple * 0.8 + abs(uScrollVel) * 0.025);",
  "  p.y += (uv.y - 0.5) * ripple + wave * 0.65;",
  "  p.xy += uVel * smoothstep(0.65, 0.0, dist) * 0.035 * uBend;",
  "  gl_Position = vec4(p.xy, 0.0, 1.0);",
  "}",
].join("\n");

var VIDEO_SHADER_FRAG = [
  "precision highp float;",
  "varying vec2 vUv;",
  "uniform sampler2D uTex;",
  "uniform float uTime, uAlpha, uHasTex, uPlaneAsp, uTexAsp, uMode, uLight, uScrollVel, uZoom;",
  "uniform vec2 uMouse, uVel, uRes;",
  "uniform vec3 uAccent, uBg;",

  "vec2 coverUv(vec2 uv, float pAsp, float tAsp){",
  "  vec2 s = vec2(1.0);",
  "  if (pAsp > tAsp) { s.y = tAsp / max(0.1, pAsp); }",
  "  else { s.x = pAsp / max(0.1, tAsp); }",
  "  return (uv - 0.5) * s + 0.5;",
  "}",

  "float hash12(vec2 p){",
  "  vec3 p3 = fract(vec3(p.xyx) * 0.1031);",
  "  p3 += dot(p3, p3.yzx + 33.33);",
  "  return fract((p3.x + p3.y) * p3.z);",
  "}",

  "vec4 sampleVid(vec2 uv){",
  "  vec2 clamped = clamp(uv, vec2(0.002), vec2(0.998));",
  "  return texture2D(uTex, clamped);",
  "}",

  "void main(){",
  "  vec2 uv = (vUv - 0.5) / max(0.6, uZoom) + 0.5;",
  "  float asp = max(0.25, uPlaneAsp);",
  "  vec2 m = uMouse;",
  "  vec2 dVec = uv - m;",
  "  dVec.x *= asp;",
  "  float mDist = length(dVec);",
  "  float vMag = clamp(length(uVel) * 4.5 + abs(uScrollVel) * 0.85, 0.0, 1.5);",

  "  vec2 warpUv = uv;",
  "  if (uMode < 0.5) {",
  "    // 0: Meraia liquid refractive lens",
  "    float lens = smoothstep(0.48, 0.0, mDist);",
  "    float ang = atan(dVec.y, dVec.x);",
  "    float wave = sin(mDist * 22.0 - uTime * 3.0) * 0.012;",
  "    warpUv -= normalize(dVec + 1e-4) * (lens * (0.045 + vMag * 0.03) + wave * lens);",
  "    warpUv.x += cos(ang + uTime * 0.8) * 0.004 * lens;",
  "  } else if (uMode < 1.5) {",
  "    // 1: Ethiack fluid displacement field",
  "    float zone = smoothstep(0.56, 0.0, mDist);",
  "    vec2 flow = vec2(sin(uv.y * 16.0 + uTime * 2.2), cos(uv.x * 16.0 - uTime * 1.9));",
  "    warpUv += flow * (0.006 + zone * 0.022 + vMag * 0.014);",
  "  } else if (uMode < 2.5) {",
  "    // 2: False Saint kinetic bend",
  "    float pinch = smoothstep(0.52, 0.0, mDist);",
  "    warpUv += normalize(dVec + 1e-4) * sin(mDist * 14.0 - uTime * 2.6) * 0.014 * (0.35 + pinch + vMag);",
  "  } else {",
  "    // 3: Lando Norris dynamic velocity zoom + subtle wave",
  "    float sway = sin(uv.y * 6.0 + uTime * 1.2) * 0.004 * (0.4 + vMag);",
  "    warpUv.x += sway;",
  "    warpUv += (uv - 0.5) * (sin(uTime * 0.6) * 0.012 - smoothstep(0.45, 0.0, mDist) * 0.02);",
  "  }",

  "  vec2 texUv = coverUv(warpUv, uPlaneAsp, uTexAsp);",
  "  vec3 vidCol = vec3(0.08);",
  "  if (uHasTex > 0.5) {",
  "    float split = (uMode > 1.5 && uMode < 2.5)",
  "      ? (0.0032 + vMag * 0.012 + smoothstep(0.45, 0.0, mDist) * 0.006)",
  "      : (uMode > 0.5 && uMode < 1.5)",
  "        ? (0.0016 + vMag * 0.008)",
  "        : (0.0012 + vMag * 0.005);",
  "    vec2 dir = normalize(dVec + vec2(0.0005, 0.0003));",
  "    float r = sampleVid(texUv + dir * split).r;",
  "    float g = sampleVid(texUv).g;",
  "    float b = sampleVid(texUv - dir * split).b;",
  "    vidCol = vec3(r, g, b);",
  "  } else {",
  "    float n = sin(uv.x * 8.0 + uTime) * cos(uv.y * 6.0 - uTime * 0.8) * 0.5 + 0.5;",
  "    vidCol = mix(uBg * 0.9, mix(uBg, uAccent, 0.25), n);",
  "  }",

  "  // Per-archetype finish",
  "  if (uMode < 0.5) {",
  "    float caustic = pow(smoothstep(0.42, 0.02, mDist), 2.2) * 0.22;",
  "    vidCol += uAccent * caustic;",
  "  } else if (uMode < 1.5) {",
  "    vec2 gUv = uv * vec2(asp * 18.0, 18.0);",
  "    float grid = (step(0.96, fract(gUv.x)) + step(0.96, fract(gUv.y))) * 0.14 * smoothstep(0.6, 0.05, mDist);",
  "    float scan = sin(uv.y * 240.0 + uTime * 4.0) * 0.025;",
  "    float iris = smoothstep(0.006, 0.0, abs(mDist - 0.18)) * 0.32;",
  "    vidCol = vidCol * (1.0 - scan) + uAccent * (grid + iris);",
  "  } else if (uMode < 2.5) {",
  "    float grain = (hash12(uv * max(uRes, vec2(600.0)) + fract(uTime) * 100.0) - 0.5) * 0.075;",
  "    vidCol = pow(max(vidCol, vec3(0.0)), vec3(1.06)) + grain;",
  "    vidCol = mix(vidCol, vidCol * vec3(1.04, 0.99, 0.97), 0.25);",
  "  } else {",
  "    float rim = smoothstep(0.42, 0.0, mDist) * 0.16;",
  "    vidCol += uAccent * rim;",
  "  }",

  "  // Editorial edge vignette / contrast preservation for typography",
  "  float edge = smoothstep(0.95, 0.22, length((uv - 0.5) * vec2(1.15, 1.28)));",
  "  float lightFade = mix(0.68, 0.52, uLight);",
  "  vec3 finalCol = mix(uBg, vidCol, clamp(edge * lightFade + 0.34, 0.0, 1.0));",
  "  gl_FragColor = vec4(finalCol, uAlpha);",
  "}",
].join("\n");

export function createVideoShaderLayer(T, opts) {
  opts = opts || {};
  var modeMap = { meraia: 0, ethiack: 1, falsesaint: 2, lando: 3 };
  var modeIdx = modeMap[opts.shaderMode] !== undefined ? modeMap[opts.shaderMode] : 3;
  var videoEl = opts.videoEl || null;
  var fallbackImg = opts.fallbackImgEl || null;
  var tex = null;
  var fallbackTex = null;
  var usingVideo = false;

  if (fallbackImg && T.Texture) {
    try {
      fallbackTex = new T.Texture(fallbackImg);
      fallbackTex.minFilter = T.LinearFilter;
      fallbackTex.magFilter = T.LinearFilter;
      if (T.SRGBColorSpace) fallbackTex.colorSpace = T.SRGBColorSpace;
      if (fallbackImg.complete && fallbackImg.naturalWidth > 0) fallbackTex.needsUpdate = true;
    } catch (e) {}
  }

  var uniforms = {
    uTex: { value: fallbackTex },
    uTime: { value: 0 },
    uAlpha: { value: opts.alpha !== undefined ? opts.alpha : 0.92 },
    uHasTex: { value: fallbackTex && fallbackImg && fallbackImg.naturalWidth > 0 ? 1 : 0 },
    uPlaneAsp: { value: 16 / 9 },
    uTexAsp: { value: 16 / 9 },
    uMode: { value: modeIdx },
    uLight: { value: opts.isDark === false ? 1 : 0 },
    uScrollVel: { value: 0 },
    uZoom: { value: 1.03 },
    uBend: { value: 1.0 },
    uMouse: { value: new T.Vector2(0.5, 0.5) },
    uVel: { value: new T.Vector2(0, 0) },
    uRes: { value: new T.Vector2(1280, 720) },
    uAccent: { value: new T.Color(opts.accent || "#d2ff00") },
    uBg: { value: new T.Color(opts.bgColor || "#111112") },
  };

  var mat = new T.ShaderMaterial({
    uniforms: uniforms,
    vertexShader: VIDEO_SHADER_VERT,
    fragmentShader: VIDEO_SHADER_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });

  var geo = new T.PlaneGeometry(2, 2, 40, 28);
  var quad = new T.Mesh(geo, mat);
  quad.frustumCulled = false;
  var scene = new T.Scene();
  scene.add(quad);
  var cam = new T.Camera();

  function syncTextures() {
    if (videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
      if (!tex && T.VideoTexture) {
        tex = new T.VideoTexture(videoEl);
        tex.minFilter = T.LinearFilter;
        tex.magFilter = T.LinearFilter;
        if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
      }
      if (tex) {
        uniforms.uTex.value = tex;
        uniforms.uTexAsp.value = videoEl.videoWidth / Math.max(1, videoEl.videoHeight);
        uniforms.uHasTex.value = 1;
        usingVideo = true;
        return;
      }
    }
    if (!usingVideo && fallbackTex && fallbackImg && fallbackImg.complete && fallbackImg.naturalWidth > 0) {
      fallbackTex.needsUpdate = true;
      uniforms.uTex.value = fallbackTex;
      uniforms.uTexAsp.value = fallbackImg.naturalWidth / Math.max(1, fallbackImg.naturalHeight);
      uniforms.uHasTex.value = 1;
    }
  }

  return {
    uniforms: uniforms,
    enabled: true,
    setTheme: function (isDark, bgHex) {
      uniforms.uLight.value = isDark ? 0 : 1;
      if (bgHex) uniforms.uBg.value.set(bgHex);
    },
    setShaderMode: function (modeName) {
      if (modeMap[modeName] !== undefined) uniforms.uMode.value = modeMap[modeName];
    },
    render: function (renderer, rect, vw, vh, mouseX, mouseY, dt, scrollVel) {
      if (!this.enabled || !rect || rect.width < 2 || rect.height < 2) return;
      syncTextures();
      var nx = clamp((mouseX - rect.left) / Math.max(1, rect.width), 0, 1);
      var ny = clamp(1 - (mouseY - rect.top) / Math.max(1, rect.height), 0, 1);
      var oldX = uniforms.uMouse.value.x;
      var oldY = uniforms.uMouse.value.y;
      var damp = 1 - Math.exp(-8 * Math.min(0.05, dt || 0.016));
      uniforms.uMouse.value.x += (nx - oldX) * damp;
      uniforms.uMouse.value.y += (ny - oldY) * damp;
      uniforms.uVel.value.x += ((uniforms.uMouse.value.x - oldX) * 2.2 - uniforms.uVel.value.x) * damp;
      uniforms.uVel.value.y += ((uniforms.uMouse.value.y - oldY) * 2.2 - uniforms.uVel.value.y) * damp;
      uniforms.uScrollVel.value += ((scrollVel || 0) - uniforms.uScrollVel.value) * damp;
      uniforms.uPlaneAsp.value = rect.width / Math.max(1, rect.height);
      uniforms.uRes.value.set(rect.width, rect.height);

      var x0 = Math.max(0, rect.left), x1 = Math.min(vw, rect.right);
      var y0 = Math.max(0, rect.top), y1 = Math.min(vh, rect.bottom);
      if (x1 - x0 < 2 || y1 - y0 < 2) return;
      renderer.setViewport(rect.left, vh - rect.bottom, rect.width, rect.height);
      renderer.setScissor(x0, vh - y1, x1 - x0, y1 - y0);
      renderer.setScissorTest(true);
      renderer.render(scene, cam);
    },
    dispose: function () {
      if (tex) tex.dispose();
      if (fallbackTex) fallbackTex.dispose();
      geo.dispose();
      mat.dispose();
    },
  };
}


/**
 * Interactive 3D floating green-screen Flow video cutout with perceptual
 * Y/green-dominance chroma keying, anti-green despill, soft edge AA,
 * gentle parabolic 3D depth relief, and subtle radial rim glow.
 * Implements the same `ModelRig` interface as `createModelRig` so both
 * ScrollTrigger chapters (`site-cinematic-3d.js`) and Studio Inspector (`studio-stage.tsx`)
 * drive it uniformly.
 */
var __chromaVideoPool = {};

function acquireChromaVideo(url) {
  if (typeof document === "undefined" || !url) return null;
  var entry = __chromaVideoPool[url];
  if (entry) {
    if (entry.releaseTimer) {
      clearTimeout(entry.releaseTimer);
      entry.releaseTimer = null;
    }
    entry.refs += 1;
    var pr = entry.video.play();
    if (pr && typeof pr.catch === "function") pr.catch(function () {});
    return entry.video;
  }
  var video = document.createElement("video");
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = "auto";
  video.crossOrigin = "anonymous";
  video.setAttribute("muted", "");
  video.setAttribute("playsinline", "");
  video.setAttribute("aria-hidden", "true");
  video.style.cssText = "position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0.001;pointer-events:none;";
  if (document.body) document.body.appendChild(video);
  video.src = url;
  var p = video.play();
  if (p && typeof p.catch === "function") p.catch(function () {});
  __chromaVideoPool[url] = { video: video, refs: 1, releaseTimer: null };
  return video;
}

function releaseChromaVideo(url) {
  var entry = url ? __chromaVideoPool[url] : null;
  if (!entry) return;
  entry.refs = Math.max(0, entry.refs - 1);
  if (entry.refs === 0) {
    entry.releaseTimer = setTimeout(function () {
      var cur = __chromaVideoPool[url];
      if (!cur || cur.refs > 0) return;
      delete __chromaVideoPool[url];
      try {
        cur.video.pause();
        if (cur.video.parentNode) cur.video.parentNode.removeChild(cur.video);
        cur.video.removeAttribute("src");
        cur.video.load();
      } catch (_e) {}
    }, 650);
  }
}

export function createChromaCutoutRig(T, opts) {
  var o = opts || {};
  var chromaUrl = o.chromaUrl || "";
  var accentHex = o.accent || "#d2ff00";
  var pivot = new T.Group();
  var norm = new T.Group();
  var inner = new T.Group();
  pivot.add(norm);
  norm.add(inner);

  var video = acquireChromaVideo(chromaUrl);
  var tex = null;
  var aspect = 16 / 9;

  if (video) {
    tex = new T.VideoTexture(video);
    tex.minFilter = T.LinearFilter;
    tex.magFilter = T.LinearFilter;
    tex.generateMipmaps = false;
    tex.wrapS = T.ClampToEdgeWrapping;
    tex.wrapT = T.ClampToEdgeWrapping;
  }

  // Subtle soft volumetric radial aura behind subject so dark garments/metal separate crisply on obsidian hero sections
  var glowGeo = new T.PlaneGeometry(2.55, 2.55, 1, 1);
  var glowMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    uniforms: {
      uColor: { value: new T.Color(accentHex) },
      uOpacity: { value: 0.20 },
      uPulse: { value: 0 },
    },
    vertexShader: [
      "varying vec2 vUv;",
      "void main(){",
      "  vUv = uv;",
      "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
      "}"
    ].join("\n"),
    fragmentShader: [
      "uniform vec3 uColor;",
      "uniform float uOpacity;",
      "uniform float uPulse;",
      "varying vec2 vUv;",
      "void main(){",
      "  float d = length(vUv - 0.5) * 2.0;",
      "  float g = smoothstep(1.0, 0.08, d);",
      "  g = g * g * (uOpacity + uPulse * 0.08);",
      "  gl_FragColor = vec4(uColor * 0.85, g);",
      "}"
    ].join("\n"),
  });
  var glowMesh = new T.Mesh(glowGeo, glowMat);
  glowMesh.position.set(0, 0, -0.22);
  inner.add(glowMesh);

  // Base 16:9 curved spatial relief card (height ~2.18 fits the 3D bounding sphere while showcasing subject at hero scale)
  var planeH = 2.18;
  var planeW = planeH * aspect;
  var cardGeo = new T.PlaneGeometry(planeW, planeH, 28, 16);
  var posAttr = cardGeo.attributes.position;
  for (var i = 0; i < posAttr.count; i++) {
    var vx = posAttr.getX(i);
    var vy = posAttr.getY(i);
    var nx = vx / (planeW * 0.5);
    var ny = vy / (planeH * 0.5);
    // Gentle convex center relief so mouse tilt reveals volumetric curvature
    posAttr.setZ(i, 0.10 * (1.0 - nx * nx * 0.72) * (1.0 - ny * ny * 0.35));
  }
  cardGeo.computeVertexNormals();

  var cardMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {
      uTex: { value: tex },
      uTime: { value: 0 },
      uReady: { value: 0 },
      uGlass: { value: 0 },
      uKeyStrength: { value: 1.0 },
      uAccent: { value: new T.Color(accentHex) },
    },
    vertexShader: [
      "uniform float uTime;",
      "varying vec2 vUv;",
      "varying float vEdge;",
      "void main(){",
      "  vUv = uv;",
      "  vec3 pos = position;",
      "  float dist = length((uv - 0.5) * vec2(1.4, 1.0));",
      "  pos.z += sin(uTime * 1.15 + pos.x * 1.4) * 0.014 * (1.0 - dist * 0.4);",
      "  vEdge = clamp(dist, 0.0, 1.0);",
      "  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);",
      "}"
    ].join("\n"),
    fragmentShader: [
      "uniform sampler2D uTex;",
      "uniform float uReady;",
      "uniform float uGlass;",
      "uniform vec3 uAccent;",
      "varying vec2 vUv;",
      "varying float vEdge;",
      "void main(){",
      "  if (uReady < 0.01) discard;",
      "  vec4 tex = texture2D(uTex, vUv);",
      "  vec3 col = tex.rgb;",
      "  float maxRB = max(col.r, col.b);",
      "  float gExcess = col.g - maxRB;",
      "  float gDom = gExcess / max(col.g, 0.10);",
      "  // Primary bright chroma key + studio green floor shadow removal (preserve dark smoked glass)",
      "  float bgKey = smoothstep(0.085, 0.275, gExcess);",
      "  float shadowKey = smoothstep(0.42, 0.66, gDom) * smoothstep(0.06, 0.20, gExcess) * smoothstep(0.18, 0.34, col.g);",
      "  float keyAmt = max(bgKey, shadowKey);",
      "  float alpha = clamp(1.0 - keyAmt, 0.0, 1.0);",
      "  // Tiny outer codec border fade so 1920x1080 edge macroblocks never draw a faint box",
      "  float frameFade = smoothstep(0.0, 0.016, vUv.x) * smoothstep(1.0, 0.984, vUv.x)",
      "                  * smoothstep(0.0, 0.012, vUv.y) * smoothstep(1.0, 0.988, vUv.y);",
      "  alpha *= frameFade * uReady;",
      "  if (alpha < 0.015) discard;",
      "  // Anti-green despill: clamp green bounce off metallic, chrome, white steam & glass reflections",
      "  float spill = max(0.0, col.g - (maxRB * 0.92 + mix(col.r, col.b, 0.5) * 0.08));",
      "  float despillMix = smoothstep(0.01, 0.14, spill);",
      "  vec3 despilled = vec3(",
      "    col.r + spill * 0.16,",
      "    min(col.g, maxRB * 0.89 + mix(col.r, col.b, 0.5) * 0.08),",
      "    col.b + spill * 0.18",
      "  );",
      "  col = mix(col, despilled, 0.96 * despillMix);",
      "  // Subtle interactive rim shimmer when glass/hover mode is elevated",
      "  col += uAccent * (uGlass * 0.05 * vEdge);",
      "  gl_FragColor = vec4(clamp(col, 0.0, 1.0), alpha);",
      "}"
    ].join("\n"),
  });

  var cardMesh = new T.Mesh(cardGeo, cardMat);
  cardMesh.renderOrder = 2;
  inner.add(cardMesh);

  var readyBlend = 0;

  return {
    pivot: pivot,
    norm: norm,
    inner: inner,
    fit: 1.04,
    baseRotX: 0.03,
    baseRotY: 0,
    isChroma: true,
    video: video,
    setGlass: function (themeOrAmount) {
      var isPaper = themeOrAmount === "paper" || themeOrAmount === 1;
      var g = typeof themeOrAmount === "number" ? Math.max(0, Math.min(1, themeOrAmount)) : (isPaper ? 0 : 1);
      cardMat.uniforms.uGlass.value = isPaper ? 0 : 0.35;
      glowMat.uniforms.uOpacity.value = isPaper ? 0.03 : (0.14 + g * 0.08);
    },
    tick: function (t, state) {
      var s = state || {};
      if (video && video.readyState >= 2) {
        if (video.paused) {
          var p = video.play();
          if (p && typeof p.catch === "function") p.catch(function () {});
        }
        if (video.videoWidth > 0 && video.videoHeight > 0) {
          var nat = video.videoWidth / video.videoHeight;
          if (Math.abs(nat - aspect) > 0.02) {
            cardMesh.scale.x = nat / aspect;
          }
        }
        if (tex) tex.needsUpdate = true;
        readyBlend = Math.min(1, readyBlend + 0.12);
      }
      cardMat.uniforms.uTime.value = t;
      cardMat.uniforms.uReady.value = readyBlend;
      glowMat.uniforms.uPulse.value = s.pulse || 0;
    },
    dispose: function () {
      releaseChromaVideo(chromaUrl);
      if (tex) tex.dispose();
      glowGeo.dispose();
      glowMat.dispose();
      cardGeo.dispose();
      cardMat.dispose();
    },
  };
}
