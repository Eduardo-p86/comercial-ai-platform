// Model dimensions are normalized by createModelRig after initial posing.
function workbench(T) {
  const group = new T.Group();
  function part(parent, shape, material, x = 0, y = 0, z = 0) {
    const mesh = new T.Mesh(shape, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  const surface = (color, metalness = 0, roughness = 0.4) => new T.MeshStandardMaterial({ color, metalness, roughness });
  const box = (w, h, d, bevel = 0.035) => new T.RoundedBoxGeometry(w, h, d, 2, bevel);
  const cylinder = (top, bottom, h) => new T.CylinderGeometry(top, bottom, h, 48);
  const ring = (radius, thickness, arc = Math.PI * 2) => new T.TorusGeometry(radius, thickness, 10, 64, arc);
  const profile = (pts, segments = 48) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), segments);
  let sphere;
  function oval(parent, material, scale, x, y, z) {
    sphere ||= new T.SphereGeometry(1, 24, 16);
    const mesh = part(parent, sphere, material, x, y, z);
    mesh.scale.set(...scale);
    return mesh;
  }
  function tube(parent, material, coords, radius) {
    const curve = new T.CatmullRomCurve3(coords.map(p => new T.Vector3(...p)));
    return part(parent, new T.TubeGeometry(curve, 40, radius, 10, false), material);
  }
  return { group, part, surface, box, cylinder, ring, profile, oval, tube };
}

function nail(T, M, P) {
  const { group, part, surface, box, cylinder, profile } = workbench(T);
  const lacquer = new T.MeshPhysicalMaterial({ color: P.accent, clearcoat: 1, roughness: 0.18 });
  const glass = new T.MeshPhysicalMaterial({ color: 0xfce8ff, transparent: true, opacity: 0.31, depthWrite: false, roughness: 0.06 });
  part(group, box(1.04, 1.12, 0.76, 0.14), glass, -0.12, -0.34, 0).renderOrder = 2;
  part(group, box(0.9, 0.87, 0.65, 0.12), lacquer, -0.12, -0.41);
  part(group, cylinder(0.235, 0.27, 0.2), M.brushed, -0.12, 0.28);
  part(group, cylinder(0.145, 0.145, 0.016), M.gold, -0.12, -0.37, 0.398).rotation.x = Math.PI / 2;
  const brush = new T.Group();
  group.add(brush);
  part(brush, cylinder(0.25, 0.265, 0.64), M.chrome, 0, 0.55);
  part(brush, cylinder(0.034, 0.034, 0.38), surface(0xc9b6bd), 0, 0.04);
  part(brush, profile([[0.012,-0.34],[0.072,-0.32],[0.065,-0.18],[0.035,-0.14]]), lacquer);
  group.userData.tick = (time, { p }) => {
    brush.position.set(-0.12 + 0.26 * p, 0.72 + p * 0.43 + Math.sin(time) * 0.035, 0);
    brush.rotation.z = -0.12 - p * 0.31;
  };
  group.userData.baseRotY = -0.38;
  return group;
}

function tattoo(T, M) {
  const { group, surface, part, profile, cylinder, ring, tube } = workbench(T);
  const pen = new T.Group();
  group.add(pen);
  part(pen, profile([[0,-1.25],[0.035,-1.18],[0.105,-0.95],[0.17,-0.88],[0.195,-0.7],[0.22,-0.55],[0.22,0.58],[0.19,0.7],[0.15,0.76],[0,0.76]]), surface(0x363140, 0.85, 0.25));
  part(pen, cylinder(0.235, 0.24, 0.62), M.rubber, 0, -0.41);
  const grip = ring(0.237, 0.016);
  for (let i = 0; i < 6; i++) part(pen, grip, M.softTouch, 0, -0.66 + i * 0.092).rotation.x = Math.PI / 2;
  part(pen, cylinder(0.221, 0.224, 0.07), M.accent, 0, 0.24);
  part(pen, cylinder(0.1, 0.12, 0.16), M.brushed, 0, 0.8);
  tube(pen, M.rubber, [[0,0.88,0],[0.03,1.05,0],[0.23,1.13,-0.1],[0.43,1.02,-0.28]], 0.027);
  const cup = part(group, profile([[0,-0.13],[0.125,-0.13],[0.185,0.04],[0.2,0.07],[0.155,0.07],[0.115,-0.07],[0,-0.07]]), surface(0xf2e7ec), 0.59, -0.9, 0.1);
  part(cup, cylinder(0.153, 0.153, 0.008), M.black, 0, 0.037);
  group.userData.tick = (time, { p }) => { pen.rotation.z = -0.38 + 0.24 * p + Math.sin(time * 0.65) * 0.025; };
  return group;
}

function pet(T, M) {
  const { group, surface, part, cylinder, ring, oval, box } = workbench(T);
  const strap = surface(0x286864, 0, 0.58);
  strap.side = T.DoubleSide;
  const collar = part(group, new T.CylinderGeometry(0.83, 0.83, 0.26, 64, 1, true), strap, 0, 0.24);
  collar.rotation.z = -0.12;
  const trim = ring(0.83, 0.016), leather = surface(0xc89c72, 0, 0.66);
  for (const y of [-0.122, 0.122]) part(collar, trim, leather, 0, y).rotation.x = Math.PI / 2;
  part(collar, box(0.24, 0.3, 0.08), M.brushed, -0.53, 0, 0.65).rotation.y = -0.55;
  const tag = new T.Group();
  tag.position.set(0.08, 0.18, 0.84);
  group.add(tag);
  part(tag, ring(0.13, 0.032), M.gold, 0, -0.13);
  part(tag, cylinder(0.32, 0.32, 0.07), M.gold, 0, -0.5).rotation.x = Math.PI / 2;
  part(tag, cylinder(0.281, 0.28, 0.02), M.accent, 0, -0.5, 0.042).rotation.x = Math.PI / 2;
  oval(tag, M.porcelain, [0.103,0.074,0.024], 0, -0.55, 0.066);
  for (let i = 0; i < 4; i++) {
    const angle = (i - 1.5) * 0.6;
    oval(tag, M.porcelain, [0.036,0.049,0.02], 0.14 * Math.sin(angle), -0.51 + 0.14 * Math.cos(angle), 0.065);
  }
  group.userData.baseRotX = 0.32;
  group.userData.tick = (time, { p }) => { tag.rotation.z = Math.sin(time * 1.3) * (0.07 + 0.16 * p); };
  return group;
}

function gym(T, M) {
  const { group, surface, part, profile, tube, cylinder, box } = workbench(T);
  const iron = surface(0x263736, 0.58, 0.66);
  part(group, profile([[0,-0.96],[0.47,-0.96],[0.67,-0.81],[0.8,-0.54],[0.83,-0.22],[0.74,0.08],[0.5,0.31],[0.29,0.43],[0,0.44]]), iron);
  tube(group, iron, [[-0.44,0.22,0],[-0.64,0.62,0],[-0.55,1.03,0],[-0.35,1.12,0],[0.35,1.12,0],[0.55,1.03,0],[0.64,0.62,0],[0.44,0.22,0]], 0.12);
  part(group, cylinder(0.245, 0.245, 0.03), M.brushed, 0, -0.33, 0.8).rotation.x = Math.PI / 2;
  part(group, box(0.07, 0.19, 0.018, 0.008), M.accent, -0.064, -0.32, 0.824);
  part(group, box(0.07, 0.28, 0.018, 0.008), M.accent, 0.064, -0.36, 0.824);
  group.userData.baseRotY = -0.35;
  group.userData.tick = (time, { p }) => { group.rotation.z = -0.05 + Math.sin(time * 0.65) * 0.02 + p * 0.14; };
  return group;
}

function tech(T, M) {
  const { group, surface, part, ring, oval, box } = workbench(T);
  part(group, ring(0.84, 0.093, Math.PI), M.brushed, 0, 0.28);
  part(group, ring(0.883, 0.11, Math.PI), surface(0x242938, 0.2, 0.38), 0, 0.3);
  const cups = [];
  for (const side of [-1, 1]) {
    const cup = new T.Group();
    cup.position.set(side * 0.8, -0.26, 0);
    cups.push(cup);
    group.add(cup);
    part(cup, box(0.085, 0.54, 0.11), M.brushed, side * 0.025, 0.44);
    oval(cup, M.softTouch, [0.18,0.48,0.36], 0, 0, 0);
    oval(cup, M.brushed, [0.093,0.38,0.28], side * 0.14, 0, 0);
    const cushion = part(cup, ring(0.291, 0.093), M.rubber, -side * 0.12, 0, 0);
    cushion.rotation.y = Math.PI / 2;
    cushion.scale.y = 1.31;
    oval(cup, M.accent, [0.016,0.09,0.09], side * 0.235, 0, 0);
  }
  group.userData.baseRotY = -0.55;
  group.userData.tick = (time, { p }) => {
    cups.forEach((cup, index) => {
      const side = index * 2 - 1;
      cup.rotation.z = side * (0.12 + 0.21 * p);
      cup.rotation.y = side * (0.08 + Math.sin(time * 0.65) * 0.035);
    });
  };
  return group;
}

// Alternating crown and pavilion rings give each facet a distinct reflection.
function brilliantCut(T) {
  const positions=[], colors=[]
  const sides=16
  const rings=[[.004,-.12,0],[.30,.09,0],[.30,.108,0],[.238,.182,.5],[.157,.229,0],[.001,.229,0]]
  function point([radius,y,twist],i){
    const angle=(i+twist)*2*Math.PI/sides
    return [radius*Math.cos(angle),y,radius*Math.sin(angle)]
  }
  function facet(a,b,c,tone){
    positions.push(...a,...b,...c)
    for(let i=0;i<3;i++) colors.push(tone,tone*.988,Math.min(1,tone*1.015))
  }
  for(let band=0;band<rings.length-1;band++){
    for(let i=0;i<sides;i++){
      const a=point(rings[band],i), b=point(rings[band],i+1)
      const c=point(rings[band+1],i), d=point(rings[band+1],i+1)
      const tone=.65+.33*(.5+.5*Math.sin(i*2.25+band*1.41))
      facet(a,c,b,tone)
      facet(b,c,d,.70+.29*(1-tone))
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.computeVertexNormals()
  return geometry
}

function jewelry(T, M) {
  const { group, part, ring, oval } = workbench(T);
  part(group, ring(0.64, 0.094), M.gold);
  part(group, ring(0.64, 0.027), M.chrome, 0, 0, 0.075);
  const stone = new T.MeshPhysicalMaterial({color:0xfffcf4, vertexColors:true, roughness:.035, metalness:.23, transmission:.29, thickness:.22, ior:2.35, clearcoat:1, flatShading:true, envMapIntensity:1.65});
  const crown = new T.Group();
  crown.position.y = 0.71;
  group.add(crown);
  const gem = part(crown, brilliantCut(T), stone);
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3;
    oval(crown, M.gold, [0.033,0.12,0.033], Math.cos(angle) * 0.237, 0.055, Math.sin(angle) * 0.237);
  }
  group.userData.baseRotY = -0.36;
  group.userData.tick = (_time, { p }) => {
    gem.rotation.y = Math.PI / 8 + p * 0.18;
    group.rotation.z = -0.24 + 0.2 * p;
  };
  return group;
}

function realty(T) {
  const { group, surface, part, box, oval, cylinder } = workbench(T);
  const masonry = surface(0xf1e5ce, 0, 0.75);
  const concrete = surface(0xa89f89, 0, 0.68);
  const pane = surface(0x4c7477, 0.58, 0.2);
  const wood = surface(0x80563b, 0, 0.61);
  part(group, box(2.55, 0.13, 1.8), concrete, 0, -0.07);
  part(group, box(2.32, 0.055, 1.56), surface(0x84977a, 0, 0.87), 0, 0.02);
  part(group, box(1.64, 0.52, 0.92), masonry, -0.09, 0.31, -0.12);
  part(group, box(1.32, 0.38, 0.025), pane, -0.18, 0.31, 0.349);
  const mullion = box(0.025, 0.42, 0.034, 0.004);
  for (let i = 0; i < 5; i++) part(group, mullion, wood, -0.83 + i * 0.31, 0.31, 0.361);
  const floor = new T.Group();
  group.add(floor);
  part(floor, box(1.58, 0.38, 0.89), wood, 0.1, 0.76, -0.19);
  part(floor, box(1.28, 0.27, 0.025), pane, 0.09, 0.76, 0.263);
  part(floor, box(1.78, 0.08, 1.15), masonry, 0.1, 0.98, -0.13);
  part(group, box(1.99, 0.08, 1.21), masonry, -0.09, 0.59, -0.08);
  const step = box(0.48, 0.05, 0.11);
  for (let i = 0; i < 3; i++) part(group, step, concrete, -0.62, 0.074, 0.46 + i * 0.16);
  part(group, cylinder(0.048, 0.056, 0.39), wood, 0.93, 0.23, 0.48);
  oval(group, surface(0x466f52, 0, 0.83), [0.19,0.28,0.19], 0.93, 0.52, 0.48);
  group.userData.baseRotX = 0.24;
  group.userData.baseRotY = -0.49;
  group.userData.tick = (_time, { p }) => { floor.position.y = p * 0.25; };
  return group;
}

function photo(T, M) {
  const { group, surface, part, box, cylinder, ring } = workbench(T);
  const glass = new T.MeshPhysicalMaterial({ color: 0x19363f, metalness: 0.74, roughness: 0.08, clearcoat: 1, iridescence: 0.6 });
  part(group, box(1.63, 0.86, 0.52), surface(0x29282b, 0.08, 0.8));
  part(group, box(1.63, 0.17, 0.52), M.brushed, 0, 0.42);
  part(group, box(0.4, 0.16, 0.28), M.black, 0.03, 0.57, -0.04);
  part(group, cylinder(0.148, 0.148, 0.105), M.brushed, 0.54, 0.55);
  part(group, cylinder(0.105, 0.105, 0.06), M.accent, -0.57, 0.53, 0.04);
  part(group, box(0.24, 0.125, 0.035), glass, -0.52, 0.32, 0.274);
  const lens = new T.Group();
  lens.position.set(0.09, -0.02, 0.27);
  group.add(lens);
  part(lens, cylinder(0.35, 0.37, 0.4), M.black, 0, 0, 0.16).rotation.x = Math.PI / 2;
  const ridges = ring(0.35, 0.015);
  for (let i = 0; i < 5; i++) part(lens, ridges, i === 4 ? M.brushed : M.rubber, 0, 0, 0.04 + i * 0.078);
  part(lens, cylinder(0.31, 0.31, 0.012), glass, 0, 0, 0.367).rotation.x = Math.PI / 2;
  part(lens, ring(0.231, 0.009), M.brushed, 0, 0, 0.377);
  group.userData.baseRotY = -0.45;
  group.userData.tick = (_time, { p }) => { lens.position.z = 0.27 + 0.14 * p; };
  return group;
}

function agency(T, M) {
  const { group, surface, part, box } = workbench(T);
  const surfaces = [M.accent, M.brushed, surface(0x81ddc3, 0.16, 0.32)];
  const modules = [];
  const pillar = box(0.18, 0.91, 0.22), lintel = box(1.13, 0.2, 0.22);
  for (let i = 0; i < 3; i++) {
    const arch = new T.Group();
    modules.push(arch);
    group.add(arch);
    for (const x of [-0.48, 0.48]) part(arch, pillar, surfaces[i], x);
    part(arch, lintel, surfaces[i], 0, 0.43);
    arch.position.set((i - 1) * 0.16, (i - 1) * 0.12, (i - 1) * 0.37);
  }
  group.userData.baseRotY = -0.52;
  group.userData.baseRotX = 0.15;
  group.userData.tick = (time, { p }) => {
    modules.forEach((arch, i) => {
      arch.rotation.z = (i - 1) * (0.16 + p * 0.64) + 0.035 * Math.sin(time * 0.8 + i);
      arch.position.z = (i - 1) * (0.37 + p * 0.21);
    });
  };
  return group;
}

export const productScenes = { nail, tattoo, pet, gym, tech, jewelry, realty, photo, agency };
