import { describe, expect, it } from 'vitest'
import { TrySession, type TryConfig } from './try'
import type { PageView } from './story'

const config: TryConfig = {
  intro: '', note: '',
  actions: [
    { id: 'lid', name: 'Open', back: 'Close', type: 'toggle', text: 'open', end: 'closed', seconds: 2, parts: [] },
    { id: 'run', name: 'Run', back: 'Again', type: 'once', text: 'running', end: 'done', seconds: 4, parts: [], with: ['lid'] },
    { id: 'show', name: 'Show', back: 'Again', type: 'once', text: 'showing', end: 'shown', seconds: 4, still: .5, parts: [] },
    { id: 'never', name: 'No', back: 'No', type: 'toggle', text: '', end: '', seconds: 1, parts: [] },
  ],
  dials: [{ id: 'heat', name: 'Heat', min: 1, max: 5, step: 1, initial: 2, unit: '', digits: 0 }],
  readouts: () => [], blocked: id => id === 'never' ? 'not now' : null,
  scene: ({ on }) => on.run ? 'run:on' : 'rest:off', view: () => ({} as PageView),
}

describe('TrySession', () => {
  it('moves a toggle forward and back at its own speed', () => {
    const session = new TrySession(config)
    session.press('lid')
    expect(session.snapshot()).toMatchObject({ message: 'open', moving: true })
    expect(session.step(1)).toBe(true); expect(session.at.lid).toBe(.5)
    session.press('lid'); expect(session.snapshot().message).toBe('closed')
    expect(session.step(9)).toBe(false); expect(session.at.lid).toBe(0)
  })
  it('turns on what an action needs, and reports its end', () => {
    const session = new TrySession(config)
    session.press('run')
    expect(session.snapshot()).toMatchObject({ running: 'run', scene: 'run:on', on: { lid: true } })
    session.step(4)
    expect(session.snapshot()).toMatchObject({ running: null, message: 'done', moving: false })
  })
  it('stops a running action when it is pressed again or something else starts', () => {
    const session = new TrySession(config)
    session.press('run'); session.step(1); session.press('run')
    expect([session.running, session.at.run, session.on.run]).toEqual([null, 0, false])
    session.press('run'); session.step(1); session.press('show')
    expect([session.running, session.at.run]).toEqual(['show', 0])
  })
  it('explains a blocked action and changes nothing else', () => {
    const session = new TrySession(config)
    session.press('run'); session.press('never')
    expect(session.snapshot()).toMatchObject({ message: 'not now', running: 'run', on: { never: false } })
  })
  it('jumps to a still picture or to the end', () => {
    const session = new TrySession(config)
    session.press('show'); session.jump()
    expect([session.at.show, session.running, session.snapshot().message]).toEqual([.5, null, 'showing'])
    session.press('run'); session.jump()
    expect([session.at.run, session.at.lid, session.snapshot().message]).toEqual([1, 1, 'done'])
  })
  it('keeps dials in range and resets everything', () => {
    const session = new TrySession(config)
    session.setLevel('heat', 99); expect(session.levels.heat).toBe(5)
    session.press('lid'); session.step(1); session.reset()
    expect(session.snapshot()).toMatchObject({ on: { lid: false }, levels: { heat: 2 }, message: null, moving: false })
  })
})
