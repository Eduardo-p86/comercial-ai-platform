import type * as THREE from 'three'
import type { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export type ModelMode = import('./site-templates').ThreeSceneMode

export interface ModelPalette {
  mode: ModelMode
  /** Cor de destaque (hex). */
  accent: string
  /** Destaque escurecido (hex), usado em fitas, molhos e anéis. */
  accentDeep: string
  initials: string
  name: string
  segment: string
  /** Família CSS da serifada, usada no rótulo do frasco. */
  serifFont: string
}

export interface ModelTickState {
  zone: 'hero' | 'stage' | 'footer' | string
  /** Progresso 0..1 dentro da zona. */
  p: number
  pulse: number
}

export interface ModelRig {
  pivot: THREE.Group
  norm: THREE.Group
  inner: THREE.Group
  fit: number
  baseRotX: number
  baseRotY: number
  isChroma?: boolean
  setGlass(theme: 'dark' | 'paper'): void
  tick(t: number, st: ModelTickState): void
  dispose(): void
}

export function createModelRig(
  T: typeof THREE & { RoundedBoxGeometry: typeof RoundedBoxGeometry },
  P: ModelPalette
): ModelRig

export interface AuroraLayer {
  uniforms: {
    uTime: { value: number }
    uAlpha: { value: number }
    uProgress: { value: number }
    uLight: { value: number }
  }
  enabled: boolean
  setTheme(theme: 'dark' | 'paper'): void
  render(
    renderer: THREE.WebGLRenderer,
    rect: { left: number; top: number; right: number; bottom: number; width: number; height: number },
    vw: number,
    vh: number,
    mouseX: number,
    mouseY: number,
    focus?: { left: number; top: number; width: number; height: number }
  ): void
  dispose(): void
}

export function createAuroraLayer(T: typeof THREE, P: Pick<ModelPalette, 'accent' | 'accentDeep'>): AuroraLayer

export interface ParticleField {
  points: THREE.Points
  uniforms: {
    uTime: { value: number }
    uSize: { value: number }
    uPixelRatio: { value: number }
    uSwirl: { value: number }
    uOpacity: { value: number }
  }
  setTheme(theme: 'dark' | 'paper'): void
  setDensity(fraction: number): void
  dispose(): void
}

export function createParticleField(
  T: typeof THREE,
  P: Pick<ModelPalette, 'accent' | 'accentDeep'>,
  count?: number
): ParticleField

export interface VideoShaderLayer {
  uniforms: Record<string, { value: unknown }>
  enabled: boolean
  setTheme(isDark: boolean, bgHex?: string): void
  setShaderMode(modeName: 'meraia' | 'ethiack' | 'falsesaint' | 'lando'): void
  render(
    renderer: THREE.WebGLRenderer,
    rect: { left: number; top: number; right: number; bottom: number; width: number; height: number },
    vw: number,
    vh: number,
    mouseX: number,
    mouseY: number,
    dt?: number,
    scrollVel?: number
  ): void
  dispose(): void
}

export function createVideoShaderLayer(
  T: typeof THREE,
  opts?: {
    videoEl?: HTMLVideoElement | null
    fallbackImgEl?: HTMLImageElement | null
    accent?: string
    bgColor?: string
    shaderMode?: 'meraia' | 'ethiack' | 'falsesaint' | 'lando'
    isDark?: boolean
    alpha?: number
  }
): VideoShaderLayer

export function createChromaCutoutRig(T: typeof THREE, opts?: Partial<ModelPalette> & { chromaUrl?: string }): ModelRig;
