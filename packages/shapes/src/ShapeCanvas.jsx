import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Mesh, OrthographicCamera, PlaneGeometry, Scene } from 'three'
import { MeshBasicNodeMaterial, WebGPURenderer } from 'three/webgpu'
import { ParentContext, Slotted } from './components.jsx'
import { ShapeRoot } from './graph.js'

/**
 * Renders its shape children on a full-size canvas with three.js WebGPURenderer
 * (WebGPU where available, WebGL2 otherwise).
 *
 * Children are layers painted in order: <Fill> layers, or bare shapes (painted white).
 */
export function ShapeCanvas({ children, background = '#000000', forceWebGL = false, onCompile, onReady, style, className }) {
  const canvasRef = useRef(null)
  const callbacks = useRef({})
  callbacks.current = { onCompile, onReady }

  const [root] = useState(() => new ShapeRoot({ background }))

  useLayoutEffect(() => {
    root.background.value.set(background)
  }, [root, background])

  useEffect(() => {
    const canvas = canvasRef.current
    const renderer = new WebGPURenderer({ canvas, antialias: false, forceWebGL })
    const material = new MeshBasicNodeMaterial()
    const scene = new Scene()
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 2)
    camera.position.z = 1
    scene.add(new Mesh(new PlaneGeometry(2, 2), material))

    let ready = false
    let pending = true
    let disposed = false

    // Structural changes in the same tick are batched into one rebuild.
    const compile = () => {
      if (!ready || !pending) return
      pending = false
      material.colorNode = root.build()
      material.needsUpdate = true
      callbacks.current.onCompile?.(root.compileCount)
    }
    root.onInvalidate = () => {
      pending = true
      queueMicrotask(compile)
    }

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = canvas
      if (!w || !h) return
      renderer.setSize(w, h, false)
      root.aspect.value = w / h
    }
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)

    renderer.setPixelRatio(window.devicePixelRatio)
    renderer.init().then(() => {
      if (disposed) return
      ready = true
      resize()
      compile()
      renderer.setAnimationLoop(() => renderer.render(scene, camera))
      callbacks.current.onReady?.({ backend: renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2' })
    })

    return () => {
      disposed = true
      root.onInvalidate = undefined
      observer.disconnect()
      renderer.setAnimationLoop(null)
      material.dispose()
      renderer.dispose()
    }
  }, [root, forceWebGL])

  return (
    <>
      <canvas ref={canvasRef} className={className} style={{ width: '100%', height: '100%', display: 'block', ...style }} />
      <ParentContext.Provider value={root}>
        <Slotted>{children}</Slotted>
      </ParentContext.Provider>
    </>
  )
}
