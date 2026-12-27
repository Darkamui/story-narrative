import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { stories } from '../stories'
import { frameSrc, sequences } from './sequences'

describe('explode sequences', () => {
  it('exist for every published story', () => {
    for (const story of stories) {
      const sequence = sequences[story.slug]
      expect(sequence).toBeDefined()
      for (let index = 0; index < sequence.frames; index++) expect(existsSync(`public/${frameSrc('', story.slug, index)}`)).toBe(true)
    }
  })
})
