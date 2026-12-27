import type { PageView } from './story'
import { clamp } from './types'

/** Something a visitor can do to the model. A toggle stays on until it is undone; a `once` action plays through and ends. */
export type TryAction = {
  id: string
  name: string
  type: 'toggle' | 'once'
  /** The button while a toggle is on, or once a `once` action has ended. */
  back: string
  /** What the page says when the action starts, and when it is undone or has ended. */
  text: string
  end: string
  seconds: number
  /** Components that start the action when selected on the model. */
  parts: readonly string[]
  /** Toggles that this action also turns on. */
  with?: readonly string[]
  /** Moment of a `once` action shown under reduced motion, instead of its end. */
  still?: number
}
export type TryDial = { id: string; name: string; min: number; max: number; step: number; initial: number; unit: string; digits: number }
export type Readout = { name: string; value: number; unit: string; digits: number; warn?: boolean }
export type TryState = {
  /** How far each action has come, from 0 to 1. */
  readonly at: Readonly<Record<string, number>>
  readonly on: Readonly<Record<string, boolean>>
  readonly levels: Readonly<Record<string, number>>
  /** The `once` action that is still playing. */
  readonly running: string | null
}
export type TryConfig<V extends PageView = PageView> = {
  intro: string
  actions: readonly TryAction[]
  dials: readonly TryDial[]
  /** Values that follow from the dials, always calculated, never measured. */
  readouts: (state: TryState) => readonly Readout[]
  /** How the values were calculated. */
  note: string
  /** Why an action cannot be done now, or null. */
  blocked?: (id: string, state: TryState) => string | null
  /** Name of the picture for a state, as `shot:variant`. The camera only moves when the shot changes. */
  scene: (state: TryState) => string
  /** The picture itself. Its functions read `live`, so progress needs no new view. */
  view: (live: TryState, scene: string) => V
}
/** What the page has to redraw for. Progress is left out: the model and the progress bars follow it by themselves. */
export type TrySnapshot = { on: Readonly<Record<string, boolean>>; levels: Readonly<Record<string, number>>; running: string | null; message: string | null; scene: string; moving: boolean }

/** The state of one story's experiments, kept while its page is open. */
export class TrySession implements TryState {
  at: Record<string, number> = {}
  on: Record<string, boolean> = {}
  levels: Record<string, number> = {}
  running: string | null = null
  private message: string | null = null
  private listeners = new Set<() => void>()
  private shown: TrySnapshot
  private config: TryConfig
  constructor(config: TryConfig) { this.config = config; this.clear(); this.shown = this.take() }

  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  snapshot = () => this.shown
  private take(): TrySnapshot { return { on: { ...this.on }, levels: { ...this.levels }, running: this.running, message: this.message, scene: this.config.scene(this), moving: this.moving } }
  private publish() { this.shown = this.take(); for (const listener of this.listeners) listener() }
  private clear() {
    for (const { id } of this.config.actions) { this.at[id] = 0; this.on[id] = false }
    for (const { id, initial } of this.config.dials) this.levels[id] = initial
    this.running = this.message = null
  }
  private get moving() { return this.config.actions.some(({ id, type }) => type === 'toggle' ? this.at[id] !== Number(this.on[id]) : this.running === id) }
  private leave(id: string) { this.at[id] = 0; this.on[id] = false; if (this.running === id) this.running = null }

  press(id: string) {
    const { actions, blocked } = this.config, action = actions.find(item => item.id === id)
    if (!action) return
    const stopping = this.running === id, reason = stopping ? null : blocked?.(id, this)
    if (reason) { this.message = reason; this.publish(); return }
    // A demonstration ends as soon as the visitor does something else.
    for (const other of actions) if (other.type === 'once') this.leave(other.id)
    if (action.type === 'toggle') { this.on[id] = !this.on[id]; this.message = this.on[id] ? action.text : action.end }
    else if (stopping) this.message = null
    else { this.on[id] = true; this.running = id; this.message = action.text }
    if (this.on[id]) for (const other of action.with ?? []) this.on[other] = true
    this.publish()
  }
  setLevel(id: string, value: number) {
    const dial = this.config.dials.find(item => item.id === id)
    if (!dial) return
    this.levels[id] = clamp(value, dial.min, dial.max)
    this.publish()
  }
  reset() { this.clear(); this.publish() }
  /** Moves everything on by some seconds. Returns whether anything is still under way. */
  step(seconds: number) {
    for (const action of this.config.actions) {
      const { id } = action, by = seconds / action.seconds
      if (action.type === 'toggle') this.at[id] = clamp(this.at[id] + (this.on[id] ? by : -by))
      else if (this.running === id) { this.at[id] = clamp(this.at[id] + by); if (this.at[id] === 1) { this.running = null; this.message = action.end } }
    }
    const { moving } = this
    if (!moving || this.shown.running !== this.running || this.shown.scene !== this.config.scene(this)) this.publish()
    return moving
  }
  /** Goes straight to where everything is heading, for visitors who want less motion. */
  jump() {
    for (const { id, type, still, end } of this.config.actions) {
      if (type === 'toggle') this.at[id] = Number(this.on[id])
      else if (this.running === id) { this.at[id] = still ?? 1; this.running = null; if (still === undefined) this.message = end }
    }
    this.publish()
  }
}
