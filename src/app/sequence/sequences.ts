// Pre-rendered explode sequences captured from each story's live model (tools/aluminum-cell/pictures.mjs, tools/product-models/pictures.mjs).
// Frame 0 is assembled; the last frame is fully separated.
export type Sequence = { frames: number; width: number; height: number }

export const sequences: Record<string, Sequence> = {
  aluminum: { frames: 30, width: 900, height: 860 },
  'graphics-card': { frames: 30, width: 900, height: 860 },
  'resin-printer': { frames: 30, width: 900, height: 860 },
  'mechanical-watch': { frames: 30, width: 900, height: 860 },
}

export const frameSrc = (base: string, slug: string, index: number) => `${base}images/sequences/${slug}/${String(index).padStart(2, '0')}.webp`
