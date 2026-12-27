import type { SourceId } from './sources'

export const comparisonSources: SourceId[] = ['anodeStudy', 'iai', 'lowVoltagePfc']
export const comparisonPhases = [
  { id: 'baseline', label: 'Normal reference', title: 'When a pot runs short of alumina.', body: 'Bubbles are normal: they form and slip away all the time. Watch what happens to the same carbon surface if the alumina around it runs low.', detail: 'Both anodes are the same and sit in one enlarged section. The left one keeps the normal reference; the right one changes as you move the slider. This is neither a molecular simulation nor a measured operating trace.' },
  { id: 'onset', label: 'Alumina runs low', title: 'Less alumina. Gas that clings.', body: 'Without enough dissolved alumina near the anode, the normal reaction cannot keep up. Gas starts to cling to the carbon instead of slipping away.', detail: 'The thinning specks represent reduced availability of dissolved alumina, not identified ions or a concentration scale. The sequence explains an association, not a predictive model of onset.' },
  { id: 'effect', label: 'Anode effect', title: 'A gas film. A voltage spike.', body: 'A resistive film blankets the anode. Cell voltage jumps, and fluorine from the bath reacts with the carbon to form CF₄ and C₂F₆: potent, long-lived greenhouse gases.', detail: 'PFCs include CF₄ and C₂F₆. They are not the CO₂ produced by the normal carbon-anode reaction. Low-voltage PFC emissions can also occur without a conventional full-cell voltage spike; a normal voltage indication does not certify zero PFC emissions.' },
  { id: 'return', label: 'Return to normal', title: 'An upset, not a stage.', body: 'Ending an anode effect means restoring alumina and breaking up the gas film. Modern cells usually do it automatically, with a rapid feed and by lowering the anodes. The story returns to normal before following the metal.', detail: 'The reverse transition is an editorial return to the baseline. It does not show spontaneous recovery, a corrective operating procedure, a recovery time or a measured voltage trajectory.' },
] as const

export const comparisonCopy = {
  reference: 'Normal reference',
  effect: 'Anode effect',
  voltageTitle: 'Cell voltage',
  voltageBaseline: 'Normal',
  voltageRaised: 'Elevated',
  voltageNote: 'Qualitative indication · no volts or time scale',
  currentTitle: 'Current ≠ voltage',
  currentNote: 'A voltage rise is not a current increase. No current increase is encoded here.',
  returnNote: 'Returning to the reference after intervention; the operating procedure is not depicted.',
  scope: 'Conventional full-cell anode effect. Local PFC emissions need not produce this voltage spike.',
  readingTitle: 'Compare the same interface',
  rows: [
    { name: 'Dissolved alumina', normal: 'Available to the reaction', effect: 'Insufficient near the affected anode' },
    { name: 'Anode surface', normal: 'Gas bubbles form and release', effect: 'Resistive gas coverage impedes contact with the bath' },
    { name: 'Cell voltage', normal: 'Normal operating reference', effect: 'Rises in a conventional full-cell anode effect' },
    { name: 'Gas chemistry', normal: 'Mainly CO₂ from the carbon-anode reaction', effect: 'PFC gases, including CF₄ and C₂F₆, can form' },
  ],
}
