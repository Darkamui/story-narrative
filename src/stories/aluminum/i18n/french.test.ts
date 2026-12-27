import { TrySession } from '../../../ui/model/try'
import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import ts from 'typescript'
import { chapters } from '../data/content'
import { processBeats, currentSteps } from '../data/operating'
import { comparisonPhases, comparisonCopy } from '../data/anodeEffect'
import { tappingBeats, castingBeats } from '../data/ending'
import { assemblies } from '../data/assemblies'
import { anatomyStages } from '../data/anatomy'
import { sources } from '../data/sources'
import { journeyStops } from '../data/journey'
import { looks, tourText, tourStops, beatText } from '../data/tour'
import { french as own } from './french'
import { french as kit } from '../../../ui/model/french'
import { translate } from '../../../ui/model/story'
import { story } from '../content'
import { equipment } from '../cell/equipment'
import { kinds } from '../cell/kinds'
import { views } from '../cell/views'
import { free } from '../display/free'
import { motions } from '../display/motion'

// The page takes the story's own French first, and the kit's for everything else.
const french: Record<string, string> = { ...kit, ...own }
const prose = new Set(['label', 'eyebrow', 'title', 'body', 'detail', 'cue', 'name', 'purpose', 'carrier', 'note', 'normal', 'effect'])
describe('French coverage', () => {
  it('covers all narrative, inspector, diagram and reference copy', () => {
    const messages: string[] = []
    function collect(value: unknown, all = false) {
      if (typeof value === 'string') { messages.push(value); return }
      if (Array.isArray(value)) { value.forEach(item => collect(item, all)); return }
      if (value && typeof value === 'object') Object.entries(value).forEach(([key, item]) => {
        if (all || prose.has(key)) collect(item, all)
      })
    }
    ;[chapters, processBeats, currentSteps, comparisonPhases, tappingBeats, castingBeats, assemblies, anatomyStages, Object.values(sources).map(s => ({ title: s.title }))].forEach(value => collect(value))
    collect(comparisonCopy, true)
    collect(journeyStops.map(stop => stop.action))
    collect([looks, tourText], true)
    collect(tourStops.map((_, index) => { const text = beatText(index); return [text.label, text.title, text.body, text.detail] }), true)
    for (const item of [...kinds, ...equipment]) messages.push(item.name, item.material, item.note)
    for (const { control } of views) if (control) messages.push(control.label, ...(control.type === 'choice' ? control.options : [control.low, control.high]))
    messages.push(...Object.values(motions).map(motion => motion.name), ...[...free.presets, ...free.cuts, ...free.sides].map(item => item.name), free.lift!, 'Plant hall')
    const { intro, note, actions, dials, readouts } = story.try
    messages.push(intro, note, ...actions.flatMap(action => [action.name, action.back, action.text, action.end]), ...[...dials, ...readouts(new TrySession(story.try))].map(item => item.name))
    const { beats, ...page } = story.copy.en
    collect([page, beats, story.words], true)
    expect([...new Set(messages)].filter(message => !french[message])).toEqual([])
  })
  it('covers literal translation calls and preserves interpolation fields', () => {
    const missing: string[] = []
    for (const folder of ['src/stories/aluminum/display', 'src/ui/model']) for (const name of readdirSync(folder).filter(n => n.endsWith('.tsx'))) {
      const path = `${folder}/${name}`
      const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
      function visit(node: ts.Node) {
        if (ts.isCallExpression(node) && node.expression.getText(source) === 't') {
          const argument = node.arguments[0]
          const choices = argument && ts.isConditionalExpression(argument) ? [argument.whenTrue, argument.whenFalse] : [argument]
          for (const message of choices) if (message && ts.isStringLiteral(message) && /[a-z]/i.test(message.text) && !['Al', 'CO₂'].includes(message.text) && !french[message.text]) missing.push(message.text)
        }
        ts.forEachChild(node, visit)
      }
      visit(source)
    }
    expect(missing).toEqual([])
    for (const [english, frenchText] of Object.entries(french)) expect(frenchText.match(/\{\w+\}/g)?.sort() ?? []).toEqual(english.match(/\{\w+\}/g)?.sort() ?? [])
    expect(translate(story, 'fr', 'Free view')).toBe('Vue libre')
    expect(translate(story, 'en', '{count} pieces', { count: 3 })).toBe('3 pieces')
    expect(translate(story, 'fr', 'In the model')).toBe('Dans la cuve')
  })
})
