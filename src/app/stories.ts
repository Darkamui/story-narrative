import type { ComponentType } from 'react'
import type { Locale } from '../i18n/locale'

type StoryCopy = { title: string; subject: string; description: string; imageAlt: string }
export type StoryDefinition = {
  slug: string
  copy: Record<Locale, StoryCopy>
  legacyFragments: readonly string[]
  load: () => Promise<{ default: ComponentType }>
}

// Keep imports dynamic: the library must not load a story's renderer or data.
export const stories: readonly StoryDefinition[] = [{
  slug: 'aluminum',
  copy: {
    en: {
      title: 'Inside the Cell', subject: 'Aluminum',
      description: 'Follow a grain of alumina into an electrolysis cell. Separate its layers, trace the process, and watch a material take shape.',
      imageAlt: 'Exploded view of the aluminum electrolysis cell, showing its separated assemblies.',
    },
    fr: {
      title: 'Au cœur de la cuve', subject: 'Aluminium',
      description: 'Suivez un grain d’alumine dans une cuve d’électrolyse. Séparez ses couches, explorez le procédé et découvrez comment le métal prend forme.',
      imageAlt: 'Vue éclatée de la cuve d’électrolyse de l’aluminium et de ses différents ensembles.',
    },
  },
  legacyFragments: ['grain', 'reveal', 'assemblies', 'anatomy', 'section', 'current', 'electrolysis', 'normal', 'anode-effect', 'metal', 'tapping', 'casting'],
  load: () => import('../stories/aluminum/AluminumStory'),
}, {
  slug: 'graphics-card',
  copy: {
    en: {
      title: 'One Frame', subject: 'Graphics card',
      description: 'Open a graphics card. Find the chip that calculates the image, explore its supporting parts, and follow the heat through the cooler.',
      imageAlt: 'A model of the GeForce RTX 5090 Founders Edition graphics card and its two fans.',
    },
    fr: {
      title: 'Une image', subject: 'Carte graphique',
      description: 'Ouvrez une carte graphique. Trouvez la puce qui calcule l’image, explorez les pièces qui l’entourent et suivez la chaleur dans le refroidisseur.',
      imageAlt: 'Un modèle de la carte graphique GeForce RTX 5090 Founders Edition et de ses deux ventilateurs.',
    },
  },
  legacyFragments: [],
  load: () => import('../stories/graphics-card/GraphicsCardStory'),
}, {
  slug: 'resin-printer',
  copy: {
    en: {
      title: 'Exposure', subject: 'Resin printing',
      description: 'Follow light into a pool of resin. Open the machine, discover the image that shapes each layer, and watch an object emerge.',
      imageAlt: 'The original MSLA / 10 resin printer with its translucent amber cover.',
    },
    fr: {
      title: 'Exposition', subject: 'Impression résine',
      description: 'Suivez la lumière dans un bain de résine. Ouvrez la machine, découvrez l’image qui façonne chaque couche et regardez un objet apparaître.',
      imageAlt: 'L’imprimante résine originale MSLA / 10 et son capot ambré translucide.',
    },
  },
  legacyFragments: [],
  load: () => import('../stories/resin-printer/ResinPrinterStory'),
}, {
  slug: 'mechanical-watch',
  copy: {
    en: {
      title: 'Six Beats a Second', subject: 'Mechanical watch',
      description: 'Open an automatic watch. Follow the energy from the moving wrist to a coiled spring, then through the wheels to the balance and the hands.',
      imageAlt: 'An original model of an automatic watch, with a face cut open to show its wheels, spring and balance.',
    },
    fr: {
      title: 'Six battements par seconde', subject: 'Montre mécanique',
      description: 'Ouvrez une montre automatique. Suivez l’énergie du poignet en mouvement jusqu’à un ressort enroulé, puis par les roues jusqu’au balancier et aux aiguilles.',
      imageAlt: 'Un modèle original de montre automatique, à la face ajourée, qui laisse voir ses roues, son ressort et son balancier.',
    },
  },
  legacyFragments: [],
  load: () => import('../stories/mechanical-watch/MechanicalWatchStory'),
}]
export const homeHref = import.meta.env.BASE_URL
export const storyHref = (story: Pick<StoryDefinition, 'slug'>) => `${homeHref}stories/${story.slug}`
export function resolveRoute(pathname: string, base = homeHref) {
  const root = base.replace(/\/$/, '')
  const path = pathname.replace(/\/+$/, '') || '/'
  if (path === (root || '/')) return { kind: 'home' } as const
  const story = stories.find(item => path === `${root}/stories/${item.slug}`)
  return story ? { kind: 'story', story } as const : { kind: 'missing' } as const
}
