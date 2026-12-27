import { describe, expect, it } from 'vitest'
import { claims } from './claims'
import { chapters } from './content'
import { sources } from './sources'
import { beatFromHash } from '../../../ui/model/story'
import { beatText, looks, tourIds, tourStops } from './tour'

describe('guided tour', () => {
  it('visits every chapter in order, with one description for each view', () => {
    expect(tourStops).toHaveLength(32)
    expect(looks).toHaveLength(32)
    expect(new Set(tourIds).size).toBe(tourIds.length)
    expect([...new Set(tourStops.map(stop => stop.chapter))]).toEqual(chapters.map((_, index) => index))
    tourStops.slice(1).forEach((stop, index) => expect(stop.chapter).toBeGreaterThanOrEqual(tourStops[index].chapter))
  })
  it('gives every view its own copy and existing sources', () => {
    const texts = tourIds.map((_, index) => beatText(index))
    expect(new Set(texts.map(text => text.title)).size).toBe(tourIds.length)
    texts.forEach((text, index) => {
      expect(text.sources.length, tourIds[index]).toBeGreaterThan(0)
      text.sources.forEach(id => expect(sources[id].title, tourIds[index]).toBeTruthy())
    })
  })
  it('backs every registered claim with a source and an existing chapter', () => {
    const ids = new Set(chapters.map(chapter => chapter.id))
    for (const claim of claims) {
      expect(sources[claim.source], claim.id).toBeDefined()
      expect(claim.chapters.filter(id => !ids.has(id)), claim.id).toEqual([])
    }
  })
  it('keeps former chapter links and unknown fragments working', () => {
    chapters.forEach((chapter, index) => expect(tourStops[beatFromHash({ ids: tourIds }, `#${chapter.id}`)].chapter).toBe(index))
    expect(beatFromHash({ ids: tourIds }, '#current-3')).toBe(tourIds.indexOf('current-3'))
    expect(beatFromHash({ ids: tourIds }, '#unknown')).toBe(0)
    expect(beatText(tourIds.indexOf('electrolysis-3')).title).not.toBe(chapters[6].title)
  })
})
