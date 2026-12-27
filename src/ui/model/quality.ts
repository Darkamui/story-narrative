import { useCallback, useState } from 'react'
import type { Quality } from './pace'

export type QualityChoice = 'auto' | Quality
const key = 'model-quality', choices: readonly string[] = ['auto', 'hd', 'standard', 'low']
function saved(): QualityChoice {
  try { const value = localStorage.getItem(key); return value && choices.includes(value) ? value as QualityChoice : 'auto' } catch { return 'auto' }
}
/** The visitor's choice, kept between stories and visits. */
export function useQuality() {
  const [quality, set] = useState(saved)
  const choose = useCallback((next: QualityChoice) => { set(next); try { localStorage.setItem(key, next) } catch { /* The choice works without storage. */ } }, [])
  return [quality, choose] as const
}
