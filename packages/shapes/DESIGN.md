# @react-shader/shapes: design sketch

## Goal

Draw 2D shapes and effects in React without writing shader math. A circle should be
`<Circle radius={0.3} />`, not a hand-written signed distance function.

The old `@react-shader/fiber` approach (JSX for every shader instruction, a custom
reconciler, GLSL via thi.ng) is a general shader language in JSX. This package works one
level higher: components are **shapes, operations and paints**, and three.js
[TSL](https://threejs.org/docs/#TSL) does the code generation, so we get WebGPU with a
WebGL2 fallback for free.

## API

```jsx
<ShapeCanvas background="#0b0d12">
  <Fill color="#4f8cff">
    <SmoothUnion k={0.25}>
      <Box size={[0.7, 0.45]} radius={0.08} />
      <Circle center={[x, y]} radius={0.22} />
    </SmoothUnion>
  </Fill>
</ShapeCanvas>
```

| Kind | Components | Props (all optional) |
| --- | --- | --- |
| Shapes | `Circle`, `Box` | `center`, `radius`, `size` |
| Operations | `Union`, `SmoothUnion`, `Intersect`, `Subtract` | `k` (SmoothUnion) |
| Paint | `Fill` | `color`, `opacity`, `softness` |
| Root | `ShapeCanvas` | `background`, `forceWebGL`, `onCompile`, `onReady` |

Coordinates: origin in the centre, y from -1 (bottom) to 1 (top), x scaled by the aspect ratio.

`ShapeCanvas` children are layers painted in order. `Subtract` keeps its first child and
cuts every other child out of it.

Reusable shapes are plain React components, which was the point of the exercise:

```jsx
const Ring = ({ center, radius, thickness }) => (
  <Subtract>
    <Circle center={center} radius={radius} />
    <Circle center={center} radius={radius - thickness} />
  </Subtract>
)
```

## Architecture

```
React components ──register──▶ shape graph (ShapeNode tree) ──build()──▶ TSL node graph ──▶ WebGPURenderer
     props ──────────────────▶ uniform.value  (no rebuild)
```

1. **No custom reconciler.** Components are ordinary React components that render `null`
   (or their children). Each one owns a `ShapeNode` and registers it with the nearest parent
   through context in a layout effect. This works with React DOM, StrictMode, hooks and
   user components, and avoids maintaining a reconciler (the old one had no `removeChild`).
2. **Ordering.** A combinator wraps each direct child in a slot index context, so children
   keep JSX order even when a child is a user component.
3. **Shape graph to TSL.** `ShapeRoot.build()` walks the tree once and returns one TSL
   colour node: every leaf becomes an SDF expression, every operation combines its
   children's distances, every `Fill` turns a distance into anti-aliased coverage
   (`fwidth` + `smoothstep`) and mixes its colour over the layers below.
4. **Rendering.** One full-screen plane with a `MeshBasicNodeMaterial` whose `colorNode` is
   the built graph, drawn by `WebGPURenderer` (WebGPU, or WebGL2 when WebGPU is missing).
5. **`sdf.js`** holds the math as plain TSL functions (`sdCircle`, `opSmoothUnion`, …) so it
   can also be used directly in hand-written TSL.

## Uniform updates vs recompiles

This is the main fix over the old package, which recompiled on every prop change.

| Change | Cost |
| --- | --- |
| Number, array or colour prop (`radius`, `center`, `k`, `color`) | Uniform value write. No rebuild. Safe at 60 fps from React state. |
| Adding, removing or reordering shapes | Graph rebuild and shader compile, batched to one per tick. |
| A TSL node as a prop (`radius={sin(time).mul(0.1)}`) | Baked into the shader; rebuilds only when the node identity changes. GPU-side animation with no JS per frame. Create such nodes once (module scope or `useMemo`), not inline in render. |

The demo shows a live compile counter: animating, dragging the slider and changing the
colour keep it at 1; toggling the ring adds one.

## Not in this prototype

- More shapes (segment, polygon, star, text via SDF fonts), transforms (`<Translate>`,
  `<Rotate>`, `<Repeat>`), domain warps and noise.
- Paints beyond flat fill: gradients, strokes/outlines, shadows and glow (they fall out of
  the distance field naturally).
- Per-shape hit testing / pointer events (evaluate the same SDF on the CPU).
- Integration with react-three-fiber as a material, instead of owning the canvas.
- One renderer per `ShapeCanvas`. Many canvases on a page would want a shared renderer.
- TypeScript types.
