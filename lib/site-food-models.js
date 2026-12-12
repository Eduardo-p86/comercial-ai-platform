// Culinary models share the centered rig, lighting and disposal of createModelRig.
// Coordinates use y as the vertical axis.
function surface(T, color, roughness = 0.55, metalness = 0) {
  return new T.MeshStandardMaterial({ color, roughness, metalness })
}
function mount(T, group, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, material)
  mesh.position.set(x, y, z)
  group.add(mesh)
  return mesh
}
function oval(T, group, material, center, radii, detail = 28) {
  const mesh = mount(T, group, new T.SphereGeometry(1, detail, Math.ceil(detail / 2)), material, ...center)
  mesh.scale.set(...radii)
  return mesh
}
function turn(T, group, material, profile, height = 0) {
  const outline = profile.map(([r, y]) => new T.Vector2(r, y))
  return mount(T, group, new T.LatheGeometry(outline, 64), material, 0, height, 0)
}
function cord(T, group, material, coordinates, thickness, segments = 32) {
  const curve = new T.CatmullRomCurve3(coordinates.map(([x, y, z]) => new T.Vector3(x, y, z)))
  return mount(T, group, new T.TubeGeometry(curve, segments, thickness, 6, false), material)
}
function ripple(T, geometry, amount, frequency) {
  const point = new T.Vector3()
  const positions = geometry.attributes.position
  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(positions, i)
    const large = Math.sin(frequency * point.x + 0.8 * Math.sin(point.z * 5)) * Math.cos(frequency * point.z - 1.7 * point.y)
    const grain = 0.35 * Math.sin(2.8 * frequency * (point.y + point.x))
    point.multiplyScalar(1 + amount * (large + grain))
    positions.setXYZ(i, point.x, point.y, point.z)
  }
  geometry.computeVertexNormals()
  return geometry
}
function randomSequence(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
function sprinkle(T, group, geometry, material, count, place) {
  const mesh = new T.InstancedMesh(geometry, material, count)
  const pose = new T.Object3D()
  for (let i = 0; i < count; i++) {
    place(pose, i)
    pose.updateMatrix()
    mesh.setMatrixAt(i, pose.matrix)
  }
  mesh.instanceMatrix.needsUpdate = true
  group.add(mesh)
  return mesh
}

// Fine striations and pores stay legible in the close camera position.
function foodMaterial(T, color, finish, seed) {
  const material = surface(T, color, finish === 'bread' ? .62 : .81)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  const pixels = ctx.createImageData(256,256)
  const random = randomSequence(seed)
  const wave = n => Math.sin(n * Math.PI * 2)
  for (let y=0; y<256; y++) {
    for (let x=0; x<256; x++) {
      const u=x/256, v=y/256, grain=random()
      const fold=wave(11*v + 1.7*wave(2*u) + .2*wave(3*v+u))
      const pores=grain < .09 ? 35 : 0
      const tone=finish==='ice' ? 220 + 15*fold - pores*.5 + 18*grain :
        finish==='meat' ? 162 + 57*wave(7*u+wave(5*v)) + 64*grain - pores :
        217 + 18*wave(3*v+wave(2*u)) + 22*grain - pores*.4
      const i=(y*256+x)*4
      pixels.data[i]=tone
      pixels.data[i+1]=tone
      pixels.data[i+2]=tone
      pixels.data[i+3]=255
    }
  }
  ctx.putImageData(pixels,0,0)
  const texture = new T.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.colorSpace = T.SRGBColorSpace
  material.map = texture
  material.bumpMap = texture
  material.bumpScale = finish==='meat' ? .045 : .019
  return material
}

export function buildGelato(T) {
  const sundae = new T.Group()
  const ceramic = surface(T, 0xace5ce, 0.22)
  const brass = surface(T, 0xd3a45a, 0.21, 0.65)
  turn(T, sundae, ceramic, [[0,-0.78],[0.40,-0.78],[0.43,-0.72],[0.21,-0.66],[0.13,-0.60],[0.14,-0.43],[0.39,-0.35],[0.64,-0.15],[0.76,0.10],[0.78,0.18],[0.73,0.19],[0.64,-0.02],[0.33,-0.26],[0,-0.27]])
  turn(T, sundae, brass, [[0.76,0.13],[0.782,0.14],[0.787,0.17],[0.772,0.18]])
  const scoops = new T.Group()
  sundae.add(scoops)
  const scoopGeometry = ripple(T, new T.SphereGeometry(1, 42, 26), 0.045, 13)
  const flavors = [[0xe9adba,-0.33,0.25,0.13,0.49],[0xacc878,0.34,0.29,0.10,0.46],[0xf6dcc0,0.03,0.65,-0.08,0.44]]
  for (const [color, x, y, z, radius] of flavors) {
    const scoop = mount(T, scoops, scoopGeometry, foodMaterial(T,color,'ice',color), x, y, z)
    scoop.scale.set(radius, radius * 0.94, radius)
  }
  const sauce = surface(T, 0x9a1936, 0.21)
  const syrup = []
  for (let i = 0; i <= 52; i++) {
    const u = i / 52, angle = u * 7.6, latitude = 0.23 + u * 1.18
    syrup.push([0.03 + 0.45 * Math.sin(latitude) * Math.cos(angle), 0.65 + 0.418 * Math.cos(latitude), -0.08 + 0.45 * Math.sin(latitude) * Math.sin(angle)])
  }
  cord(T, scoops, sauce, syrup, 0.022, 60)
  oval(T, scoops, surface(T, 0xbd153a, 0.19), [0.06, 1.13, -0.09], [0.13, 0.12, 0.13])
  cord(T, scoops, surface(T, 0x556327), [[0.06,1.22,-0.09],[0.06,1.33,-0.09],[0.15,1.43,-0.13],[0.23,1.46,-0.14]], 0.011)
  const wafer = mount(T, scoops, new T.CylinderGeometry(0.09,0.09,0.85,22), surface(T,0xd9a56a), 0.47,0.78,-0.20)
  wafer.rotation.z = -0.38
  const stripe = []
  for (let i = 0; i <= 64; i++) {
    const u = i / 64, angle = u * Math.PI * 7
    stripe.push([0.09 * Math.cos(angle), -0.40 + 0.80 * u, 0.09 * Math.sin(angle)])
  }
  cord(T, wafer, surface(T, 0x835030), stripe, 0.014, 64)
  sundae.userData.baseRotX = 0.15
  sundae.userData.tick = (time, state) => { scoops.position.y = 0.10 * state.p + 0.012 * Math.sin(time * 1.6) }
  return sundae
}

export function buildBurger(T) {
  const burger = new T.Group()
  const layers = []
  function layer(y) {
    const group = new T.Group()
    group.position.y = y
    burger.add(group)
    layers.push({ group, y })
    return group
  }
  const baked = foodMaterial(T,0xe89b43,'bread',184), toasted = surface(T, 0xa25727, 0.68)
  const lower = layer(-0.47)
  turn(T, lower, baked, [[0,-0.12],[0.61,-0.13],[0.77,-0.08],[0.81,0],[0.80,0.08],[0.72,0.13],[0,0.13]])
  const patty = layer(-0.26)
  const meat = ripple(T, new T.SphereGeometry(1,56,28), 0.056, 16)
  mount(T, patty, meat, foodMaterial(T,0x59372a,'meat',72)).scale.set(0.84,0.19,0.83)
  const cheddar = layer(-0.08)
  const slice = new T.PlaneGeometry(1.30,1.30,14,14)
  slice.rotateX(-Math.PI / 2)
  const points = slice.attributes.position
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), z = points.getZ(i)
    points.setY(i, -0.83 * Math.max(0, Math.hypot(x,z) - 0.63) + 0.018 * Math.sin(5 * x + 8 * z))
  }
  slice.computeVertexNormals()
  const cheese = surface(T, 0xffb82d, 0.37)
  cheese.side = T.DoubleSide
  mount(T, cheddar, slice, cheese).rotation.y = 0.19
  const greens = layer(0.03), leaf = surface(T, 0x79af46, 0.72)
  for (let i = 0; i < 10; i++) {
    const a = i * 2 * Math.PI / 10
    const lettuce = oval(T, greens, leaf, [0.54 * Math.cos(a),0.025 * Math.sin(3 * a),0.54 * Math.sin(a)], [0.37,0.058,0.23])
    lettuce.rotation.set(0.13, -a, 0.16 * Math.cos(3 * a))
  }
  const tomatoes = layer(0.14), tomato = surface(T, 0xdd4431, 0.38)
  for (let i = 0; i < 3; i++) {
    const a = i * 2 * Math.PI / 3
    mount(T, tomatoes, new T.CylinderGeometry(0.42,0.42,0.095,36), tomato, 0.36 * Math.cos(a),0,0.36 * Math.sin(a))
  }
  const top = layer(0.24)
  turn(T, top, toasted, [[0,-0.035],[0.75,-0.035],[0.82,0],[0.82,0.04],[0,0.04]])
  const dome = mount(T, top, new T.SphereGeometry(1,56,26,0,Math.PI * 2,0,Math.PI / 2), baked, 0,0.02,0)
  dome.scale.set(0.83,0.40,0.83)
  const rand = randomSequence(72)
  sprinkle(T, top, new T.SphereGeometry(1,8,6), surface(T,0xffe4a7), 64, pose => {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 0.92, h = Math.sqrt(1 - r * r)
    pose.position.set(0.835 * r * Math.cos(a),0.026 + 0.407 * h,0.835 * r * Math.sin(a))
    pose.rotation.set(0,rand() * Math.PI,a * 0.15)
    pose.scale.set(0.036,0.009,0.014)
  })
  burger.userData.baseRotX = 0.18
  burger.userData.tick = (time, state) => {
    const spread = Math.min(1, Math.max(0, state.p))
    layers.forEach(({ group, y }, i) => {
      group.position.y = y + (i - 2.5) * 0.19 * spread
      group.rotation.y = spread * Math.sin(i * 1.7 + time * 0.24) * 0.10
    })
  }
  return burger
}

export function buildCoffee(T) {
  const coffee = new T.Group(), glaze = surface(T, 0xe8d7ae, 0.18), blue = surface(T, 0x235e61, 0.23)
  turn(T, coffee, blue, [[0,-0.54],[0.55,-0.55],[0.97,-0.46],[1.00,-0.41],[0.98,-0.38],[0.63,-0.46],[0,-0.46]])
  const cup = new T.Group()
  coffee.add(cup)
  turn(T, cup, glaze, [[0,-0.45],[0.33,-0.45],[0.37,-0.39],[0.50,-0.30],[0.62,-0.05],[0.68,0.32],[0.67,0.38],[0.63,0.38],[0.61,0.31],[0.55,0.02],[0.46,-0.22],[0,-0.29]])
  cord(T, cup, glaze, [[0.60,0.23,0],[0.90,0.27,0],[1.00,0.10,0],[0.92,-0.12,0],[0.54,-0.24,0]],0.068)
  const espresso = surface(T, 0xa76539, 0.22), milk = surface(T, 0xffe9c9, 0.36)
  mount(T,cup,new T.CylinderGeometry(0.622,0.61,0.026,64),espresso,0,0.307,0)
  for (let i = 0; i < 7; i++) {
    const z = -0.32 + i * 0.085, span = 0.10 + 0.24 * Math.sin((i + 1) * Math.PI / 9)
    const pattern = [[-span,0.324,z+0.07],[-span*0.64,0.324,z-0.015],[0,0.324,z+0.07],[span*0.64,0.324,z-0.015],[span,0.324,z+0.07]]
    cord(T, cup, milk, pattern, 0.011 + i * 0.0008)
  }
  cord(T, cup, milk, [[0,0.326,-0.36],[0.015,0.326,-0.11],[0,0.326,0.18],[-0.04,0.326,0.35]],0.009)
  const clouds = []
  for (let i = 0; i < 3; i++) {
    const vapor = new T.MeshBasicMaterial({ color: 0xfff1d9, transparent: true, opacity: 0.15, depthWrite: false })
    const path = []
    for (let j = 0; j <= 18; j++) {
      const u = j / 18
      path.push([Math.sin(u * 5 + i) * 0.08 + 0.13 * (i - 1),0.40 + 0.62 * u,Math.cos(u * 3 + i) * 0.04])
    }
    clouds.push(cord(T,cup,vapor,path,0.008 + i * 0.001))
  }
  coffee.userData.baseRotX = 0.40
  coffee.userData.tick = (time, state) => {
    clouds.forEach((cloud, i) => {
      cloud.position.y = 0.04 * Math.sin(time + i)
      cloud.rotation.y = 0.45 * Math.sin(time * 0.5 + i)
      cloud.material.opacity = 0.11 + 0.05 * Math.cos(time + i)
    })
    cup.position.y = 0.08 * state.p
  }
  return coffee
}

export function buildPizza(T) {
  const pizza = new T.Group(), wood = surface(T, 0xab6d40, 0.78), dough = surface(T, 0xe8b26c, 0.77)
  turn(T, pizza, wood, [[0,-0.24],[1.05,-0.24],[1.10,-0.21],[1.10,-0.16],[1.05,-0.14],[0,-0.14]])
  const pie = new T.Group()
  pizza.add(pie)
  mount(T, pie, new T.CylinderGeometry(0.97,0.92,0.11,64), dough, 0,-0.09,0)
  const rim = new T.TorusGeometry(0.88,0.115,14,90)
  rim.rotateX(-Math.PI / 2)
  mount(T, pie, ripple(T, rim, 0.022, 18), dough)
  const sauce = surface(T, 0xb53722, 0.51)
  mount(T, pie, new T.CylinderGeometry(0.86,0.87,0.045,64), sauce, 0,-0.008,0)
  const rand = randomSequence(23), mozzarella = surface(T, 0xffe4b0, 0.48), basil = surface(T, 0x477d3d, 0.64)
  for (let i = 0; i < 11; i++) {
    const angle = 2.40 * i, r = 0.68 * Math.sqrt((i + 0.5) / 11)
    const x = Math.cos(angle) * r, z = Math.sin(angle) * r
    const cheese = oval(T, pie, mozzarella, [x,0.029,z], [0.16 + rand() * 0.045,0.032,0.11 + rand() * 0.04],18)
    cheese.rotation.y = angle
    if (i % 2 === 0) {
      const leaf = oval(T,pie,basil,[x+0.04,0.080,z],[0.052,0.016,0.11],16)
      leaf.rotation.set(0.09,angle+0.4,0.12)
    }
  }
  sprinkle(T, pie, new T.SphereGeometry(1,8,5), surface(T,0x714522,0.9), 64, pose => {
    const angle = rand() * 2 * Math.PI, r = 0.88 + (rand() - 0.5) * 0.11
    pose.position.set(r*Math.cos(angle),0.10+rand()*0.011,r*Math.sin(angle))
    pose.rotation.set(0,-angle,0)
    const scale = 0.016 + rand() * 0.026
    pose.scale.set(scale,0.007,scale*0.70)
  })
  pizza.userData.baseRotX = 0.53
  pizza.userData.tick = (time, state) => {
    pie.rotation.y = 0.36 * state.p
    pie.position.y = 0.09 * state.p + 0.008 * Math.sin(time * 1.2)
  }
  return pizza
}
