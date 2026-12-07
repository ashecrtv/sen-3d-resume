import { useEffect, useRef, useState } from 'react'
import { useProgress } from '@react-three/drei'

// Full-screen loading cover: reads three's LoadingManager progress (useProgress) and fades out
// once the model and textures have loaded. A spinning ring fills with real progress; no text.
// Fade/unmount use a CSS transition + setTimeout (no rAF, so it works in background tabs too).
export default function LoadingScreen() {
  const { progress } = useProgress()
  // reached: progress has hit 100% once (one-way, so batched loading can't flicker it)
  const [reached, setReached] = useState(false)
  const [hiding, setHiding] = useState(false) // fading out
  const [removed, setRemoved] = useState(false) // unmounted
  // keep the highest progress so the ring never shrinks back
  const peak = useRef(0)
  peak.current = Math.max(peak.current, Math.min(Math.max(progress, 0), 100))

  // done = files downloaded AND the model has drawn (Scene fires hero3d-ready); 20 s fallback so it never sticks
  const [drawn, setDrawn] = useState(false)
  useEffect(() => {
    const on = () => setDrawn(true)
    window.addEventListener('hero3d-ready', on)
    const t = setTimeout(on, 20000)
    return () => {
      window.removeEventListener('hero3d-ready', on)
      clearTimeout(t)
    }
  }, [])
  useEffect(() => {
    if (progress >= 100 && drawn) setReached(true)
  }, [progress, drawn])

  // after 100%: short hold, fade out, unmount (once)
  useEffect(() => {
    if (!reached) return
    const t1 = setTimeout(() => setHiding(true), 400)
    const t2 = setTimeout(() => setRemoved(true), 1100)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [reached])

  if (removed) return null

  const R = 34
  const C = 2 * Math.PI * R
  const offset = C * (1 - peak.current / 100)

  return (
    <div className={`loading-screen${hiding ? ' is-hidden' : ''}`} aria-hidden="true">
      <div className="loading-ring">
        <svg viewBox="0 0 80 80">
          <circle className="lr-track" cx="40" cy="40" r={R} />
          <circle
            className="lr-arc"
            cx="40"
            cy="40"
            r={R}
            style={{ strokeDasharray: C, strokeDashoffset: offset }}
          />
        </svg>
      </div>
    </div>
  )
}
