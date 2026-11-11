"use client"

import { useState, useEffect, useCallback } from "react"
import { motion, AnimatePresence } from "framer-motion"

/* ── Config ── */
const LAUNCH_DATE = "2026-11-11"
const SPLASH_DURATION_MS = 7500 // total splash screen time
const SKIP_AFTER_MS = 2000 // allow skip after this
const FIREWORK_COUNT = 35
const SPARKLE_COUNT = 60
const CRACKER_BURST_COUNT = 20

/* ── Random helpers ── */
const rand = (min: number, max: number) => Math.random() * (max - min) + min
const randInt = (min: number, max: number) => Math.floor(rand(min, max))

/* ── Color palettes ── */
const GOLD_PALETTE = [
  "#e8c84a", "#b8901f", "#d4a843", "#f5d76e", "#ffeaa7",
  "#daa520", "#ffd700", "#f0c040",
]
const FESTIVE_PALETTE = [
  "#ff6b6b", "#ee5a24", "#e8c84a", "#ffd700", "#ff9f43",
  "#f368e0", "#c44569", "#e15f41", "#ffa502", "#ff6348",
  "#7c1535", "#b8901f", "#ff4757", "#ff6b81",
]
const SPARKLE_COLORS = [
  "#fff", "#ffd700", "#e8c84a", "#ffeaa7", "#fffbe6",
  "#ff9f43", "#ff6b6b",
]

/* ────────────────────────────────────────────────────────────
 * Firework Particle
 * ──────────────────────────────────────────────────────────── */
interface FireworkData {
  id: number
  x: number // % from left
  y: number // % from top (burst point)
  delay: number
  color: string
  particles: Array<{
    angle: number
    distance: number
    size: number
    color: string
    duration: number
  }>
}

function Firework({ fw }: { fw: FireworkData }) {
  return (
    <motion.div
      className="absolute"
      style={{ left: `${fw.x}%`, top: `${fw.y}%` }}
      initial={{ opacity: 0, scale: 0 }}
      animate={{ opacity: [0, 1, 1, 0], scale: [0, 1.2, 1, 0.3] }}
      transition={{ delay: fw.delay, duration: 1.4, ease: "easeOut" }}
    >
      {/* Central flash */}
      <motion.div
        className="absolute rounded-full"
        style={{
          width: 8,
          height: 8,
          left: -4,
          top: -4,
          background: fw.color,
          boxShadow: `0 0 20px 8px ${fw.color}80, 0 0 60px 20px ${fw.color}40`,
        }}
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: [0, 3, 0], opacity: [0, 1, 0] }}
        transition={{ delay: fw.delay, duration: 0.6 }}
      />
      {/* Burst particles */}
      {fw.particles.map((p, i) => {
        const rad = (p.angle * Math.PI) / 180
        const tx = Math.cos(rad) * p.distance
        const ty = Math.sin(rad) * p.distance
        return (
          <motion.div
            key={i}
            className="absolute rounded-full"
            style={{
              width: p.size,
              height: p.size,
              left: -p.size / 2,
              top: -p.size / 2,
              background: p.color,
              boxShadow: `0 0 ${p.size * 2}px ${p.size}px ${p.color}60`,
            }}
            initial={{ x: 0, y: 0, opacity: 0, scale: 0 }}
            animate={{
              x: tx,
              y: ty,
              opacity: [0, 1, 1, 0],
              scale: [0, 1.2, 0.8, 0],
            }}
            transition={{
              delay: fw.delay + 0.1,
              duration: p.duration,
              ease: "easeOut",
            }}
          />
        )
      })}
    </motion.div>
  )
}

/* ────────────────────────────────────────────────────────────
 * Sparkle / Glitter
 * ──────────────────────────────────────────────────────────── */
interface SparkleData {
  id: number
  x: number
  y: number
  size: number
  color: string
  delay: number
  duration: number
}

function Sparkle({ s }: { s: SparkleData }) {
  return (
    <motion.div
      className="absolute rounded-full"
      style={{
        left: `${s.x}%`,
        top: `${s.y}%`,
        width: s.size,
        height: s.size,
        background: s.color,
        boxShadow: `0 0 ${s.size * 3}px ${s.size}px ${s.color}80`,
      }}
      initial={{ opacity: 0, scale: 0 }}
      animate={{
        opacity: [0, 1, 0.6, 1, 0],
        scale: [0, 1.5, 0.8, 1.2, 0],
      }}
      transition={{
        delay: s.delay,
        duration: s.duration,
        repeat: 1,
        repeatType: "mirror",
      }}
    />
  )
}

/* ────────────────────────────────────────────────────────────
 * Cracker Burst (side bursts like real Diwali crackers)
 * ──────────────────────────────────────────────────────────── */
interface CrackerData {
  id: number
  x: number
  y: number
  delay: number
  trails: Array<{
    angle: number
    length: number
    color: string
    width: number
  }>
}

function CrackerBurst({ c }: { c: CrackerData }) {
  return (
    <motion.div
      className="absolute"
      style={{ left: `${c.x}%`, top: `${c.y}%` }}
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 0] }}
      transition={{ delay: c.delay, duration: 1.8 }}
    >
      {c.trails.map((t, i) => (
          <motion.div
            key={i}
            className="absolute origin-left"
            style={{
              width: t.length,
              height: t.width,
              background: `linear-gradient(90deg, ${t.color}, transparent)`,
              borderRadius: t.width,
              transformOrigin: "0 50%",
              rotate: `${t.angle}deg`,
            }}
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{ scaleX: [0, 1, 0.5], opacity: [0, 1, 0] }}
            transition={{
              delay: c.delay + 0.05 * i,
              duration: 0.8,
              ease: "easeOut",
            }}
          />
      ))}
    </motion.div>
  )
}

/* ────────────────────────────────────────────────────────────
 * Falling confetti
 * ──────────────────────────────────────────────────────────── */
function FallingConfetti() {
  const [confettiConfig] = useState(() => ({
    targetY: typeof window !== "undefined" ? window.innerHeight + 40 : 900,
    pieces: Array.from({ length: 40 }, (_, i) => ({
      id: i,
      x: rand(0, 100),
      delay: rand(0.5, 4),
      duration: rand(2.5, 5),
      size: rand(4, 10),
      color: FESTIVE_PALETTE[randInt(0, FESTIVE_PALETTE.length)],
      rotateEnd: rand(-360, 360),
      drift: rand(-30, 30),
    })),
  }))

  return (
    <>
      {confettiConfig.pieces.map((p) => (
        <motion.div
          key={p.id}
          className="absolute"
          style={{
            left: `${p.x}%`,
            top: -20,
            width: p.size,
            height: p.size * 0.6,
            background: p.color,
            borderRadius: 1,
          }}
          initial={{ y: -20, x: 0, rotate: 0, opacity: 0 }}
          animate={{
            y: confettiConfig.targetY,
            x: p.drift,
            rotate: p.rotateEnd,
            opacity: [0, 1, 1, 0.5, 0],
          }}
          transition={{
            delay: p.delay,
            duration: p.duration,
            ease: "easeIn",
          }}
        />
      ))}
    </>
  )
}

function shouldShowLaunchSplash(): boolean {
  if (typeof window === "undefined") return false
  const seenKey = `astalakshimi_launch_splash_${LAUNCH_DATE}`
  if (sessionStorage.getItem(seenKey)) return false

  const today = new Date()
  const [year, month, day] = LAUNCH_DATE.split("-").map(Number)
  const launchDate = new Date(year, month - 1, day)
  const diffDays = (today.getTime() - launchDate.getTime()) / (1000 * 60 * 60 * 24)
  return diffDays >= 0 && diffDays < 3
}

function createFireworks(): FireworkData[] {
  return Array.from({ length: FIREWORK_COUNT }, (_, i) => ({
    id: i,
    x: rand(8, 92),
    y: rand(8, 55),
    delay: rand(0.2, 5.5),
    color: GOLD_PALETTE[randInt(0, GOLD_PALETTE.length)],
    particles: Array.from({ length: randInt(10, 18) }, () => ({
      angle: rand(0, 360),
      distance: rand(30, 120),
      size: rand(2, 5),
      color: FESTIVE_PALETTE[randInt(0, FESTIVE_PALETTE.length)],
      duration: rand(0.8, 1.6),
    })),
  }))
}

function createSparkles(): SparkleData[] {
  return Array.from({ length: SPARKLE_COUNT }, (_, i) => ({
    id: i,
    x: rand(2, 98),
    y: rand(2, 98),
    size: rand(1, 4),
    color: SPARKLE_COLORS[randInt(0, SPARKLE_COLORS.length)],
    delay: rand(0, 6),
    duration: rand(0.6, 1.5),
  }))
}

function createCrackers(): CrackerData[] {
  return Array.from({ length: CRACKER_BURST_COUNT }, (_, i) => ({
    id: i,
    x: rand(5, 95),
    y: rand(20, 80),
    delay: rand(0.5, 5),
    trails: Array.from({ length: randInt(6, 14) }, () => ({
      angle: rand(0, 360),
      length: rand(20, 80),
      color: FESTIVE_PALETTE[randInt(0, FESTIVE_PALETTE.length)],
      width: rand(1.5, 3),
    })),
  }))
}

/* ────────────────────────────────────────────────────────────
 * Main Splash Component
 * ──────────────────────────────────────────────────────────── */
export function LaunchSplash() {
  const [showSplash] = useState(shouldShowLaunchSplash)
  const [canSkip, setCanSkip] = useState(false)
  const [dismissed, setDismissed] = useState(() => !shouldShowLaunchSplash())
  const [fireworks] = useState(createFireworks)
  const [sparkles] = useState(createSparkles)
  const [crackers] = useState(createCrackers)

  // Mark seen in sessionStorage, lock scroll, and set dismiss timers
  useEffect(() => {
    if (!showSplash || dismissed) return

    sessionStorage.setItem(`astalakshimi_launch_splash_${LAUNCH_DATE}`, "1")
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    const skipTimer = setTimeout(() => setCanSkip(true), SKIP_AFTER_MS)
    const autoTimer = setTimeout(() => setDismissed(true), SPLASH_DURATION_MS)
    return () => {
      document.body.style.overflow = previousOverflow
      clearTimeout(skipTimer)
      clearTimeout(autoTimer)
    }
  }, [showSplash, dismissed])

  const handleSkip = useCallback(() => {
    if (canSkip) setDismissed(true)
  }, [canSkip])

  useEffect(() => {
    if (!showSplash || dismissed || !canSkip) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDismissed(true)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [showSplash, dismissed, canSkip])

  return (
    <AnimatePresence>
      {showSplash && !dismissed && (
        <motion.div
          key="launch-splash"
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden"
          style={{
            background:
              "radial-gradient(ellipse at 50% 30%, #2a1008 0%, #1a0608 40%, #0a0204 100%)",
          }}
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.8, ease: "easeInOut" }}
          onClick={handleSkip}
        >
          {/* ── Fireworks layer ── */}
          <div className="pointer-events-none absolute inset-0">
            {fireworks.map((fw) => (
              <Firework key={fw.id} fw={fw} />
            ))}
          </div>

          {/* ── Cracker bursts ── */}
          <div className="pointer-events-none absolute inset-0">
            {crackers.map((c) => (
              <CrackerBurst key={c.id} c={c} />
            ))}
          </div>

          {/* ── Sparkles ── */}
          <div className="pointer-events-none absolute inset-0">
            {sparkles.map((s) => (
              <Sparkle key={s.id} s={s} />
            ))}
          </div>

          {/* ── Confetti ── */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <FallingConfetti />
          </div>

          {/* ── Ambient glow ── */}
          <motion.div
            className="pointer-events-none absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.3, 0.15, 0.25, 0.1] }}
            transition={{ duration: 6, ease: "easeInOut" }}
            style={{
              background:
                "radial-gradient(circle at 50% 40%, rgba(232,200,74,0.15), transparent 70%)",
            }}
          />

          {/* ── Central content ── */}
          <div className="relative z-10 flex flex-col items-center px-6 text-center">
            {/* Logo mark */}
            <motion.div
              initial={{ scale: 0, opacity: 0, rotate: -180 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              transition={{ delay: 0.3, duration: 1, type: "spring", bounce: 0.4 }}
              className="relative mb-6"
            >
              <div
                className="h-24 w-24 rounded-full border-2 border-secondary/60 shadow-2xl overflow-hidden sm:h-28 sm:w-28"
                style={{
                  boxShadow:
                    "0 0 40px rgba(184,144,31,0.4), 0 0 80px rgba(184,144,31,0.2)",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/logo-lakshmi.png"
                  alt=""
                  className="h-full w-full object-cover"
                />
              </div>
              {/* Glowing ring */}
              <motion.div
                className="absolute -inset-3 rounded-full border border-secondary/30"
                animate={{ scale: [1, 1.15, 1], opacity: [0.5, 0, 0.5] }}
                transition={{ duration: 2, repeat: Infinity }}
              />
              <motion.div
                className="absolute -inset-6 rounded-full border border-secondary/15"
                animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0, 0.3] }}
                transition={{ duration: 2.5, repeat: Infinity, delay: 0.3 }}
              />
            </motion.div>

            {/* "We Are Live" */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.8, duration: 0.8 }}
            >
              <p
                className="mb-2 text-[11px] font-bold tracking-[0.4em] uppercase sm:text-xs"
                style={{ color: "#b8901f" }}
              >
                ✦ 11 November 2026 ✦
              </p>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 40, scale: 0.8 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: 1.1, duration: 0.9, type: "spring" }}
              className="font-serif text-4xl font-bold tracking-tight text-white sm:text-5xl md:text-6xl"
              style={{
                textShadow:
                  "0 0 40px rgba(232,200,74,0.3), 0 2px 20px rgba(0,0,0,0.5)",
              }}
            >
              We Are{" "}
              <span
                style={{
                  background: "linear-gradient(135deg, #e8c84a, #ffd700, #b8901f)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  backgroundClip: "text",
                }}
              >
                Live!
              </span>
            </motion.h1>

            {/* Wordmark */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.6, duration: 0.7 }}
              className="mt-4"
            >
              <span
                role="img"
                aria-label="Sri Ashtalakshmi Matrimony"
                className="inline-block h-10 w-[200px] sm:h-12 sm:w-[240px]"
                style={{
                  backgroundColor: "#e8c84a",
                  WebkitMaskImage: "url(/images/logo_123.png)",
                  WebkitMaskSize: "contain",
                  WebkitMaskRepeat: "no-repeat",
                  WebkitMaskPosition: "center",
                  maskImage: "url(/images/logo_123.png)",
                  maskSize: "contain",
                  maskRepeat: "no-repeat",
                  maskPosition: "center",
                }}
              />
            </motion.div>

            {/* Divider */}
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ delay: 2.0, duration: 0.8 }}
              className="mx-auto mt-6 flex items-center gap-3"
            >
              <div
                className="h-px w-16 sm:w-24"
                style={{
                  background:
                    "linear-gradient(90deg, transparent, #b8901f)",
                }}
              />
              <span style={{ color: "#e8c84a", fontSize: 14 }}>✦</span>
              <div
                className="h-px w-16 sm:w-24"
                style={{
                  background:
                    "linear-gradient(90deg, #b8901f, transparent)",
                }}
              />
            </motion.div>

            {/* Silver plan announcement */}
            <motion.div
              initial={{ opacity: 0, y: 30, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: 2.5, duration: 0.8, type: "spring" }}
              className="mt-6 rounded-2xl border px-6 py-4 sm:px-10 sm:py-5"
              style={{
                borderColor: "rgba(184,144,31,0.4)",
                background:
                  "linear-gradient(135deg, rgba(184,144,31,0.12), rgba(26,14,8,0.8))",
                boxShadow: "0 0 40px rgba(184,144,31,0.15)",
              }}
            >
              <motion.p
                className="text-xs font-bold tracking-[0.3em] uppercase sm:text-sm"
                style={{ color: "#e8c84a" }}
                animate={{
                  textShadow: [
                    "0 0 10px rgba(232,200,74,0)",
                    "0 0 20px rgba(232,200,74,0.5)",
                    "0 0 10px rgba(232,200,74,0)",
                  ],
                }}
                transition={{ duration: 2, repeat: Infinity }}
              >
                🎉 Launch Celebration 🎉
              </motion.p>
              <p className="mt-2 font-serif text-2xl font-bold text-white sm:text-3xl">
                Silver Plan{" "}
                <span
                  style={{
                    background:
                      "linear-gradient(135deg, #4ade80, #22c55e, #16a34a)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                    backgroundClip: "text",
                  }}
                >
                  FREE
                </span>{" "}
                for All!
              </p>
              <p className="mt-1.5 text-sm text-white/60 sm:text-base">
                3 months of premium matchmaking — on us
              </p>
            </motion.div>

            {/* Subtitle */}
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 3.5, duration: 1 }}
              className="mt-5 max-w-md text-sm leading-relaxed text-white/50"
            >
              Pan-India matchmaking for every community and mother tongue
            </motion.p>

            {/* Skip hint */}
            <motion.button
              type="button"
              onClick={handleSkip}
              initial={{ opacity: 0 }}
              animate={{ opacity: canSkip ? 0.7 : 0 }}
              transition={{ duration: 0.5 }}
              disabled={!canSkip}
              className="mt-8 text-xs text-white/40 cursor-pointer select-none hover:text-white/70 focus:outline-none"
            >
              {canSkip ? "Tap anywhere to continue →" : ""}
            </motion.button>
          </div>

          {/* ── Bottom gradient for smooth exit ── */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/40 to-transparent" />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

