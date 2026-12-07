import { Suspense, useMemo, useRef, useEffect, type MutableRefObject } from 'react'
import { useThree, useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { EffectComposer, Bloom, DepthOfField, SMAA } from '@react-three/postprocessing'
import * as THREE from 'three'
import Env from './Env'
import { BRAND } from '../brand'
import { isMobileDevice } from '../device'
import { assetUrl } from '../assetUrl'

const MODEL_URL = assetUrl('models/me.glb')
useGLTF.preload(MODEL_URL)

// LOOK: 'reference' = Sen's lighting 1:1 (lit PBR materials, shadows, his light values);
// 'unlit' = the model's painted texture only (no scene lighting).
const LOOK = 'reference' as 'reference' | 'unlit'
const UNLIT = LOOK === 'unlit'
// Shirt colour: SHIRT = null keeps the original black tee; a hex colour (e.g. '#f6f5f0') repaints it.
// The shirt is found as the dark, grey pixels below the collar line (COLLAR_Y, model space, y up),
// and its painted folds are kept so it still reads as fabric.
const SHIRT: string | null = null
const COLLAR_Y = -0.42
const shirtUniforms = {
  uShirt: { value: new THREE.Color(SHIRT ?? '#000000') },
  uShirtOn: { value: SHIRT ? 1 : 0 },
  uCollarY: { value: COLLAR_Y },
}
const SHIRT_GLSL = `
uniform vec3 uShirt;
uniform float uShirtOn;
uniform float uCollarY;
varying float vObjY;
vec3 recolorShirt(vec3 c) {
  if (uShirtOn < 0.5) return c;
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  float sat = max(max(c.r, c.g), c.b) - min(min(c.r, c.g), c.b);
  float m = (1.0 - smoothstep(uCollarY - 0.02, uCollarY + 0.02, vObjY))
          * (1.0 - smoothstep(0.24, 0.36, lum))
          * (1.0 - smoothstep(0.06, 0.12, sat));
  vec3 fabric = uShirt * clamp(0.55 + lum * 6.0, 0.45, 1.25);
  return mix(c, fabric, m);
}`
const FPS = 24 // CameraAction is authored at 24 fps; its frame count is read from the clip at runtime
const FRAMES_PER_STOP = 50 // build_glb.py convention: sticker stop k sits at frame 50·k


// Gradient sphere around the camera (colours come from src/brand.ts)
function GradientBackground() {
  const steep = 1.4 // the glb camera's narrow fov sees a thin band: stretch the gradient across it
  const uniforms = useMemo(
    () => ({
      uTop: { value: new THREE.Color(BRAND.bgTop) },
      uBottom: { value: new THREE.Color(BRAND.bgBottom) },
      uSteep: { value: steep },
    }),
    []
  )
  return (
    <mesh scale={100}>
      <sphereGeometry args={[1, 32, 32]} />
      <shaderMaterial
        side={THREE.BackSide}
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={/* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `}
        fragmentShader={/* glsl */ `
          uniform vec3 uTop;
          uniform vec3 uBottom;
          uniform float uSteep;
          varying vec3 vDir;
          void main() {
            float t = clamp(vDir.y * uSteep * 0.5 + 0.5, 0.0, 1.0);
            gl_FragColor = vec4(mix(uBottom, uTop, t), 1.0);
          }
        `}
      />
    </mesh>
  )
}

// Sen's light rig: HDR environment + hemisphere + warm key (with shadows) + cool fill
function Lights() {
  // Sen's values, unchanged
  const c = {
    envIntensity: 0.85,
    hemiIntensity: 1.15,
    hemiSky: '#ffffff',
    hemiGround: '#404040',
    keyIntensity: 2.35,
    keyColor: BRAND.keyLight,
    keyPos: [5, 8, 5] as [number, number, number],
    fillIntensity: 2.25,
    fillColor: BRAND.fillLight,
    fillPos: [-5, 4, -4] as [number, number, number],
  }
  return (
    <>
      <Env intensity={c.envIntensity} rotationX={0} rotationY={0} rotationZ={0} asBackground={false} bgIntensity={0.4} bgBlur={0} />
      <hemisphereLight args={[c.hemiSky, c.hemiGround, c.hemiIntensity]} />
      <directionalLight position={c.keyPos} intensity={c.keyIntensity} color={c.keyColor} castShadow shadow-mapSize={[2048, 2048]} />
      <directionalLight position={c.fillPos} intensity={c.fillIntensity} color={c.fillColor} />
    </>
  )
}

/** Smooth pause: the first and last `d` of a segment hold still, the middle eases across. */
function dwellEase(t: number, d: number) {
  d = THREE.MathUtils.clamp(d, 0, 0.49)
  if (d <= 0) return t
  if (t < d) return 0
  if (t > 1 - d) return 1
  return THREE.MathUtils.smoothstep((t - d) / (1 - 2 * d), 0, 1)
}

type Refs = {
  progressRef: MutableRefObject<number>
  focusRef: MutableRefObject<THREE.Vector3>
  frameRef: MutableRefObject<number>
  keysRef: MutableRefObject<number[]>
}

// me.glb: the model + its own CameraAction, scrubbed by hero scroll progress, with auto-focus and eye-follow
function Model({ progressRef, focusRef, frameRef, keysRef, pause }: Refs & { pause: number }) {
  const posX = 0
  const posY = 0.4
  const posZ = -0.7
  const scale = 2.25

  const cam = { damping: 0.1, parallax: 4, parallaxEase: 0.1, mobilePullback: 1.2 }
  // Sen's eye-follow values, unchanged (about.senbuzy.com); MAX_EYE caps the total turn so the back of an eyeball never shows
  const eye = { enabled: true, gain: 3, maxYaw: 15, maxPitch: 8, smooth: 0.44, crossEye: 45, crossRadius: 0.25 }
  const MAX_EYE = THREE.MathUtils.degToRad(50)

  const get = useThree((s) => s.get)
  const { scene, animations } = useGLTF(MODEL_URL)

  const { model, eyes, anchors, glbCam, center } = useMemo(() => {
    const clone = scene.clone(true)
    // sharp textures at steep angles (stickers on the side of the cheek are seen almost edge-on)
    const aniso = get().gl.capabilities.getMaxAnisotropy()
    const eyes: any[] = []
    const named: Record<string, any> = {}
    let glbCam: any = null
    clone.traverse((o: any) => {
      if (o.isMesh) {
        o.castShadow = !UNLIT
        // the face doesn't receive shadows: twist shadows on the skin read as dirty blotches
        o.receiveShadow = false
        // matte, like Sen's clay look: the texture already has soft shading painted in, so a shine map
        // on top gives glossy streaks
        const m = o.material
        if (!UNLIT && m?.isMeshStandardMaterial) {
          m.roughnessMap = null
          m.metalnessMap = null
          m.roughness = 0.92
          m.metalness = 0
          m.envMapIntensity = 0.7
          // soften the brightest painted areas (teeth, grill, eye whites) so they don't blow out under the lights
          m.onBeforeCompile = (sh: any) => {
            sh.uniforms.uShirt = shirtUniforms.uShirt
            sh.uniforms.uShirtOn = shirtUniforms.uShirtOn
            sh.uniforms.uCollarY = shirtUniforms.uCollarY
            sh.vertexShader = sh.vertexShader
              .replace('#include <common>', '#include <common>\nvarying float vObjY;')
              .replace('#include <begin_vertex>', '#include <begin_vertex>\n vObjY = position.y;')
            sh.fragmentShader = sh.fragmentShader
              .replace('#include <common>', `#include <common>\n${SHIRT_GLSL}`)
              .replace(
                '#include <map_fragment>',
                '#include <map_fragment>\n diffuseColor.rgb = min(diffuseColor.rgb, 0.52 + (diffuseColor.rgb - 0.52) * 0.3);\n diffuseColor.rgb = recolorShirt(diffuseColor.rgb);'
              )
          }
          m.needsUpdate = true
        }
        if (UNLIT) {
          const old = o.material
          o.material = new THREE.MeshBasicMaterial({
            map: old.map,
            color: old.map ? 0xffffff : old.color,
            transparent: old.transparent,
            alphaTest: old.alphaTest,
            side: old.side,
            toneMapped: false,
          })
        }
      }
      // stickers: printed artwork shown as-is (unaffected by the lights, just under the bloom threshold,
      // so logos stay crisp and the white borders don't glow), always drawn over the skin under them
      if (o.isMesh && /^sticker/i.test(o.name)) {
        const old = o.material
        o.material = new THREE.MeshBasicMaterial({
          map: old.map,
          color: new THREE.Color(0.8, 0.8, 0.8),
          transparent: true,
          alphaTest: 0.02,
          toneMapped: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4,
        })
        o.castShadow = false
        o.renderOrder = 1
      }
      if (o.isMesh && o.material?.map) {
        o.material.map.anisotropy = aniso
        o.material.map.needsUpdate = true
      }
      if (o.isCamera) glbCam = o
      if (/^focus-/.test(o.name)) named[o.name] = o
      if (/eye/i.test(o.name) && o.isMesh) eyes.push({ obj: o, base: o.quaternion.clone(), x: o.position.x })
    })
    if (eyes.length > 1) {
      const mid = (Math.min(...eyes.map((e) => e.x)) + Math.max(...eyes.map((e) => e.x))) / 2
      eyes.forEach((e) => (e.sx = e.x < mid ? -1 : 1))
    } else eyes.forEach((e) => (e.sx = 0))
    // Anchors in camera order: focus-0 (start), focus-1..N (sticker stops), focus-end (or model centre)
    const stops = Object.keys(named)
      .map((n) => /^focus-(\d+)$/.exec(n))
      .filter((m): m is RegExpExecArray => !!m && +m[1] > 0)
      .sort((a, b) => +a[1] - +b[1])
      .map((m) => named[m[0]])
    const start = named['focus-0'] || named['focus-start'] || null
    const end = named['focus-end'] || null
    const box = new THREE.Box3().setFromObject(clone)
    if (import.meta.env.DEV) (window as any).__shirt = shirtUniforms
    return { model: clone, eyes, anchors: { start, stops, end }, glbCam, center: box.getCenter(new THREE.Vector3()) }
  }, [scene, get])

  const totalFrames = useMemo(() => {
    const clip = (animations || []).find((c: any) => c.name === 'CameraAction')
    return clip ? Math.round(clip.duration * FPS) : 0
  }, [animations])

  // Keyframes the scroll passes through: 0, each sticker stop, then the last frame (pull-back + turn)
  const keys = useMemo(() => {
    const stopFrames = anchors.stops.map((_: any, i: number) => (i + 1) * FRAMES_PER_STOP).filter((f: number) => f < totalFrames)
    return [0, ...stopFrames, totalFrames]
  }, [anchors, totalFrames])
  keysRef.current = keys

  // Dev-only: say what the glb is missing
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const missing: string[] = []
    if (!glbCam) missing.push('a camera')
    if (!totalFrames) missing.push('an animation clip named "CameraAction"')
    if (!anchors.start) missing.push('an empty named "focus-0"')
    if (missing.length) console.warn(`[Hero3D] me.glb is missing: ${missing.join(', ')}`)
    const optional: string[] = []
    if (!anchors.end) optional.push('"focus-end" (focus stays on the model centre at the end)')
    if (!eyes.length) optional.push('a mesh named with "eye" (eye-follow is off)')
    if (optional.length) console.info(`[Hero3D] optional, not in me.glb: ${optional.join('; ')}`)
    console.info(`[Hero3D] CameraAction ${totalFrames} frames, ${anchors.stops.length} sticker stops`)
  }, [glbCam, totalFrames, anchors, eyes])

  const mixer = useMemo(() => new THREE.AnimationMixer(model), [model])
  const actions = useRef<{ action: THREE.AnimationAction; duration: number }[]>([])
  useEffect(() => {
    if (!animations?.length) return
    mixer.stopAllAction()
    actions.current = animations.map((clip) => {
      const a = mixer.clipAction(clip)
      a.play()
      a.paused = true
      return { action: a, duration: clip.duration }
    })
    return () => {
      mixer.stopAllAction()
      actions.current = []
    }
  }, [mixer, animations])

  const mouse = useRef({ x: 0, y: 0 })
  const smouse = useRef({ x: 0, y: 0 })
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      mouse.current.x = (e.clientX / window.innerWidth) * 2 - 1
      mouse.current.y = -((e.clientY / window.innerHeight) * 2 - 1)
    }
    window.addEventListener('mousemove', onMove)
    return () => window.removeEventListener('mousemove', onMove)
  }, [])
  const isMobile = useRef(isMobileDevice())

  const frameSmooth = useRef(-1)
  const drawn = useRef(0)
  const posA = useRef(new THREE.Vector3())
  const posB = useRef(new THREE.Vector3())
  const tmpVec = useRef(new THREE.Vector3())
  const tmpEuler = useRef(new THREE.Euler(0, 0, 0, 'YXZ'))
  const tmpQuat = useRef(new THREE.Quaternion())
  const desiredQuat = useRef(new THREE.Quaternion())
  const camPos = useRef(new THREE.Vector3())
  const camQuat = useRef(new THREE.Quaternion())
  const camScl = useRef(new THREE.Vector3())
  const paraEuler = useRef(new THREE.Euler(0, 0, 0, 'YXZ'))
  const paraQuat = useRef(new THREE.Quaternion())
  const lookMat = useRef(new THREE.Matrix4())
  const lookQuat = useRef(new THREE.Quaternion())

  const anchorPos = (i: number, out: THREE.Vector3) => {
    const list = [anchors.start, ...anchors.stops, anchors.end]
    const o = list[i]
    if (o) return o.getWorldPosition(out)
    return out.copy(center).applyMatrix4(model.matrixWorld)
  }

  useFrame((_, dt) => {
    // the loader waits for this: phones need seconds after download to decode and upload the model
    if (drawn.current < 3 && ++drawn.current === 3) window.dispatchEvent(new Event('hero3d-ready'))
    const segs = keys.length - 1
    // 1) scroll progress → segment + eased position inside it (pauses at every key)
    const p = THREE.MathUtils.clamp(progressRef.current, 0, 1)
    const sp = p * segs
    const i = Math.min(Math.floor(sp), segs - 1)
    const t = dwellEase(sp - i, pause)
    const target = keys[i] + (keys[i + 1] - keys[i]) * t
    if (frameSmooth.current < 0) frameSmooth.current = target
    frameSmooth.current += (target - frameSmooth.current) * (1 - Math.pow(cam.damping, dt))
    const frame = frameSmooth.current
    frameRef.current = frame
    if (actions.current.length) {
      for (const { action, duration } of actions.current) action.time = Math.min(frame / FPS, duration)
      mixer.update(0)
    }

    // 2) auto-focus: blend between the anchors of the segment the camera is in
    let k = keys.length - 2
    for (let j = 0; j < keys.length - 1; j++) if (frame <= keys[j + 1]) { k = j; break }
    const f = (frame - keys[k]) / Math.max(1e-6, keys[k + 1] - keys[k])
    anchorPos(k, posA.current)
    anchorPos(k + 1, posB.current)
    focusRef.current.lerpVectors(posA.current, posB.current, THREE.MathUtils.clamp(f, 0, 1))

    // 3) copy the glb camera onto the scene camera, orbiting slightly round the focus with the mouse
    const camera: any = get().camera
    if (glbCam && camera.isPerspectiveCamera) {
      glbCam.updateWorldMatrix(true, false)
      glbCam.matrixWorld.decompose(camPos.current, camQuat.current, camScl.current)
      const me = 1 - Math.pow(cam.parallaxEase, dt)
      smouse.current.x += (mouse.current.x - smouse.current.x) * me
      smouse.current.y += (mouse.current.y - smouse.current.y) * me
      const ax = THREE.MathUtils.degToRad(cam.parallax)
      paraEuler.current.set(-smouse.current.y * ax, -smouse.current.x * ax, 0)
      paraQuat.current.setFromEuler(paraEuler.current)
      tmpVec.current.copy(camPos.current).sub(focusRef.current).applyQuaternion(paraQuat.current)
      if (isMobile.current) tmpVec.current.multiplyScalar(cam.mobilePullback)
      camera.position.copy(tmpVec.current.add(focusRef.current))
      camera.quaternion.multiplyQuaternions(paraQuat.current, camQuat.current)
      // phones: the desktop framing puts the sticker in the left third, which is off-screen on a narrow
      // screen; from the first stop on, turn the camera to centre the focus just above the bottom caption
      if (isMobile.current && keys.length > 2) {
        // stays on through the turn too: the desktop turn framing pushes the head off a narrow screen
        const close = THREE.MathUtils.smoothstep(frame, 0, keys[1])
        if (close > 0) {
          const dist = camera.position.distanceTo(focusRef.current)
          tmpVec.current.set(0, 1, 0).applyQuaternion(camera.quaternion).multiplyScalar(-dist * 0.05).add(focusRef.current)
          lookMat.current.lookAt(camera.position, tmpVec.current, camera.up)
          lookQuat.current.setFromRotationMatrix(lookMat.current)
          camera.quaternion.slerp(lookQuat.current, close)
        }
      }
      if (camera.fov !== glbCam.fov) {
        camera.fov = glbCam.fov
        camera.updateProjectionMatrix()
      }
    }

    // 4) eyes follow the cursor (only if the glb has eye meshes; never on touch screens)
    if (!eye.enabled || eyes.length === 0 || isMobile.current) return
    let ex = 0
    let ey = 0
    for (const e of eyes) {
      e.obj.getWorldPosition(tmpVec.current).project(camera)
      ex += tmpVec.current.x
      ey += tmpVec.current.y
    }
    const mx = mouse.current.x - ex / eyes.length
    const my = mouse.current.y - ey / eyes.length
    const yawBase = mx * THREE.MathUtils.degToRad(eye.maxYaw) * eye.gain
    const pitch = THREE.MathUtils.clamp(-my * THREE.MathUtils.degToRad(eye.maxPitch) * eye.gain, -MAX_EYE, MAX_EYE)
    const conv = THREE.MathUtils.degToRad(eye.crossEye) * THREE.MathUtils.clamp(1 - Math.hypot(mx, my) / eye.crossRadius, 0, 1)
    for (const e of eyes) {
      tmpEuler.current.set(pitch, THREE.MathUtils.clamp(yawBase - e.sx * conv, -MAX_EYE, MAX_EYE), 0)
      tmpQuat.current.setFromEuler(tmpEuler.current)
      desiredQuat.current.copy(tmpQuat.current).multiply(e.base)
      e.obj.quaternion.slerp(desiredQuat.current, eye.smooth)
    }
  })

  return (
    <group position={[posX, posY, posZ]} scale={scale}>
      <primitive object={model} />
    </group>
  )
}

// Post-processing: DepthOfField → Bloom → SMAA. Close-ups get a shallow focus; the opening and the end stay wide.
function Post({ focusRef, frameRef, keysRef }: Omit<Refs, 'progressRef'>) {
  const mobile = useMemo(isMobileDevice, [])
  const post = { bloomIntensity: 0.6, bloomThreshold: 0.82, wideBokeh: 7.4, wideRange: 2.0, closeBokeh: 11.0, closeRange: 0.15 }
  const dofRef = useRef<any>(null)
  useFrame(() => {
    const e = dofRef.current
    if (!e) return
    if (e.target) e.target.copy(focusRef.current)
    const keys = keysRef.current
    const f = frameRef.current
    let w = 1 // 1 = wide look, 0 = close-up look
    if (keys.length > 2) {
      const firstStop = keys[1]
      const lastStop = keys[keys.length - 2]
      w = Math.max(1 - THREE.MathUtils.smoothstep(f, 0, firstStop), THREE.MathUtils.smoothstep(f, lastStop - FRAMES_PER_STOP, lastStop))
    }
    e.bokehScale = THREE.MathUtils.lerp(post.closeBokeh, post.wideBokeh, w)
    if (e.cocMaterial) e.cocMaterial.focusRange = THREE.MathUtils.lerp(post.closeRange, post.wideRange, w)
  })
  return (
    <EffectComposer multisampling={0} stencilBuffer={false} depthBuffer>
      <DepthOfField ref={dofRef} target={[0, 1.3, 0]} worldFocusRange={post.closeRange} bokehScale={post.closeBokeh} height={mobile ? 240 : 480} />
      <Bloom mipmapBlur levels={mobile ? 4 : 8} intensity={post.bloomIntensity} luminanceThreshold={post.bloomThreshold} luminanceSmoothing={0.3} />
      <SMAA />
    </EffectComposer>
  )
}

export default function Scene({ progressRef, pause }: { progressRef: MutableRefObject<number>; pause: number }) {
  const focusRef = useRef(new THREE.Vector3(0, 1.3, 0))
  const frameRef = useRef(0)
  const keysRef = useRef<number[]>([0, 1])
  return (
    <>
      <GradientBackground />
      <Suspense fallback={null}>
        <Lights />
        <Model progressRef={progressRef} focusRef={focusRef} frameRef={frameRef} keysRef={keysRef} pause={pause} />
      </Suspense>
      <Post focusRef={focusRef} frameRef={frameRef} keysRef={keysRef} />
    </>
  )
}
