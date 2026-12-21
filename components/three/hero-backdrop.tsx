"use client"

import dynamic from "next/dynamic"
import { Component, useEffect, useRef, useState, type ReactNode } from "react"

const HeroScene = dynamic(() => import("@/components/three/hero-scene"), { ssr: false })

/** If WebGL fails after detection (context creation, driver crash), render nothing so the CSS backdrop remains. */
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    console.warn("[hero] 3D scene disabled", error)
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

type Mode = "pending" | "static" | "lite" | "full"

function detectMode(): Mode {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "static"
  try {
    const canvas = document.createElement("canvas")
    if (!(canvas.getContext("webgl2") || canvas.getContext("webgl"))) return "static"
  } catch {
    return "static"
  }
  const cores = navigator.hardwareConcurrency ?? 4
  const smallScreen = window.matchMedia("(max-width: 767px)").matches
  if (cores <= 2) return "static"
  return smallScreen || cores <= 4 ? "lite" : "full"
}

/**
 * Decorative 3D backdrop. Always renders a CSS fallback underneath so the hero
 * never shifts, and only mounts WebGL on capable devices that allow motion.
 */
export default function HeroBackdrop() {
  const container = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<Mode>("pending")
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    setMode(detectMode())
  }, [])

  useEffect(() => {
    const node = container.current
    if (!node || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.05 })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const showScene = mode === "lite" || mode === "full"

  return (
    <div ref={container} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="hero-aurora absolute inset-0" />
      <div className="hero-orb hero-orb-gold" />
      <div className="hero-orb hero-orb-teal" />
      {showScene && (
        <div className="absolute inset-0 animate-[hero-fade-in_1.2s_ease-out_both]">
          <SceneBoundary>
            <HeroScene lite={mode === "lite"} active={visible} />
          </SceneBoundary>
        </div>
      )}
    </div>
  )
}
