/** Touch screen or narrow viewport: turns off eye-follow and lowers effect quality. */
export const isMobileDevice = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(pointer: coarse)').matches === true || window.innerWidth <= 640)
