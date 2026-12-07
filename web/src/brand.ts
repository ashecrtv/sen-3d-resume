// Brand colours for the hero. Pick one by changing ACTIVE (fonts are set in index.html + styles.css).
//
// A, "Stadium night": deep navy sky fading to floodlight haze, signal-orange accent.
//    Fonts: Archivo (headline, tight and athletic) + IBM Plex Mono (labels, like a caption sheet).
// B, "Film print": warm paper fading to darkroom olive, ink black text, safelight red accent.
//    Fonts: Instrument Serif (headline) + Space Mono (labels).
// R, "Reference": Sen's original look 1:1 (green-to-cream gradient, warm key, cool fill).
const OPTIONS = {
  reference: {
    bgTop: '#6f906f',
    bgBottom: '#dbd3b5',
    page: '#0a0e16',
    ink: '#f4f1ea',
    accent: '#6f906f',
    keyLight: '#ffd9c6',
    fillLight: '#9fc6ff',
  },
  stadium: {
    bgTop: '#14213a',
    bgBottom: '#a9b6c6',
    page: '#0b1220',
    ink: '#f2efe8',
    accent: '#ff6a1a',
    keyLight: '#fff1e0',
    fillLight: '#9fb8e0',
  },
  film: {
    bgTop: '#4f5d45',
    bgBottom: '#e7dfcc',
    page: '#16150f',
    ink: '#f3ecdc',
    accent: '#d6402b',
    keyLight: '#ffd9c6',
    fillLight: '#c8d0b0',
  },
} as const

const ACTIVE: keyof typeof OPTIONS = 'reference'
export const BRAND = OPTIONS[ACTIVE]
