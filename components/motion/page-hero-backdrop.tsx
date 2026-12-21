"use client"

import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion"

/** Lightweight (no WebGL) decorative layer for inner-page headers. Parent must be `relative overflow-hidden`. */
export function PageHeroBackdrop() {
  const reduce = useReducedMotion()
  const { scrollY } = useScroll()
  const slow = useTransform(scrollY, [0, 500], [0, reduce ? 0 : 70])
  const fast = useTransform(scrollY, [0, 500], [0, reduce ? 0 : -50])

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="hero-aurora absolute inset-0" />
      <div className="hero-grid" />
      <motion.div style={{ y: slow }} className="page-orb page-orb-gold" />
      <motion.div style={{ y: fast }} className="page-orb page-orb-teal" />
      <motion.div style={{ y: slow }} className="page-ring" />
    </div>
  )
}
