// Guide page: shows me.glb with the whole scroll camera path drawn around it, numbered stops,
// and an inset of what the visitor sees at the slider position (same frame mapping as Scene.tsx).
import './guide.css'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { HERO_STOPS } from '../data/heroStops'
import heroConfig from '../heroConfig.json'

const FPS = 24
const FRAMES_PER_STOP = 50
const PAUSE: number = heroConfig.pause
const $ = (id: string) => document.getElementById(id) as any

// same as Scene.tsx: the camera rests on each key for `d` of its slice
function dwellEase(t: number, d: number) {
  d = THREE.MathUtils.clamp(d, 0, 0.49)
  if (d <= 0) return t
  if (t < d) return 0
  if (t > 1 - d) return 1
  return THREE.MathUtils.smoothstep((t - d) / (1 - 2 * d), 0, 1)
}

const view = $('view')
const insetEl = document.querySelector('.inset') as HTMLElement
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.setScissorTest(true)
view.appendChild(renderer.domElement)

const scene = new THREE.Scene()
scene.add(new THREE.HemisphereLight('#ffffff', '#6b6458', 2.0))
const sun = new THREE.DirectionalLight('#ffe2d0', 1.8)
sun.position.set(3, 5, 8)
scene.add(sun)

const orbitCam = new THREE.PerspectiveCamera(35, 1, 0.05, 500)
const controls = new OrbitControls(orbitCam, renderer.domElement)
controls.enableDamping = true
const visitorCam = new THREE.PerspectiveCamera(20, 16 / 10, 0.05, 500)
// layer 1 = guide drawings (path, dots, camera marker): seen in the big view, not in the visitor inset
orbitCam.layers.enable(1)

const labels: { el: HTMLElement; pos: THREE.Vector3 }[] = []
function addLabel(text: string, n: string, pos: THREE.Vector3) {
  const el = document.createElement('div')
  el.className = 'label'
  el.innerHTML = `<b>${n}</b><span class="t"></span>`
  el.querySelector('.t')!.textContent = text
  el.setAttribute('aria-hidden', 'true')
  view.appendChild(el)
  labels.push({ el, pos })
}

let glbCam: any = null
let mixer: THREE.AnimationMixer | null = null
let clips: { action: THREE.AnimationAction; duration: number }[] = []
let keys: number[] = [0, 1]
let progress = 0
let fit = () => {}
const frustum = new THREE.Group()
scene.add(frustum)

const STOP_NAMES = ['Opening shot', ...HERO_STOPS.map((s) => s.org), 'Turn (end)']

function frameAt(p: number) {
  const segs = keys.length - 1
  const sp = THREE.MathUtils.clamp(p, 0, 1) * segs
  const i = Math.min(Math.floor(sp), segs - 1)
  return keys[i] + (keys[i + 1] - keys[i]) * dwellEase(sp - i, PAUSE)
}

function setFrame(frame: number) {
  if (!mixer) return
  for (const { action, duration } of clips) action.time = Math.min(frame / FPS, duration)
  mixer.update(0)
  scene.updateMatrixWorld(true)
}

function nearestStop(p: number) {
  return Math.round(p * (keys.length - 1))
}

function setProgress(p: number) {
  progress = p
  const f = frameAt(p)
  setFrame(f)
  glbCam.matrixWorld.decompose(visitorCam.position, visitorCam.quaternion, new THREE.Vector3())
  visitorCam.fov = glbCam.fov
  visitorCam.updateProjectionMatrix()
  frustum.position.copy(visitorCam.position)
  frustum.quaternion.copy(visitorCam.quaternion)
  const k = nearestStop(p)
  $('where').value = `${Math.round(p * 100)}% · ${STOP_NAMES[k] ?? ''}`
  $('scrub').value = String(Math.round(p * 1000))
  $('scrub').setAttribute('aria-valuetext', $('where').value)
  document.querySelectorAll('#stoplist button').forEach((b, i) => b.setAttribute('aria-current', String(i === k && Math.abs(p * (keys.length - 1) - k) < 0.2)))
}

function resize() {
  const w = view.clientWidth
  const h = view.clientHeight
  renderer.setSize(w, h)
  orbitCam.aspect = w / h
  orbitCam.updateProjectionMatrix()
}
addEventListener('resize', () => {
  resize()
  fit()
})
resize()

const tmp = new THREE.Vector3()
function render() {
  controls.update()
  const w = view.clientWidth
  const h = view.clientHeight
  renderer.setViewport(0, 0, w, h)
  renderer.setScissor(0, 0, w, h)
  frustum.visible = true
  renderer.render(scene, orbitCam)
  for (const l of labels) {
    tmp.copy(l.pos).project(orbitCam)
    const vis = tmp.z < 1
    l.el.style.display = vis ? '' : 'none'
    const half = l.el.offsetWidth / 2 + 6 // keep labels inside the box
    l.el.style.left = `${THREE.MathUtils.clamp(((tmp.x + 1) / 2) * w, half, w - half)}px`
    l.el.style.top = `${((1 - tmp.y) / 2) * h}px`
  }
  if (glbCam) {
    // inset = what the visitor sees, drawn into the framed box in the corner
    const r = insetEl.getBoundingClientRect()
    const v = view.getBoundingClientRect()
    const ix = r.left - v.left
    const iy = v.bottom - r.bottom
    visitorCam.aspect = r.width / r.height
    visitorCam.updateProjectionMatrix()
    renderer.setViewport(ix, iy, r.width, r.height)
    renderer.setScissor(ix, iy, r.width, r.height)
    renderer.setClearColor('#9fb39a', 1)
    renderer.clear()
    frustum.visible = false
    renderer.render(scene, visitorCam)
    renderer.setClearColor(0x000000, 0)
  }
}
renderer.setAnimationLoop(() => {
  if (playing) {
    const next = progress + 1 / (60 * 14) // ~14 s for the whole scroll
    setProgress(next >= 1 ? 1 : next)
    if (next >= 1) togglePlay(false)
  }
  render()
})

let playing = false
function togglePlay(on = !playing) {
  playing = on
  if (on && progress >= 1) setProgress(0)
  $('play').textContent = on ? 'Pause' : 'Play'
  $('play').setAttribute('aria-pressed', String(on))
}
$('play').addEventListener('click', () => togglePlay())
$('scrub').addEventListener('input', (e: any) => {
  togglePlay(false)
  setProgress(+e.target.value / 1000)
})

const draco = new DRACOLoader().setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.5/')
new GLTFLoader()
  .setDRACOLoader(draco)
  .loadAsync('./models/me.glb')
  .then((gltf: any) => {
    const model = gltf.scene
    scene.add(model)
    const focus: Record<string, THREE.Object3D> = {}
    model.traverse((o: any) => {
      if (o.isCamera) glbCam = o
      if (/^focus-/.test(o.name)) focus[o.name] = o
      if (o.isMesh && /^sticker/i.test(o.name)) o.material = new THREE.MeshBasicMaterial({ map: o.material.map, transparent: true, alphaTest: 0.02, polygonOffset: true, polygonOffsetFactor: -4, toneMapped: false })
    })
    mixer = new THREE.AnimationMixer(model)
    clips = gltf.animations.map((c: THREE.AnimationClip) => {
      const a = mixer!.clipAction(c)
      a.play()
      a.paused = true
      return { action: a, duration: c.duration }
    })
    const cam = gltf.animations.find((c: any) => c.name === 'CameraAction')
    const total = cam ? Math.round(cam.duration * FPS) : 0
    const stops = Object.keys(focus).filter((n) => /^focus-[1-9]\d*$/.test(n)).length
    keys = [0, ...Array.from({ length: stops }, (_, i) => (i + 1) * FRAMES_PER_STOP).filter((f) => f < total), total]

    // camera path: sample every frame
    const pts: THREE.Vector3[] = []
    for (let f = 0; f <= total; f++) {
      setFrame(f)
      pts.push(glbCam.getWorldPosition(new THREE.Vector3()))
    }
    const box = new THREE.Box3().setFromObject(model)
    const size = box.getSize(new THREE.Vector3()).length()
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length, size * 0.004, 6),
      new THREE.MeshBasicMaterial({ color: '#2f5d2f' })
    )
    tube.layers.set(1)
    scene.add(tube)

    // numbered dots where the camera rests (the end holds the opening framing, so they share one dot)
    const dotGeo = new THREE.SphereGeometry(1, 16, 12)
    const endShared = pts[0].distanceTo(pts[pts.length - 1]) < size * 0.05
    const list = document.getElementById('stoplist')!
    keys.forEach((f, i) => {
      const p = pts[Math.min(f, pts.length - 1)].clone()
      const dot = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: i === 0 || i === keys.length - 1 ? '#121212' : '#ffffff' }))
      dot.scale.setScalar(size * 0.012)
      dot.position.copy(p)
      dot.layers.set(1)
      scene.add(dot)
      const last = i === keys.length - 1
      if (!(endShared && last)) addLabel(endShared && i === 0 ? 'Opening + end' : STOP_NAMES[i] ?? `Stop ${i}`, endShared && i === 0 ? `0 / ${keys.length - 1}` : String(i), p)
      const li = document.createElement('li')
      const b = document.createElement('button')
      b.type = 'button'
      b.innerHTML = `<b>${i}</b>`
      b.append(STOP_NAMES[i] ?? `Stop ${i}`)
      b.addEventListener('click', () => {
        togglePlay(false)
        setProgress(i / (keys.length - 1))
      })
      li.append(b)
      list.append(li)
    })

    // small camera marker that travels along the path
    const cone = new THREE.Mesh(new THREE.ConeGeometry(size * 0.02, size * 0.045, 4), new THREE.MeshBasicMaterial({ color: '#c0392b' }))
    cone.rotation.x = -Math.PI / 2
    cone.position.z = -size * 0.02
    cone.layers.set(1)
    frustum.add(cone)

    // frame the model and the whole path (by the narrower of the two fovs, so phones fit too)
    const all = new THREE.Box3().setFromObject(model).union(new THREE.Box3().setFromPoints(pts))
    const c = new THREE.Vector3()
    const r = all.getBoundingSphere(new THREE.Sphere()).radius
    orbitCam.near = r / 200
    orbitCam.far = r * 20
    const head = box.getCenter(new THREE.Vector3())
    fit = () => {
      // wide screens: lean toward the head so it isn't lost in the wide path; tall screens need the whole width
      c.copy(all.getCenter(new THREE.Vector3())).lerp(head, orbitCam.aspect > 1 ? 0.3 : 0)
      controls.target.copy(c)
      const v = THREE.MathUtils.degToRad(orbitCam.fov / 2)
      const half = Math.min(v, Math.atan(Math.tan(v) * orbitCam.aspect))
      orbitCam.position.copy(c).add(new THREE.Vector3(1, 0.7, 0.45).normalize().multiplyScalar((r / Math.sin(half)) * (orbitCam.aspect > 1 ? 0.72 : 0.92)))
      orbitCam.updateProjectionMatrix()
    }
    fit()

    setProgress(0)
    $('loading').remove()
  })
  .catch((err) => {
    $('loading').textContent = 'The 3D model could not load. Reload the page to try again.'
    console.error(err)
  })

document.querySelectorAll<HTMLButtonElement>('.copy').forEach((b) =>
  b.addEventListener('click', async () => {
    const text = document.getElementById(b.dataset.copy!)!.textContent ?? ''
    try {
      await navigator.clipboard.writeText(text)
      b.textContent = 'Copied'
    } catch {
      b.textContent = 'Select and copy it by hand'
    }
    setTimeout(() => (b.textContent = 'Copy snippet'), 2000)
  })
)
