import { frStory } from './frStory'
import { frParts } from './frParts'
import { frUi } from './frUi'
import { frTour } from './frTour'
import { frCell } from './frCell'
import { frNarrative } from './frNarrative'

/** French for everything this story says itself. The model kit supplies the rest. */
export const french: Record<string, string> = { ...frStory, ...frParts, ...frUi, ...frTour, ...frNarrative, ...frCell }
