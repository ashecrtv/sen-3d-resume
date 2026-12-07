// Embeddable build of the 3D hero (dist/embed/asher-hero.js). On any site:
//   <div id="asher-hero"></div>
//   <script type="module" src="https://ashecrtv.github.io/sen-3d-resume/embed/asher-hero.js"></script>
import { createRoot } from 'react-dom/client'
import Hero3D from './Hero3D'
import heroCss from './hero.css?inline'

const FONTS =
  'https://fonts.googleapis.com/css2?family=Mansalva&family=Cormorant+Upright:wght@500&family=Archivo:ital,wght@0,400;0,700;0,800;1,400&family=IBM+Plex+Mono:wght@400;500&display=swap'

const host = document.getElementById('asher-hero')
if (!host) {
  console.warn('[asher-hero] add <div id="asher-hero"></div> where the hero should go')
} else if (!host.dataset.mounted) {
  host.dataset.mounted = '1'
  // fonts are declared on the page (font-face works across the shadow boundary)
  const fonts = document.createElement('link')
  fonts.rel = 'stylesheet'
  fonts.href = FONTS
  document.head.appendChild(fonts)
  // shadow DOM: the host site's CSS (section, h1, p, ul rules...) can't reach the hero, and ours can't leak out
  const shadow = host.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  style.textContent = heroCss
  shadow.appendChild(style)
  const mount = document.createElement('div')
  shadow.appendChild(mount)
  // full-bleed width even inside a narrow content column; subtract the page scrollbar so nothing scrolls sideways
  const setScrollbar = () =>
    host.style.setProperty('--asher-sbw', `${window.innerWidth - document.documentElement.clientWidth}px`)
  setScrollbar()
  window.addEventListener('resize', setScrollbar)
  new ResizeObserver(setScrollbar).observe(document.body) // the scrollbar appears once the page grows
  createRoot(mount).render(<Hero3D fullBleed />)
}
