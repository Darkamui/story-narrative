import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { maxParticles } from '../ui/model/particles'
import { beatFromHash, posterOf, translate, type ModelStoryConfig } from '../ui/model/story'
import { TrySession } from '../ui/model/try'
import { readParts, type LayoutFile } from '../ui/model/types'
import { story as card } from './graphics-card/content'
import { story as watch } from './mechanical-watch/content'
import { balanceAt, crownPerSet, escapementAt, moving, ratchetPerCrown, ratchetPerRotor, swingsPerSecond, type Motion } from './mechanical-watch/model'
import { cycleAt, grownAt, layers } from './resin-printer/model'
import { story as printer } from './resin-printer/content'

const settings = [0, .1, .25, .45, .5, .75, .9, 1]
const partsOf = ({ product }: ModelStoryConfig) => readParts(JSON.parse(readFileSync(`public${product.base}layout.json`, 'utf8')) as LayoutFile, product.kinds)

/** Every text of the page where visitors try things. */
const wordsOf = (config: ModelStoryConfig['try']) => {
  const session = new TrySession(config)
  return [config.intro, config.note, ...config.actions.flatMap(action => [action.name, action.back, action.text, action.end]), ...config.dials.map(dial => dial.name), ...config.readouts(session).map(readout => readout.name)]
}

describe.each([card, printer, watch].map(story => [story.slug, story] as const))('%s', (_, story) => {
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

describe('the watch', () => {
  const parts = partsOf(watch), turnOf = (type: string, motion: Motion) => moving(parts.find(part => part.type === type)!, motion).turn! / (2 * Math.PI)
  const turned = (type: string, motion: Motion) => turnOf(type, motion) - turnOf(type, {})
  const hour: Motion = { swings: 3600 * swingsPerSecond }

  it('keeps time: the hands turn clockwise at their own speeds, six beats a second', () => {
    expect(2 * swingsPerSecond).toBe(6)
    expect(turned('minute_hand', hour)).toBeCloseTo(-1, 6)
    expect(turned('hour_hand', hour)).toBeCloseTo(-1 / 12, 6)
    expect(turned('seconds_hand', hour)).toBeCloseTo(-60, 6)
    expect(turned('barrel', hour)).toBeCloseTo(1 / 7, 6)
  })
  it('runs by itself in the balance view, ten times faster at real speed', () => {
    const index = watch.ids.indexOf('balance'), view = watch.views[index], wheel = parts.find(part => part.type === 'balance_wheel')!
    const turn = (value: number, time: number) => view.place(wheel, value, time)!.turn!
    expect(view.runs).toBe(true)
    expect(turn(1, .05)).not.toBeCloseTo(turn(1, 0), 2)
    expect(turn(0, .5)).toBeCloseTo(turn(1, .05), 9)
  })
  it('lets the escape wheel on by one tooth of fifteen in each swing, with only a small recoil', () => {
    expect(escapementAt(1).escape - escapementAt(0).escape).toBeCloseTo(-24, 6)
    expect(balanceAt(0)).toBeCloseTo(balanceAt(1), 6)
    for (let i = 0; i < 400; i++) expect(escapementAt((i + 1) / 400).escape).toBeLessThanOrEqual(escapementAt(i / 400).escape + .3)
  })
  it('turns wheels that mesh in opposite directions, by the numbers of their teeth', () => {
    const wound: Motion = { wound: ratchetPerRotor, rotor: 1 }
    for (const [a, teethA, b, teethB, motion] of [
      ['setting_wheel', 24, 'minute_wheel', 36, { set: 1 }], ['ratchet_wheel', 96, 'crown_wheel', 50, wound], ['ratchet_wheel', 96, 'reduction_pinion', 24, wound],
    ] as const) expect(turned(a, motion) * teethA, `${a} and ${b}`).toBeCloseTo(-turned(b, motion) * teethB, 6)
    expect(turned('reversing_pinion', wound)).toBeCloseTo(turned('reversing_wheel', wound), 4)
  })
  it('winds the same way by the rotor and by the crown, whose pinion turns with it', () => {
    const byHand: Motion = { crown: -1, wound: -ratchetPerCrown }
    expect(Math.sign(turned('ratchet_wheel', byHand))).toBe(Math.sign(turned('ratchet_wheel', { wound: ratchetPerRotor })))
    expect(turned('winding_pinion', byHand)).toBeCloseTo(turned('crown', byHand), 6)
    expect(Math.abs(turned('winding_pinion', byHand)) * 24).toBeCloseTo(Math.abs(turned('crown_wheel', byHand)) * 50, 6)
    expect(Math.abs(turned('sliding_pinion', { crown: crownPerSet, set: 1 })) * 14).toBeCloseTo(Math.abs(turned('setting_wheel', { set: 1 })) * 24, 6)
  })
})
