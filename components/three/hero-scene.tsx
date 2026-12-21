"use client"

import { useRef } from "react"
import { Canvas, useFrame } from "@react-three/fiber"
import { Float, MeshDistortMaterial } from "@react-three/drei"
import type { Group, Mesh } from "three"

const FOREST = "#1d5a50"
const FOREST_DARK = "#0f3a33"
const GOLD = "#d4a31f"
const GOLD_LIGHT = "#e8c76a"

type Shape = { kind: "ico" | "knot" | "sphere" | "torus" | "octa"; position: [number, number, number]; scale: number; color: string; speed: number; metal?: boolean }

const SHAPES: Shape[] = [
  { kind: "knot", position: [2.6, 0.4, -0.5], scale: 0.95, color: GOLD, speed: 0.6, metal: true },
  { kind: "ico", position: [-3.2, 1.7, -1.5], scale: 0.85, color: FOREST, speed: 0.4 },
  { kind: "sphere", position: [0.4, -1.9, 0.4], scale: 0.8, color: GOLD_LIGHT, speed: 0.5 },
  { kind: "torus", position: [-1.6, -0.8, -2.2], scale: 0.9, color: FOREST_DARK, speed: 0.3, metal: true },
  { kind: "octa", position: [4.2, 2.2, -2.8], scale: 0.55, color: GOLD, speed: 0.7 },
  { kind: "ico", position: [-4.6, -1.8, -3], scale: 0.6, color: GOLD_LIGHT, speed: 0.45 },
]

function Geometry({ kind }: { kind: Shape["kind"] }) {
  switch (kind) {
    case "knot":
      return <torusKnotGeometry args={[0.7, 0.22, 128, 24]} />
    case "ico":
      return <icosahedronGeometry args={[1, 1]} />
    case "sphere":
      return <sphereGeometry args={[1, 48, 48]} />
    case "torus":
      return <torusGeometry args={[1, 0.28, 24, 64]} />
    default:
      return <octahedronGeometry args={[1, 0]} />
  }
}

function FloatingShape({ shape }: { shape: Shape }) {
  const mesh = useRef<Mesh>(null)
  useFrame((_, delta) => {
    if (!mesh.current) return
    mesh.current.rotation.x += delta * 0.18 * shape.speed
    mesh.current.rotation.y += delta * 0.26 * shape.speed
  })
  return (
    <Float speed={1.2 + shape.speed} rotationIntensity={0.4} floatIntensity={1.1}>
      <mesh ref={mesh} position={shape.position} scale={shape.scale}>
        <Geometry kind={shape.kind} />
        {shape.kind === "sphere" ? (
          <MeshDistortMaterial color={shape.color} roughness={0.2} metalness={0.5} distort={0.35} speed={1.6} />
        ) : (
          <meshStandardMaterial color={shape.color} roughness={shape.metal ? 0.22 : 0.45} metalness={shape.metal ? 0.85 : 0.35} flatShading={shape.kind === "ico" || shape.kind === "octa"} />
        )}
      </mesh>
    </Float>
  )
}

/** Gentle camera-facing parallax driven by the pointer. */
function Rig({ children }: { children: React.ReactNode }) {
  const group = useRef<Group>(null)
  useFrame((state, delta) => {
    if (!group.current) return
    const targetY = state.pointer.x * 0.35
    const targetX = -state.pointer.y * 0.2
    group.current.rotation.y += (targetY - group.current.rotation.y) * Math.min(1, delta * 2.5)
    group.current.rotation.x += (targetX - group.current.rotation.x) * Math.min(1, delta * 2.5)
  })
  return <group ref={group}>{children}</group>
}

export default function HeroScene({ lite = false, active = true }: { lite?: boolean; active?: boolean }) {
  const shapes = lite ? SHAPES.slice(0, 3) : SHAPES
  return (
    <Canvas
      camera={{ position: [0, 0, 7], fov: 45 }}
      dpr={lite ? [1, 1.25] : [1, 1.75]}
      frameloop={active ? "always" : "never"}
      gl={{ antialias: !lite, alpha: true, powerPreference: "high-performance" }}
      aria-hidden="true"
    >
      <ambientLight intensity={0.55} />
      <directionalLight position={[4, 5, 4]} intensity={1.6} color="#fff4d6" />
      <pointLight position={[-5, -2, 3]} intensity={18} color={GOLD} distance={14} />
      <pointLight position={[5, 3, -2]} intensity={10} color="#3fb8a3" distance={14} />
      <Rig>
        {shapes.map((shape, index) => (
          <FloatingShape key={index} shape={shape} />
        ))}
      </Rig>
    </Canvas>
  )
}
