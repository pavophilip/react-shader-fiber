import { Children, createContext, useContext, useLayoutEffect, useState } from 'react'
import { ShapeNode } from './graph.js'

export const ParentContext = createContext(null)
const SlotContext = createContext(0)

// Wraps each direct child with its index so a combinator knows its children's order
// (Subtract needs it), even when a child is a user component that renders shapes.
export function Slotted({ children }) {
  return Children.map(children, (child, i) => <SlotContext.Provider value={i}>{child}</SlotContext.Provider>)
}

// Creates a graph node for the component, keeps its uniforms in sync with props,
// and registers it with the nearest parent (a combinator, a Fill or the canvas).
function useShapeNode(kind, props) {
  const parent = useContext(ParentContext)
  const slot = useContext(SlotContext)
  const [node] = useState(() => {
    const n = new ShapeNode(kind)
    n.setProps(props)
    return n
  })

  // Plain values update uniforms in place: no shader recompile.
  useLayoutEffect(() => {
    if (node.setProps(props)) node.invalidate()
  })

  useLayoutEffect(() => {
    if (!parent) throw new Error(`<${kind}> must be rendered inside <ShapeCanvas>`)
    parent.add(node, slot)
    return () => parent.remove(node)
  }, [parent, node, slot])

  return node
}

function makeLeaf(kind, displayName) {
  const Component = (props) => {
    useShapeNode(kind, props)
    return null
  }
  Component.displayName = displayName
  return Component
}

function makeGroup(kind, displayName) {
  const Component = ({ children, ...props }) => {
    const node = useShapeNode(kind, props)
    return (
      <ParentContext.Provider value={node}>
        <Slotted>{children}</Slotted>
      </ParentContext.Provider>
    )
  }
  Component.displayName = displayName
  return Component
}

/** A circle. `center` is [x, y], `radius` in scene units (screen height = 2). */
export const Circle = makeLeaf('circle', 'Circle')
/** A box. `size` is [width, height], `radius` rounds the corners. */
export const Box = makeLeaf('box', 'Box')

/** All children merged. */
export const Union = makeGroup('union', 'Union')
/** Children merged with a smooth blend of radius `k`. */
export const SmoothUnion = makeGroup('smoothUnion', 'SmoothUnion')
/** Only the area covered by every child. */
export const Intersect = makeGroup('intersect', 'Intersect')
/** The first child with every other child cut out of it. */
export const Subtract = makeGroup('subtract', 'Subtract')
/** Paints its shapes with `color`, `opacity` and an optional `softness` (blurred edge). */
export const Fill = makeGroup('fill', 'Fill')
