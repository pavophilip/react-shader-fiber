# @react-shader/shapes (prototype)

Declarative 2D shapes for React: `<Circle>`, `<Box>`, `<Union>`, `<SmoothUnion>`,
`<Subtract>`, `<Intersect>` and `<Fill>`, compiled to three.js TSL and rendered with
WebGPU (WebGL2 fallback). Prop changes update uniforms; only structural changes recompile.

See [DESIGN.md](./DESIGN.md) for the API and architecture.

```bash
cd packages/shapes
npm install --no-workspaces
npm run dev     # demo at http://localhost:5173
npm test
```

This package is standalone for now (not in the root workspaces), so it does not depend on
the older packages or their React 18 setup.
