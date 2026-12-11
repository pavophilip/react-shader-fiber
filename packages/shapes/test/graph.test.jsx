import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'
import { Circle, Fill, ParentContext, SmoothUnion, Subtract } from '../src/components.jsx'
import { ShapeNode, ShapeRoot } from '../src/graph.js'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

function mount(root, element) {
  const container = document.createElement('div')
  const reactRoot = createRoot(container)
  act(() => reactRoot.render(<ParentContext.Provider value={root}>{element}</ParentContext.Provider>))
  return {
    rerender: (el) => act(() => reactRoot.render(<ParentContext.Provider value={root}>{el}</ParentContext.Provider>)),
    unmount: () => act(() => reactRoot.unmount()),
  }
}

describe('ShapeNode', () => {
  it('stores plain props in uniforms and updates them in place', () => {
    const n = new ShapeNode('circle')
    expect(n.setProps({ radius: 0.3, center: [0.1, 0.2] })).toBe(false)
    const u = n.uniforms.radius
    expect(n.setProps({ radius: 0.4, center: [0.5, 0.6] })).toBe(false)
    expect(n.uniforms.radius).toBe(u)
    expect(u.value).toBe(0.4)
    expect(n.uniforms.center.value.toArray()).toEqual([0.5, 0.6])
  })

  it('treats a TSL node prop as structural', () => {
    const n = new ShapeNode('circle')
    n.setProps({})
    const radius = n.uniforms.radius.mul(2)
    expect(n.setProps({ radius })).toBe(true)
    expect(n.setProps({ radius })).toBe(false)
    expect(n.setProps({ radius: 0.2 })).toBe(true)
  })
})

describe('React components', () => {
  it('builds the tree with children in JSX order', () => {
    const root = new ShapeRoot()
    mount(
      root,
      <Fill color="red">
        <Subtract>
          <Circle radius={0.5} />
          <Circle radius={0.2} />
        </Subtract>
      </Fill>,
    )
    const [fill] = root.orderedChildren()
    expect(fill.kind).toBe('fill')
    const [sub] = fill.orderedChildren()
    expect(sub.kind).toBe('subtract')
    expect(sub.orderedChildren().map((c) => c.uniforms.radius.value)).toEqual([0.5, 0.2])
    expect(root.build()).toBeTruthy()
  })

  it('updates uniforms on prop change without invalidating, and invalidates on structure change', () => {
    let invalidations = 0
    const root = new ShapeRoot({ onInvalidate: () => invalidations++ })
    const scene = (k, extra) => (
      <Fill>
        <SmoothUnion k={k}>
          <Circle radius={0.3} />
          {extra && <Circle radius={0.1} />}
        </SmoothUnion>
      </Fill>
    )
    const app = mount(root, scene(0.1, false))
    const smooth = root.orderedChildren()[0].orderedChildren()[0]
    const before = invalidations

    app.rerender(scene(0.4, false))
    expect(smooth.uniforms.k.value).toBe(0.4)
    expect(invalidations).toBe(before)

    app.rerender(scene(0.4, true))
    expect(invalidations).toBeGreaterThan(before)
    expect(smooth.orderedChildren()).toHaveLength(2)

    app.unmount()
    expect(root.orderedChildren()).toHaveLength(0)
  })

  it('works with user components made of shapes', () => {
    const root = new ShapeRoot()
    const Ring = ({ r }) => (
      <Subtract>
        <Circle radius={r} />
        <Circle radius={r - 0.05} />
      </Subtract>
    )
    mount(root, <Fill><Ring r={0.3} /></Fill>)
    const sub = root.orderedChildren()[0].orderedChildren()[0]
    expect(sub.orderedChildren().map((c) => c.uniforms.radius.value)).toEqual([0.3, 0.25])
  })
})
