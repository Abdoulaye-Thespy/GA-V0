"use client"

import { useRef, type ReactNode } from "react"

/** CSS-3D hover tilt with a moving glare. Disabled on touch and for reduced motion via CSS. */
export function TiltCard({ children, className = "", max = 8 }: { children: ReactNode; className?: string; max?: number }) {
  const ref = useRef<HTMLDivElement>(null)

  function onMove(event: React.PointerEvent<HTMLDivElement>) {
    const node = ref.current
    if (!node || event.pointerType !== "mouse") return
    const rect = node.getBoundingClientRect()
    const px = (event.clientX - rect.left) / rect.width
    const py = (event.clientY - rect.top) / rect.height
    node.style.setProperty("--tilt-x", `${((0.5 - py) * max * 2).toFixed(2)}deg`)
    node.style.setProperty("--tilt-y", `${((px - 0.5) * max * 2).toFixed(2)}deg`)
    node.style.setProperty("--glare-x", `${(px * 100).toFixed(1)}%`)
    node.style.setProperty("--glare-y", `${(py * 100).toFixed(1)}%`)
  }

  function onLeave() {
    const node = ref.current
    if (!node) return
    node.style.setProperty("--tilt-x", "0deg")
    node.style.setProperty("--tilt-y", "0deg")
  }

  return (
    <div className="tilt-scene">
      <div ref={ref} onPointerMove={onMove} onPointerLeave={onLeave} className={`tilt-card ${className}`}>
        {children}
        <span className="tilt-glare" aria-hidden="true" />
      </div>
    </div>
  )
}
