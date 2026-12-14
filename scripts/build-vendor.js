const path = require('path')
const fs = require('fs')
const { webpack } = require('next/dist/compiled/webpack/bundle5')()
const terser = require('next/dist/compiled/terser')

const root = path.resolve(__dirname, '..')
const entryFile = path.join(__dirname, 'vendor-entry.js')
const outDir = path.join(root, 'public', 'vendor')
const outFile = 'skr-vendor.min.js'

if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true })
}

const entrySource = `
import {
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  Group,
  Mesh,
  Points,
  MeshStandardMaterial,
  MeshPhysicalMaterial,
  MeshBasicMaterial,
  PointsMaterial,
  AmbientLight,
  DirectionalLight,
  PointLight,
  SpotLight,
  CylinderGeometry,
  BoxGeometry,
  SphereGeometry,
  TorusGeometry,
  TorusKnotGeometry,
  IcosahedronGeometry,
  OctahedronGeometry,
  ConeGeometry,
  RingGeometry,
  PlaneGeometry,
  TubeGeometry,
  LatheGeometry,
  CapsuleGeometry,
  ExtrudeGeometry,
  Shape,
  CatmullRomCurve3,
  QuadraticBezierCurve3,
  CubicBezierCurve3,
  BufferGeometry,
  Float32BufferAttribute,
  Color,
  Vector2,
  Vector3,
  MathUtils,
  Clock,
  FogExp2,
  DoubleSide,
  FrontSide,
  AdditiveBlending,
  PMREMGenerator,
  ACESFilmicToneMapping,
  SRGBColorSpace,
  InstancedMesh,
  Object3D,
  Matrix4,
  Quaternion,
  Euler,
  HemisphereLight,
  CircleGeometry,
  DodecahedronGeometry,
  Path,
  BufferAttribute,
  Box3,
  Sphere,
  CanvasTexture,
  RepeatWrapping,
  ClampToEdgeWrapping,
  LinearSRGBColorSpace,
  BackSide,
  NormalBlending,
  AgXToneMapping,
  NeutralToneMapping,
  MeshLambertMaterial,
  LineBasicMaterial,
  Line,
  LineLoop,
  Raycaster,
  ShaderMaterial,
  Camera,
  Texture,
  VideoTexture,
  LinearFilter
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import Lenis from 'lenis';
import { createModelRig, createChromaCutoutRig, createAuroraLayer, createParticleField, createVideoShaderLayer } from '../lib/site-3d-models.js';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const THREE_EXPORT = {
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  Group,
  Mesh,
  Points,
  MeshStandardMaterial,
  MeshPhysicalMaterial,
  MeshBasicMaterial,
  PointsMaterial,
  AmbientLight,
  DirectionalLight,
  PointLight,
  SpotLight,
  CylinderGeometry,
  BoxGeometry,
  SphereGeometry,
  TorusGeometry,
  TorusKnotGeometry,
  IcosahedronGeometry,
  OctahedronGeometry,
  ConeGeometry,
  RingGeometry,
  PlaneGeometry,
  TubeGeometry,
  LatheGeometry,
  CapsuleGeometry,
  ExtrudeGeometry,
  Shape,
  CatmullRomCurve3,
  QuadraticBezierCurve3,
  CubicBezierCurve3,
  BufferGeometry,
  Float32BufferAttribute,
  Color,
  Vector2,
  Vector3,
  MathUtils,
  Clock,
  FogExp2,
  DoubleSide,
  FrontSide,
  AdditiveBlending,
  PMREMGenerator,
  ACESFilmicToneMapping,
  SRGBColorSpace,
  InstancedMesh,
  Object3D,
  Matrix4,
  Quaternion,
  Euler,
  HemisphereLight,
  CircleGeometry,
  DodecahedronGeometry,
  Path,
  BufferAttribute,
  Box3,
  Sphere,
  CanvasTexture,
  RepeatWrapping,
  ClampToEdgeWrapping,
  LinearSRGBColorSpace,
  BackSide,
  NormalBlending,
  AgXToneMapping,
  NeutralToneMapping,
  MeshLambertMaterial,
  LineBasicMaterial,
  Line,
  LineLoop,
  Raycaster,
  ShaderMaterial,
  Camera,
  Texture,
  VideoTexture,
  LinearFilter,
  RoomEnvironment,
  RoundedBoxGeometry
};

if (typeof window !== 'undefined') {
  window.THREE = THREE_EXPORT;
  window.gsap = gsap;
  window.ScrollTrigger = ScrollTrigger;
  window.Lenis = Lenis;
  window.SKR_MODELS = { createModelRig, createChromaCutoutRig, createAuroraLayer, createParticleField, createVideoShaderLayer };
  window.SKR_VENDOR = { THREE: THREE_EXPORT, gsap, ScrollTrigger, Lenis };
}
`

fs.writeFileSync(entryFile, entrySource.trim() + '\n')

const compiler = webpack({
  mode: 'production',
  entry: entryFile,
  output: {
    path: outDir,
    filename: outFile,
  },
  resolve: {
    modules: [path.join(root, 'node_modules'), 'node_modules'],
  },
  optimization: {
    minimize: false,
    usedExports: true,
    sideEffects: true,
  },
  performance: {
    hints: false,
  },
})

compiler.run(async (err, stats) => {
  try { fs.unlinkSync(entryFile) } catch {}
  if (err) {
    console.error('Webpack fatal error:', err)
    process.exit(1)
  }
  const info = stats.toJson({ errors: true, warnings: true })
  if (stats.hasErrors()) {
    console.error('Webpack errors:', info.errors)
    process.exit(1)
  }
  const compiledPath = path.join(outDir, outFile)
  const rawCode = fs.readFileSync(compiledPath, 'utf-8')
  const min = await terser.minify(rawCode, { compress: true, mangle: true })
  if (min.code) {
    fs.writeFileSync(compiledPath, min.code, 'utf-8')
  }
  const size = fs.statSync(compiledPath).size
  console.log('Built', compiledPath, 'size =', size, 'bytes (' + (size / 1024).toFixed(1) + ' KB)')
  compiler.close(() => process.exit(0))
})
