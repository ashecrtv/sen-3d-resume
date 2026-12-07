// Files in public/ (model, HDR). In builds they're resolved next to the JS bundle, so the hero also
// works when embedded on another site (the bundle lives in assets/ or embed/, one level below them).
// import.meta.url goes through a variable so Vite doesn't treat this as a static asset glob.
const here = import.meta.url
export const assetUrl = (path: string) => (import.meta.env.DEV ? `/${path}` : new URL(`../${path}`, here).href)
