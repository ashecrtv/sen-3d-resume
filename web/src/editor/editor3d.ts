// Dev-only 3D sticker editor (open /sticker-editor.html on the dev server; not part of the site build).
// Loads the built me.glb, redraws its stickers as decals on the face, and lets you drag, resize and
// rotate them. The layout is saved in localStorage (and window.__layout3d) in the model's own space,
// which tools/build_glb.py --layout3d reads back.
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js'

const KEY = 'asher-sticker-layout-3d-v1'
const EDITOR_DIR = '/editor-assets/' // dev-only folder (gitignored): sticker images + layout.json

type Sticker = { file: string; on: boolean; p: number[]; n: number[]; w: number; roll: number }
type Layout = { stickers: Sticker[]; scroll: { heroVh: number; pause: number } }

const $ = (id: string) => document.getElementById(id) as any
const view = $('view')
const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
view.appendChild(renderer.domElement)
const scene = new THREE.Scene()
scene.background = new THREE.Color('#9fb39a')
scene.add(new THREE.HemisphereLight('#ffffff', '#555555', 2.2))
const key = new THREE.DirectionalLight('#ffe2d0', 1.6)
key.position.set(2, 3, 4)
scene.add(key)
const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 50)
const controls = new OrbitControls(camera, renderer.domElement)
controls.enableDamping = true

function resize() {
  const w = view.clientWidth
  const h = view.clientHeight
  renderer.setSize(w, h)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
}
addEventListener('resize', resize)

let face: THREE.Mesh
let state: Layout
let sel = 0
const textures: Record<string, THREE.Texture> = {}
const decals: (THREE.Mesh | null)[] = []
const UP = new THREE.Vector3(0, 1, 0)

/** Sticker orientation like build_glb.py: local Z = surface normal, local Y as close to "up" as possible, then roll. */
function basis(n: THREE.Vector3, rollDeg: number) {
  const z = n.clone().normalize()
  let y = UP.clone().sub(z.clone().multiplyScalar(UP.dot(z)))
  if (y.lengthSq() < 1e-6) y = new THREE.Vector3(0, 0, 1)
  y.normalize()
  const x = new THREE.Vector3().crossVectors(y, z).normalize()
  const m = new THREE.Matrix4().makeBasis(x, y, z)
  m.premultiply(new THREE.Matrix4().makeRotationAxis(z, THREE.MathUtils.degToRad(rollDeg)))
  return m
}

function rebuild(i: number) {
  const s = state.stickers[i]
  if (decals[i]) {
    scene.remove(decals[i]!)
    decals[i]!.geometry.dispose()
    decals[i] = null
  }
  const tex = textures[s.file]
  if (!s.on || !tex) return
  const img: any = tex.image
  const h = s.w * (img.height / img.width)
  const euler = new THREE.Euler().setFromRotationMatrix(basis(new THREE.Vector3(...s.n), s.roll))
  const geo = new DecalGeometry(face, new THREE.Vector3(...s.p), euler, new THREE.Vector3(s.w, h, Math.max(s.w, h) * 0.8))
  const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -4, roughness: 0.9 })
  if (i === sel) mat.emissive = new THREE.Color('#3a2a00')
  const m = new THREE.Mesh(geo, mat)
  m.userData.index = i
  decals[i] = m
  scene.add(m)
}
const rebuildAll = () => state.stickers.forEach((_, i) => rebuild(i))

let saveTimer = 0
function save() {
  localStorage.setItem(KEY, JSON.stringify(state))
  ;(window as any).__layout3d = state
  // also write it into the project (web/editor-assets/layout-3d.json) through the dev server
  clearTimeout(saveTimer)
  saveTimer = window.setTimeout(async () => {
    const ok = await fetch('/__save-sticker-layout', { method: 'POST', body: JSON.stringify(state) })
      .then((r) => r.ok)
      .catch(() => false)
    $('status').textContent = (ok ? 'Saved to project ' : 'Saved in this browser only ') + new Date().toLocaleTimeString()
  }, 300)
}

function renderList() {
  const list = $('list')
  list.innerHTML = ''
  state.stickers.forEach((s, i) => {
    const row = document.createElement('div')
    row.className = 'row' + (i === sel ? ' sel' : '')
    row.innerHTML = `<input type="checkbox" ${s.on ? 'checked' : ''}><img src="${EDITOR_DIR}stickers/${s.file}"><span>${s.file.replace(/^\d+-/, '').replace('.png', '').replace(/-/g, ' ')}</span>`
    row.onclick = (e: any) => {
      if (e.target.type === 'checkbox') {
        s.on = e.target.checked
        if (s.on && !s.p.length) placeFront(s)
        save()
      }
      select(i)
    }
    list.appendChild(row)
  })
  const s = state.stickers[sel]
  $('size').value = s.w
  $('sv').textContent = s.w.toFixed(3)
  $('roll').value = s.roll
  $('rv').textContent = s.roll + '°'
}

function select(i: number) {
  const old = sel
  sel = i
  rebuild(old)
  rebuild(i)
  renderList()
}

const ray = new THREE.Raycaster()
const ndc = new THREE.Vector2()
function hit(e: PointerEvent, objs: THREE.Object3D[]) {
  const r = renderer.domElement.getBoundingClientRect()
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
  ray.setFromCamera(ndc, camera)
  return ray.intersectObjects(objs, false)[0]
}
function placeFront(s: Sticker) {
  const box = new THREE.Box3().setFromObject(face)
  const c = box.getCenter(new THREE.Vector3())
  ray.set(new THREE.Vector3(c.x, c.y + (box.max.y - c.y) * 0.3, box.max.z + 1), new THREE.Vector3(0, 0, -1))
  const h = ray.intersectObject(face, false)[0]
  if (h) {
    s.p = h.point.toArray()
    s.n = h.face!.normal.clone().transformDirection(face.matrixWorld).toArray()
  }
}

let moveMode = true
let dragging = false
function setMode(move: boolean) {
  moveMode = move
  $('mMove').classList.toggle('on', move)
  $('mTurn').classList.toggle('on', !move)
  controls.mouseButtons = { LEFT: move ? (null as any) : THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }
}
$('mMove').onclick = () => setMode(true)
$('mTurn').onclick = () => setMode(false)

renderer.domElement.addEventListener('pointerdown', (e: PointerEvent) => {
  if (!moveMode || e.button !== 0) return
  const d = hit(e, decals.filter(Boolean) as THREE.Object3D[])
  if (d) select(d.object.userData.index)
  dragging = true
  renderer.domElement.setPointerCapture(e.pointerId)
  move(e)
})
renderer.domElement.addEventListener('pointermove', (e: PointerEvent) => dragging && move(e))
renderer.domElement.addEventListener('pointerup', () => {
  if (dragging) save()
  dragging = false
})
function move(e: PointerEvent) {
  const h = hit(e, [face])
  if (!h) return
  const s = state.stickers[sel]
  if (!s.on) return
  s.p = h.point.toArray()
  s.n = h.face!.normal.clone().transformDirection(face.matrixWorld).toArray()
  rebuild(sel)
}
renderer.domElement.addEventListener('wheel', (e: WheelEvent) => {
  if (!e.shiftKey || !moveMode) return
  e.preventDefault()
  const s = state.stickers[sel]
  s.w = THREE.MathUtils.clamp(s.w * (e.deltaY > 0 ? 0.95 : 1.05), 0.04, 0.5)
  rebuild(sel)
  renderList()
  save()
}, { passive: false })

$('size').oninput = () => {
  state.stickers[sel].w = +$('size').value
  rebuild(sel)
  $('sv').textContent = (+$('size').value).toFixed(3)
  save()
}
$('roll').oninput = () => {
  state.stickers[sel].roll = +$('roll').value
  rebuild(sel)
  $('rv').textContent = $('roll').value + '°'
  save()
}
$('hero').oninput = () => {
  state.scroll.heroVh = +$('hero').value
  $('hv').textContent = $('hero').value + 'vh'
  save()
}
$('pause').oninput = () => {
  state.scroll.pause = +$('pause').value
  $('pv').textContent = $('pause').value
  save()
}

async function fromBuild(gltf: any): Promise<Layout> {
  // the names and order of the stickers, plus the decorative extras, come from the 2D editor's layout file
  const base: any = await (await fetch(EDITOR_DIR + 'layout.json?' + Date.now())).json()
  const onFiles = base.stickers.filter((s: any) => s.on).map((s: any) => s.file)
  const offFiles = base.stickers.filter((s: any) => !s.on).map((s: any) => s.file)
  const meshes: THREE.Mesh[] = []
  gltf.scene.traverse((o: any) => o.isMesh && /^sticker\d+$/.test(o.name) && meshes.push(o))
  meshes.sort((a, b) => +a.name.slice(7) - +b.name.slice(7))
  const stickers: Sticker[] = meshes.map((m, i) => {
    const q = new THREE.Quaternion()
    const sc = new THREE.Vector3()
    const c = new THREE.Vector3()
    m.matrixWorld.decompose(c, q, sc) // the sticker's anchor sits just above the skin; snapped below
    // glTF export turns Blender's Z-up into Y-up, so a sticker's surface normal is its local +Y here
    const n = new THREE.Vector3(0, 1, 0).applyQuaternion(q)
    const x = new THREE.Vector3(1, 0, 0).applyQuaternion(q)
    const x0 = new THREE.Vector3(1, 0, 0).applyMatrix4(new THREE.Matrix4().extractRotation(basis(n, 0)))
    const roll = Math.round(THREE.MathUtils.radToDeg(Math.atan2(new THREE.Vector3().crossVectors(x0, x).dot(n), x0.dot(x))))
    ray.set(c.clone().addScaledVector(n, 0.3), n.clone().negate())
    const h = ray.intersectObject(face, false)[0]
    if (h) c.copy(h.point)
    return { file: onFiles[i] || `sticker${i}.png`, on: true, p: c.toArray(), n: n.toArray(), w: Math.abs(sc.x), roll }
  })
  offFiles.forEach((f: string) => stickers.push({ file: f, on: false, p: [], n: [], w: 0.09, roll: 0 }))
  return { stickers, scroll: base.scroll }
}

async function start(fresh = false) {
  const draco = new DRACOLoader().setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.5/')
  const gltf: any = await new GLTFLoader().setDRACOLoader(draco).loadAsync('/models/me.glb?' + Date.now())
  scene.clear()
  scene.add(new THREE.HemisphereLight('#ffffff', '#555555', 2.2), key)
  let best = 0
  gltf.scene.traverse((o: any) => {
    if (o.isMesh && !/^sticker/.test(o.name) && o.geometry.attributes.position.count > best) {
      best = o.geometry.attributes.position.count
      face = o
    }
  })
  gltf.scene.updateMatrixWorld(true)
  gltf.scene.traverse((o: any) => o.isMesh && /^sticker/.test(o.name) && (o.visible = false))
  scene.add(gltf.scene)
  const saved = !fresh && localStorage.getItem(KEY)
  state = saved ? JSON.parse(saved) : await fromBuild(gltf)
  const loader = new THREE.TextureLoader()
  await Promise.all(
    state.stickers.map(async (s) => {
      const t = await loader.loadAsync(EDITOR_DIR + 'stickers/' + s.file).catch(() => null)
      if (t) {
        t.colorSpace = THREE.SRGBColorSpace
        textures[s.file] = t
      }
    })
  )
  const box = new THREE.Box3().setFromObject(face)
  const c = box.getCenter(new THREE.Vector3())
  controls.target.copy(c).setY(c.y + (box.max.y - c.y) * 0.25)
  camera.position.set(c.x, controls.target.y, box.max.z + (box.max.y - box.min.y) * 1.6)
  $('hero').value = state.scroll.heroVh
  $('hv').textContent = state.scroll.heroVh + 'vh'
  $('pause').value = state.scroll.pause
  $('pv').textContent = state.scroll.pause
  decals.length = 0
  rebuildAll()
  renderList()
  ;(window as any).__layout3d = state
}
$('reset').onclick = () => {
  localStorage.removeItem(KEY)
  start(true)
}

resize()
setMode(true)
start()
renderer.setAnimationLoop(() => {
  controls.update()
  renderer.render(scene, camera)
})
