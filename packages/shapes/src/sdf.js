// Pure TSL building blocks. Every function takes TSL nodes and returns a TSL node,
// so they can be used directly in hand-written TSL as well as by the components.
import { abs, clamp, float, fwidth, length, max, min, mix, smoothstep, vec2 } from 'three/tsl'

export const sdCircle = (p, center, radius) => length(p.sub(center)).sub(radius)

// Rounded box: size is the full width/height, radius rounds the corners.
export const sdBox = (p, center, size, radius = float(0)) => {
  const q = abs(p.sub(center)).sub(size.mul(0.5)).add(radius)
  return length(max(q, vec2(0))).add(min(max(q.x, q.y), 0)).sub(radius)
}

export const opUnion = (a, b) => min(a, b)
export const opIntersect = (a, b) => max(a, b)
export const opSubtract = (a, b) => max(a, b.negate())

// Polynomial smooth min (Inigo Quilez). k is the blend radius in scene units.
export const opSmoothUnion = (a, b, k) => {
  const h = clamp(float(0.5).add(float(0.5).mul(b.sub(a)).div(max(k, 1e-5))), 0, 1)
  return mix(b, a, h).sub(k.mul(h).mul(float(1).sub(h)))
}

// Turns a distance into 0..1 coverage with a one-pixel anti-aliased edge.
export const coverage = (d, softness = float(0)) => {
  const aa = fwidth(d).add(softness)
  return float(1).sub(smoothstep(aa.negate(), aa, d))
}
