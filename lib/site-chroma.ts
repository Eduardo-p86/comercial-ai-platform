import type { ThreeSceneMode } from './site-templates'

/**
 * Pure client/server mapping of scene modes that have a dedicated green-screen
 * Flow video in `public/chroma-videos/<mode>.mp4`. Keep this free of Node built-ins
 * so Client Components like `studio-stage.tsx` can import it directly.
 */
export const CHROMA_VIDEO_BY_SCENE: Partial<Record<ThreeSceneMode, string>> = {
  clipper: '/chroma-videos/clipper.mp4',
  beauty: '/chroma-videos/beauty.mp4',
  gastro: '/chroma-videos/gastro.mp4',
  fashion: '/chroma-videos/fashion.mp4',
  clinic: '/chroma-videos/clinic.mp4',
  helmet: '/chroma-videos/helmet.mp4',
  pin: '/chroma-videos/pin.mp4',
  gelato: '/chroma-videos/gelato.mp4',
  burger: '/chroma-videos/burger.mp4',
  coffee: '/chroma-videos/coffee.mp4',
  pizza: '/chroma-videos/pizza.mp4',
  nail: '/chroma-videos/nail.mp4',
  tattoo: '/chroma-videos/tattoo.mp4',
  gym: '/chroma-videos/gym.mp4',
  jewelry: '/chroma-videos/jewelry.mp4',
  realty: '/chroma-videos/realty.mp4',
  photo: '/chroma-videos/photo.mp4',
  agency: '/chroma-videos/agency.mp4',
}

export function getChromaVideoUrl(sceneMode: ThreeSceneMode): string | null {
  return CHROMA_VIDEO_BY_SCENE[sceneMode] ?? null
}
