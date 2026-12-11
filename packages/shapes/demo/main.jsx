import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { sin, time } from 'three/tsl'
import { Box, Circle, Fill, ShapeCanvas, SmoothUnion, Subtract } from '../src/index.js'

// A reusable shape built from other shapes: no shader code needed.
function Ring({ center, radius, thickness }) {
  return (
    <Subtract>
      <Circle center={center} radius={radius} />
      <Circle center={center} radius={radius - thickness} />
    </Subtract>
  )
}

// Radius animated on the GPU: a TSL node passed as a prop. Costs no JS per frame.
const pulse = sin(time.mul(2)).mul(0.04).add(0.16)

function useOrbit(enabled) {
  const [t, setT] = useState(0)
  useEffect(() => {
    if (!enabled) return
    let id
    const tick = (now) => {
      setT(now / 1000)
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [enabled])
  return t
}

function App() {
  const [k, setK] = useState(0.25)
  const [showRing, setShowRing] = useState(true)
  const [animate, setAnimate] = useState(true)
  const [color, setColor] = useState('#4f8cff')
  const [backend, setBackend] = useState('…')
  const [compiles, setCompiles] = useState(0)

  // Orbit driven from React state: every frame updates a uniform, never recompiles.
  const t = useOrbit(animate)
  const orbit = [Math.cos(t) * 0.55, Math.sin(t) * 0.35]

  return (
    <>
      <ShapeCanvas
        background="#0b0d12"
        onReady={({ backend }) => setBackend(backend)}
        onCompile={setCompiles}
      >
        <Fill color={color}>
          <SmoothUnion k={k}>
            <Box size={[0.7, 0.45]} radius={0.08} />
            <Circle center={orbit} radius={0.22} />
          </SmoothUnion>
        </Fill>

        {showRing && (
          <Fill color="#ff9f43" opacity={0.9}>
            <Ring center={[-1.0, 0.45]} radius={0.3} thickness={0.07} />
          </Fill>
        )}

        <Fill color="#2ee6a6" softness={0.02}>
          <Circle center={[1.0, -0.45]} radius={pulse} />
        </Fill>
      </ShapeCanvas>

      <div className="panel">
        <strong>@react-shader/shapes</strong>
        <div className="stat">Backend: {backend}</div>
        <div className="stat" data-testid="compiles">Shader compiles: {compiles}</div>
        <label>
          Blend k: {k.toFixed(2)}
          <input type="range" min="0" max="0.6" step="0.01" value={k} onChange={(e) => setK(+e.target.value)} />
        </label>
        <label>
          Colour <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
        </label>
        <label>
          <input type="checkbox" checked={animate} onChange={(e) => setAnimate(e.target.checked)} /> Animate orbit
        </label>
        <label>
          <input type="checkbox" checked={showRing} onChange={(e) => setShowRing(e.target.checked)} /> Show ring
          (structural change, recompiles)
        </label>
      </div>
    </>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
