import { Suspense, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from 'framer-motion'
import * as THREE from 'three'
import Scene from './scene/Scene'
import { HERO_STOPS, type HeroStop } from './data/heroStops'
import heroConfig from './heroConfig.json'
import { BRAND } from './brand'
import { isMobileDevice } from './device'

// Edit these to change the hero. HERO_SCROLL_VH = how much page scroll the whole 3D part takes
// (tools/editor writes it to heroConfig.json); PAUSE = how long the camera rests on each sticker (0–0.45).
const HERO_SCROLL_VH: number = heroConfig.heroVh
const PAUSE: number = heroConfig.pause
const HERO_COPY = {
  headline: 'About Asher',
  line: "I'm Asher, a photographer, live editor and digital asset manager who tells impactful stories on and off the field, with an emphasis on authenticity and vulnerability. I've covered MLB, NFL, WNBA, NWSL, NBA and NCAA, from gamedays to community initiatives and sponsorship events. I'm passionate about utilizing my perspective and creative ability to shine a light on marginalized athletes and programs.",
}
const LABELS = {
  name: 'Asher Greene',
  role: 'Sports Photographer',
  topRight: 'Portfolio — 2026',
  bottomLeft: 'Sports · Editorial · Commercial',
  right: 'Based in Atlanta, Georgia',
}

function StopCaption({ stop, index, progress }: { stop: HeroStop; index: number; progress: MotionValue<number> }) {
  // keyframes are: opening, stop 1..N, end, so stop k sits at progress k/(N+1) and rests for PAUSE of a segment each side
  const seg = 1 / (HERO_STOPS.length + 1)
  const c = (index + 1) * seg
  const hold = PAUSE * seg
  const opacity = useTransform(progress, [c - hold - seg * 0.12, c - hold * 0.6, c + hold * 0.6, c + hold + seg * 0.12], [0, 1, 1, 0])
  const y = useTransform(progress, [c - hold - seg * 0.12, c, c + hold + seg * 0.12], [24, 0, -24])
  return (
    <motion.article className="stop-caption" style={{ opacity, y }} aria-label={stop.org}>
      <p className="sc-dates">{stop.dates}</p>
      <h2 className="sc-org">
        {stop.org}, <span>{stop.place}</span>
      </h2>
      <p className="sc-role">{stop.role}</p>
      <ul>
        {stop.points.map((pt) => (
          <li key={pt.slice(0, 24)}>{pt}</li>
        ))}
      </ul>
    </motion.article>
  )
}

export default function Hero3D({ fullBleed = false }: { fullBleed?: boolean }) {
  const reduced = useReducedMotion()
  const sectionRef = useRef<HTMLElement>(null)
  const progressRef = useRef(reduced ? 1 : 0)
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end end'] })
  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    progressRef.current = reduced ? 1 : v
  })
  if (reduced) progressRef.current = 1

  // hero text fades and blurs out as the camera leaves the opening shot, long before the turn
  const textOpacity = useTransform(scrollYProgress, [0, 0.06], [1, 0])
  const textBlur = useTransform(scrollYProgress, [0, 0.06], ['blur(0px)', 'blur(12px)'])
  const cueOpacity = useTransform(scrollYProgress, [0, 0.015], [1, 0])
  // fade into the site's off-white: from the wide shot on, so it never fogs the close-ups
  const fadeOpacity = useTransform(scrollYProgress, [0.8, 0.95], [0, 1])

  return (
    <>
      <section
        ref={sectionRef}
        className={`hero3d${reduced ? ' is-static' : ''}${fullBleed ? ' full-bleed' : ''}`}
        style={{ height: reduced ? '100vh' : `${HERO_SCROLL_VH}vh` }}
        aria-label="Asher Greene, 3D introduction"
      >
        <div className="hero3d-sticky">
          <Canvas
            className="hero3d-canvas"
            shadows={{ type: THREE.PCFShadowMap }}
            dpr={isMobileDevice() ? [1, 1.5] : [1, 2]} // phones: less GPU memory, so iOS doesn't drop the WebGL context
            camera={{ position: [0, 5, 19], fov: 39, near: 0.1, far: 500 }}
            gl={{ antialias: false, stencil: false, depth: true, toneMapping: THREE.ACESFilmicToneMapping }}
            aria-hidden="true"
          >
            <color attach="background" args={[BRAND.page]} />
            <Suspense fallback={null}>
              <Scene progressRef={progressRef} pause={PAUSE} />
            </Suspense>
          </Canvas>

          <motion.div className="hero-fade" style={{ opacity: reduced ? 1 : fadeOpacity }} aria-hidden="true" />


          <motion.div className="hero-chrome" style={reduced ? undefined : { opacity: textOpacity }} aria-hidden="true">
            <div className="hero-frame" />
            <span className="hero-mark tl">+</span>
            <span className="hero-mark tr">+</span>
            <span className="hero-mark bl">+</span>
            <span className="hero-mark br">+</span>
            <div className="hero-meta hm-tl">
              <span className="hm-name">{LABELS.name}</span>
              <span>{LABELS.role}</span>
            </div>
            <div className="hero-meta hm-tr">{LABELS.topRight}</div>
            <div className="hero-meta hm-bl">{LABELS.bottomLeft}</div>
            <div className="hero-meta hm-right">{LABELS.right}</div>
          </motion.div>

          <motion.div className="hero-copy" style={reduced ? undefined : { opacity: textOpacity, filter: textBlur }}>
            <h1>{HERO_COPY.headline}</h1>
            <p>{HERO_COPY.line}</p>
            {!reduced && (
              <motion.div className="scroll-cue" style={{ opacity: cueOpacity }} aria-hidden="true">
                <span className="scroll-cue-label">Scroll</span>
                <span className="scroll-cue-track">
                  <span className="scroll-cue-dot" />
                </span>
              </motion.div>
            )}
          </motion.div>

          {!reduced && (
            <div className="stop-captions">
              {HERO_STOPS.map((s, i) => (
                <StopCaption key={s.org} stop={s} index={i} progress={scrollYProgress} />
              ))}
            </div>
          )}
        </div>
      </section>

      {reduced && (
        <section className="stops-static" aria-label="Experience">
          {HERO_STOPS.map((s) => (
            <article key={s.org} className="stop-caption is-static">
              <p className="sc-dates">{s.dates}</p>
              <h2 className="sc-org">
                {s.org}, <span>{s.place}</span>
              </h2>
              <p className="sc-role">{s.role}</p>
              <ul>
                {s.points.map((pt) => (
                  <li key={pt.slice(0, 24)}>{pt}</li>
                ))}
              </ul>
            </article>
          ))}
        </section>
      )}
    </>
  )
}
