import { Children, type ReactNode } from "react"

import { cn } from "@/utils/cn"
import styles from "./index.module.css"

interface TextLoopProps {
  children: ReactNode
  interval?: number
  preset?: "roll-up" | "roll-down" | "fade"
  transitionDuration?: number
  className?: string
}

export function TextLoop({
  children,
  interval = 2500,
  preset = "roll-up",
  transitionDuration = 0.3,
  className,
}: TextLoopProps) {
  const items = Children.toArray(children)
  if (!items.length) return null
  if (items.length === 1) return <div className={className}>{items}</div>

  const slot = 100 / items.length
  const transition = Math.min(transitionDuration * 1000, interval / 2)
  const edge = (slot * transition) / interval
  const name = `text-loop-${items.length}-${String(edge).replace(".", "-")}`

  return (
    <div className={cn(styles.loop, className)} data-preset={preset}>
      <style>{`
        @keyframes ${name} {
          0% { visibility: hidden; opacity: 0; transform: translateY(var(--offset)) }
          ${edge}%, ${slot - edge}% { visibility: visible; opacity: 1; transform: translateY(0) }
          ${slot}%, 100% { visibility: hidden; opacity: 0; transform: translateY(calc(-1 * var(--offset))) }
        }
      `}</style>
      {Children.map(items, (child, index) => (
        <div
          style={{
            animationName: name,
            animationDuration: `${interval * items.length}ms`,
            animationDelay: `${index * interval - transition}ms`,
          }}
        >
          {child}
        </div>
      ))}
    </div>
  )
}
