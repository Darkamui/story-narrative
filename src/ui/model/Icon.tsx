const paths = {
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', reset: 'M4 5v5h5M4.6 10a8 8 0 1 1-.4 4.5', close: 'M6 6l12 12M18 6L6 18', back: 'M19 12H5M11 6l-6 6 6 6',
  blueprint: 'M4 4h16v16H4zM4 9h16M9 9v11M13 13h4', free: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5',
  try: 'M9 11V5a1.8 1.8 0 0 1 3.6 0v5l5 1.2a2 2 0 0 1 1.5 2.3L18 20h-7.5l-5-5.5a1.7 1.7 0 0 1 2.4-2.4L9 13z',
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', shrink: 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z', hidden: 'M4 4l16 16M9 6.1A9 9 0 0 1 12 5.5c6 0 9.500 6.5 9.500 6.500a16 16 0 0 1-3 3.600M6.300 7.700A16 16 0 0 0 2.500 12S6 18.500 12 18.500a9 9 0 0 0 3.600-.7',
} as const
export type IconName = keyof typeof paths
export const Icon = ({ name }: { name: IconName }) => <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>
