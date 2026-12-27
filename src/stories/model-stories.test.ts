import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { maxParticles } from '../ui/model/particles'
import { beatFromHash, posterOf, translate, type ModelStoryConfig } from '../ui/model/story'
import { TrySession } from '../ui/model/try'
import { readParts, type LayoutFile } from '../ui/model/types'
import { story as card } from './graphics-card/content'
import { cycleAt, grownAt, layers } from './resin-printer/model'
import { story as printer } from './resin-printer/content'

const settings = [0, .1, .25, .45, .5, .75, .9, 1]
const partsOf = ({ product }: ModelStoryConfig) => readParts(JSON.parse(readFileSync(`public${product.base}layout.json`, 'utf8')) as LayoutFile, product.kinds)

/** Every text of the page where visitors try things. */
const wordsOf = (config: ModelStoryConfig['try']) => {
  const session = new TrySession(config)
  return [config.intro, config.note, ...config.actions.flatMap(action => [action.name, action.back, action.text, action.end]), ...config.dials.map(dial => dial.name), ...config.readouts(session).map(readout => readout.name)]
}

describe.each([card, printer].map(story => [story.slug, story] as const))('%s', (_, story) => {
  const { product, views, ids } = story, parts = partsOf(story)
  const valuesOf = (index: number) => { const control = views[index].control; return control?.type === 'choice' ? control.options.map((_, option) => option) : settings }

  it('assigns every drawn shape to one component, and every component to an assembly', () => {
    const { types } = JSON.parse(readFileSync(`public${product.base}layout.json`, 'utf8')) as LayoutFile
    const known = product.kinds.flatMap(kind => kind.types)
    expect(Object.keys(types).filter(type => !known.includes(type))).toEqual([])
    expect(new Set(known).size).toBe(known.length)
    expect(new Set(parts.map(part => part.name)).size).toBe(parts.length)
    const used = new Set(parts.map(part => part.kind.id)), families = new Set(product.families.map(family => family.id))
    expect(product.kinds.filter(kind => !used.has(kind.id)).map(kind => kind.id)).toEqual([])
    expect(product.kinds.filter(kind => !families.has(kind.family)).map(kind => kind.id)).toEqual([])
  })

  it('has one view, picture, set of sources and text in both languages per stop', () => {
    for (const list of [views, story.sources, story.copy.en.beats, story.copy.fr.beats]) expect(list).toHaveLength(ids.length)
    for (const language of ['en', 'fr'] as const) for (const beat of story.copy[language].beats) for (const text of Object.values(beat)) expect(text.trim()).not.toBe('')
    ids.forEach((id, index) => {
      expect(existsSync(`public${posterOf(story, index)}`), id).toBe(true)
      expect(beatFromHash(story, `#${id}`)).toBe(index)
    })
    for (const [fragment, index] of Object.entries(story.legacy ?? {})) expect(beatFromHash(story, `#${fragment}`)).toBe(index)
    expect(beatFromHash(story, '#unknown')).toBe(0)
  })

  it('has French for every name, material, note, control and motion', () => {
    const messages = [
      ...product.kinds.flatMap(kind => [kind.name, kind.material, kind.note]), ...product.families.map(family => family.name),
      ...views.flatMap(({ control }) => !control ? [] : control.type === 'choice' ? [control.label, ...control.options] : [control.label, control.low, control.high]),
      ...Object.values(story.motions).map(motion => motion.name), ...story.free.presets.map(preset => preset.name),
      ...story.free.cuts.map(cut => cut.name), ...story.free.sides.map(side => side.name), ...(story.free.lift ? [story.free.lift] : []),
      ...wordsOf(story.try),
    ].filter((message): message is string => Boolean(message))
    // A message without a translation comes back unchanged. These words are the same in both languages.
    const same = new Set(messages.filter(message => story.french[message] === message))
    expect([...new Set(messages)].filter(message => translate(story, 'fr', message) === message && !same.has(message))).toEqual([])
  })

  it('lists only components a view shows, and starts each control inside its range', () => {
    views.forEach((view, index) => {
      const drawn = new Set(valuesOf(index).flatMap(value => parts.filter(part => view.place(part, value)).map(part => part.kind.id)))
      expect(view.parts.length, ids[index]).toBeGreaterThan(0)
      expect(view.parts.filter(id => !drawn.has(id)), ids[index]).toEqual([])
      if (view.control) expect(valuesOf(index).at(-1)! >= view.control.initial && view.control.initial >= 0, ids[index]).toBe(true)
    })
  })

  it('places parts from the control value alone, so moving back gives the same picture', () => {
    views.forEach((view, index) => {
      const place = (value: number) => parts.map(part => view.place(part, value))
      const values = valuesOf(index), forward = values.map(value => JSON.stringify(place(value)))
      expect([...values].reverse().map(value => JSON.stringify(place(value))).reverse(), ids[index]).toEqual(forward)
      expect(values.flatMap(value => place(value).flatMap(pose => pose?.p ?? [])).every(Number.isFinite), ids[index]).toBe(true)
      for (const value of values) expect((view.streams?.(value) ?? []).reduce((sum, stream) => sum + stream.count, 0), ids[index]).toBeLessThanOrEqual(maxParticles)
    })
  })

  it('plays every action with known components, and comes back to where it began', () => {
    const { actions } = story.try, known = new Set(product.kinds.map(kind => kind.id)), session = new TrySession(story.try)
    const place = () => { const view = story.try.view(session, session.snapshot().scene); return { poses: parts.map(part => view.place(part, 0)), count: (view.streams?.(0) ?? []).reduce((sum, stream) => sum + stream.count, 0) } }
    const start = JSON.stringify(place())
    for (const action of actions) {
      expect(action.parts.filter(id => !known.has(id)), action.id).toEqual([])
      for (const other of action.with ?? []) expect(actions.find(item => item.id === other)?.type, action.id).toBe('toggle')
      session.reset()
      for (const needed of [...(action.with ?? []), action.id]) if (!session.on[needed]) session.press(needed)
      for (let i = 0; i < 40; i++) {
        session.step(action.seconds / 30)
        const { poses, count } = place()
        expect(poses.flatMap(pose => pose?.p ?? []).every(Number.isFinite), action.id).toBe(true)
        expect(count, action.id).toBeLessThanOrEqual(maxParticles)
      }
    }
    session.reset()
    expect(JSON.stringify(place())).toBe(start)
  })

  it('is whole at zero in the free view, and has moved most assemblies at one', () => {
    const moved = new Set<string>()
    for (const part of parts) {
      story.free.place(part, 0, 0).p.forEach((value, axis) => expect(value).toBeCloseTo(part.at[axis], 6))
      if (story.free.place(part, 1, 0).p.some((value, axis) => Math.abs(value - part.at[axis]) > .01)) moved.add(part.family)
    }
    expect(moved.size).toBeGreaterThanOrEqual(product.families.length - 1)
  })
})

describe('printing', () => {
  it('ends a layer where it began, and never shrinks the object', () => {
    expect([0, .6, 1].map(value => cycleAt(value).lift)).toEqual([0, 1, 0])
    const heights = Array.from({ length: layers + 1 }, (_, index) => grownAt(index / layers))
    heights.forEach((height, index) => { if (index) expect(height).toBeGreaterThanOrEqual(heights[index - 1]) })
  })
})
