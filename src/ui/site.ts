import { createContext } from 'react'

/** What a story page shows about the library around it, in the visitor's language. The app provides it. */
export type Site = { homeHref: string; home: string; assembled: string; separated: string; title: string; subject: string }
export const SiteContext = createContext<Site | null>(null)
