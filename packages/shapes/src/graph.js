// The shape graph: a plain object tree that React components register into.
// It knows nothing about React or the renderer, which keeps it easy to test.
import { Color, Vector2 } from 'three'
import { float, mix, uniform, uv, vec2, vec3 } from 'three/tsl'
import { coverage, opIntersect, opSmoothUnion, opSubtract, opUnion, sdBox, sdCircle } from './sdf.js'

const isNode = (v) => v != null && v.isNode === true

// Converts a JS prop value into the value stored in a uniform.
const toValue = {
  float: (v) => v,
  vec2: (v, current) => (current ?? new Vector2()).set(v[0], v[1]),
  color: (v, current) => (current ?? new Color()).set(v),
}

// What each node kind accepts as props, and how it turns into a distance (or colour).
export const KINDS = {
  circle: {
    props: { center: ['vec2', [0, 0]], radius: ['float', 0.5] },
    sdf: (p, i) => sdCircle(p, i.center, i.radius),
  },
  box: {
    props: { center: ['vec2', [0, 0]], size: ['vec2', [1, 1]], radius: ['float', 0] },
    sdf: (p, i) => sdBox(p, i.center, i.size, i.radius),
  },
  union: { props: {}, combine: (ds) => ds.reduce(opUnion) },
  intersect: { props: {}, combine: (ds) => ds.reduce(opIntersect) },
  subtract: {
    props: {},
    // First child minus every other child.
    combine: (ds) => (ds.length === 1 ? ds[0] : opSubtract(ds[0], ds.slice(1).reduce(opUnion))),
  },
  smoothUnion: {
    props: { k: ['float', 0.1] },
    combine: (ds, i) => ds.reduce((a, b) => opSmoothUnion(a, b, i.k)),
  },
  fill: {
    props: { color: ['color', '#ffffff'], opacity: ['float', 1], softness: ['float', 0] },
    isLayer: true,
  },
}

let nextId = 0

export class ShapeNode {
  constructor(kind) {
    if (!KINDS[kind]) throw new Error(`Unknown shape kind "${kind}"`)
    this.id = nextId++
    this.kind = kind
    this.parent = null
    this.slot = 0
    this.children = []
    this.uniforms = {} // prop name -> TSL uniform node (updated in place, no recompile)
    this.nodeProps = {} // prop name -> TSL node passed by the user (baked in, recompiles)
  }

  // Applies props. Returns true when the change is structural and needs a recompile.
  setProps(props) {
    let structural = false
    for (const [name, [type, fallback]] of Object.entries(KINDS[this.kind].props)) {
      const value = props[name] ?? fallback
      if (isNode(value)) {
        if (this.nodeProps[name] !== value) structural = true
        this.nodeProps[name] = value
        continue
      }
      if (this.nodeProps[name]) {
        delete this.nodeProps[name]
        structural = true
      }
      const u = this.uniforms[name]
      if (u) u.value = toValue[type](value, u.value)
      else this.uniforms[name] = uniform(toValue[type](value))
    }
    return structural
  }

  input(name) {
    return this.nodeProps[name] ?? this.uniforms[name]
  }

  inputs() {
    const out = {}
    for (const name of Object.keys(KINDS[this.kind].props)) out[name] = this.input(name)
    return out
  }

  add(child, slot) {
    child.parent = this
    child.slot = slot
    this.children.push(child)
    this.invalidate()
  }

  remove(child) {
    this.children = this.children.filter((c) => c !== child)
    child.parent = null
    this.invalidate()
  }

  orderedChildren() {
    // Stable sort: slot from the parent's children order, then registration order.
    return [...this.children].sort((a, b) => a.slot - b.slot)
  }

  invalidate() {
    this.parent?.invalidate()
  }

  // Distance field of this subtree, or null if it has no shapes yet.
  sdf(p) {
    const def = KINDS[this.kind]
    if (def.sdf) return def.sdf(p, this.inputs())
    const ds = this.orderedChildren().map((c) => c.sdf(p)).filter(Boolean)
    if (ds.length === 0) return null
    if (def.combine) return def.combine(ds, this.inputs())
    return ds.reduce(opUnion) // fill: several shapes inside one fill act as a union
  }
}

export class ShapeRoot {
  constructor({ background = '#000000', onInvalidate } = {}) {
    this.children = []
    this.background = uniform(new Color(background))
    this.aspect = uniform(1)
    this.onInvalidate = onInvalidate
    this.compileCount = 0
  }

  add(child, slot) {
    ShapeNode.prototype.add.call(this, child, slot)
  }

  remove(child) {
    ShapeNode.prototype.remove.call(this, child)
  }

  orderedChildren() {
    return ShapeNode.prototype.orderedChildren.call(this)
  }

  invalidate() {
    this.onInvalidate?.()
  }

  // Scene coordinates: origin in the centre, y from -1 to 1, x scaled by the aspect ratio.
  position() {
    return uv().sub(0.5).mul(2).mul(vec2(this.aspect, 1))
  }

  // Builds the whole fragment colour graph. Called only on structural changes.
  build() {
    this.compileCount++
    const p = this.position()
    let color = vec3(this.background)
    for (const layer of this.orderedChildren()) {
      const d = layer.sdf(p)
      if (!d) continue
      const isFill = KINDS[layer.kind].isLayer
      const tint = isFill ? vec3(layer.input('color')) : vec3(1)
      const opacity = isFill ? layer.input('opacity') : float(1)
      const softness = isFill ? layer.input('softness') : float(0)
      color = mix(color, tint, coverage(d, softness).mul(opacity))
    }
    return color
  }
}
