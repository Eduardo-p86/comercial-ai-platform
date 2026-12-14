import fs from 'fs'
import path from 'path'
import type { ThreeSceneMode } from './site-templates'
import { CHROMA_VIDEO_BY_SCENE } from './site-chroma'

export type AwwwardsShaderMode = 'meraia' | 'ethiack' | 'falsesaint' | 'lando'

export interface SceneMediaSpec {
  videoUrl: string
  secondaryVideoUrl: string
  shaderMode: AwwwardsShaderMode
  flowPromptHint: string
  chromaVideoUrl: string | null
}

const SCENE_FALLBACK_MP4: Record<ThreeSceneMode, string> = {
  burger: 'burger.mp4',
  coffee: 'coffee.mp4',
  gelato: 'gelato.mp4',
  gym: 'gym.mp4',
  jewelry: 'jewelry.mp4',
  nail: 'nail.mp4',
  pet: 'pet.mp4',
  photo: 'photo.mp4',
  pizza: 'pizza.mp4',
  realty: 'realty.mp4',
  tattoo: 'tattoo.mp4',
  tech: 'tech.mp4',
  clipper: 'tattoo.mp4',
  beauty: 'nail.mp4',
  gastro: 'pizza.mp4',
  fashion: 'jewelry.mp4',
  clinic: 'photo.mp4',
  helmet: 'tech.mp4',
  pin: 'coffee.mp4',
  agency: 'realty.mp4',
}

const SCENE_SECONDARY_MP4: Record<ThreeSceneMode, string> = {
  burger: 'pizza.mp4',
  coffee: 'gelato.mp4',
  gelato: 'coffee.mp4',
  gym: 'tech.mp4',
  jewelry: 'photo.mp4',
  nail: 'jewelry.mp4',
  pet: 'realty.mp4',
  photo: 'jewelry.mp4',
  pizza: 'burger.mp4',
  realty: 'photo.mp4',
  tattoo: 'gym.mp4',
  tech: 'photo.mp4',
  clipper: 'tech.mp4',
  beauty: 'jewelry.mp4',
  gastro: 'burger.mp4',
  fashion: 'photo.mp4',
  clinic: 'nail.mp4',
  helmet: 'gym.mp4',
  pin: 'realty.mp4',
  agency: 'tech.mp4',
}

const SCENE_SHADER_MODE: Record<ThreeSceneMode, AwwwardsShaderMode> = {
  clipper: 'falsesaint',
  tattoo: 'falsesaint',
  gym: 'falsesaint',
  helmet: 'falsesaint',

  beauty: 'meraia',
  nail: 'meraia',
  jewelry: 'meraia',
  gelato: 'meraia',
  pet: 'meraia',

  clinic: 'ethiack',
  photo: 'ethiack',
  tech: 'ethiack',
  realty: 'ethiack',
  agency: 'ethiack',

  fashion: 'lando',
  gastro: 'lando',
  burger: 'lando',
  pizza: 'lando',
  coffee: 'lando',
  pin: 'lando',
}

const FLOW_HINTS: Partial<Record<ThreeSceneMode, string>> = {
  clipper: 'Slow motion studio macro of black titanium hair clipper cutting crisp fade with dramatic rim light, dark moody barbershop atmosphere, 4k cinema loop',
  beauty: 'Luxury amber glass serum bottle rotating in silky rising steam and golden water droplets, editorial couture macro lighting, 4k loop',
  fashion: 'Architectural monochrome fabric billowing in wind tunnel under electric lime rim spotlight, high fashion runway film loop',
  clinic: 'Translucent pearl glass essence sphere floating in serene alabaster clinical light with soft caustic waves, minimalist luxury 4k loop',
  gastro: 'Slow motion chef glazing seared gourmet course with dramatic fire ember sparks in dark Michelin kitchen, 4k macro loop',
  helmet: 'Carbon fiber motorsport aero helmet rotating under neon lime scanning laser grid on wet obsidian floor, 4k WebGL studio loop',
}

export function resolveSceneMedia(sceneMode: ThreeSceneMode): SceneMediaSpec {
  const dir = path.join(process.cwd(), 'public', 'campaign-videos')
  const dedicated = `${sceneMode}.mp4`
  const primaryFile = fs.existsSync(path.join(dir, dedicated))
    ? dedicated
    : SCENE_FALLBACK_MP4[sceneMode] || 'jewelry.mp4'
  const secondaryFile = SCENE_SECONDARY_MP4[sceneMode] || 'photo.mp4'

  const chromaRel = CHROMA_VIDEO_BY_SCENE[sceneMode] || null
  const chromaVideoUrl = chromaRel && fs.existsSync(path.join(process.cwd(), 'public', chromaRel.replace(/^\//, '')))
    ? chromaRel
    : null

  return {
    videoUrl: `/campaign-videos/${primaryFile}`,
    secondaryVideoUrl: `/campaign-videos/${secondaryFile}`,
    shaderMode: SCENE_SHADER_MODE[sceneMode] || 'lando',
    flowPromptHint: FLOW_HINTS[sceneMode] || '',
    chromaVideoUrl,
  }
}
