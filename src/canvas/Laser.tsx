import { useEffect, useRef } from 'react'

const LASTS = 900

/** A trail that fades, for pointing while presenting. Nothing is added to the drawing. */
export function Laser() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    let trail: { x: number; y: number; at: number; start: boolean }[] = []
    let pointer: number | null = null
    let frame = 0

    const paint = () => {
      const dpr = window.devicePixelRatio || 1
      canvas.width = canvas.clientWidth * dpr
      canvas.height = canvas.clientHeight * dpr
      const ctx = canvas.getContext('2d')!
      ctx.scale(dpr, dpr)
      ctx.strokeStyle = getComputedStyle(canvas).getPropertyValue('--color-danger').trim()
      ctx.lineCap = 'round'
      const now = performance.now()
      trail = trail.filter((p) => now - p.at < LASTS)
      for (let i = 1; i < trail.length; i++) {
        if (trail[i].start) continue
        const left = 1 - (now - trail[i].at) / LASTS
        ctx.globalAlpha = left
        ctx.lineWidth = 2 + 4 * left
        ctx.beginPath()
        ctx.moveTo(trail[i - 1].x, trail[i - 1].y)
        ctx.lineTo(trail[i].x, trail[i].y)
        ctx.stroke()
      }
      if (trail.length) frame = requestAnimationFrame(paint)
    }

    const add = (event: PointerEvent, start: boolean) => {
      const box = canvas.getBoundingClientRect()
      trail.push({ x: event.clientX - box.left, y: event.clientY - box.top, at: performance.now(), start })
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(paint)
    }
    const down = (event: PointerEvent) => {
      // Only on the board or the slide, so that buttons stay buttons
      if (event.button !== 0 || !(event.target as Element).matches('.canvas, .presentation img')) return
      pointer = event.pointerId
      add(event, true)
    }
    const move = (event: PointerEvent) => event.pointerId === pointer && add(event, false)
    const up = (event: PointerEvent) => event.pointerId === pointer && (pointer = null)

    window.addEventListener('pointerdown', down, true)
    window.addEventListener('pointermove', move, true)
    window.addEventListener('pointerup', up, true)
    window.addEventListener('pointercancel', up, true)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('pointermove', move, true)
      window.removeEventListener('pointerup', up, true)
      window.removeEventListener('pointercancel', up, true)
    }
  }, [])

  return <canvas ref={ref} className="laser" aria-hidden="true" />
}
