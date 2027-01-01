import { useEffect, useState } from 'react'

/** A hora do PC (0 a 23), que muda sozinha enquanto a app está aberta. */
export function useHora(on = true): number {
  const [h, setH] = useState(() => new Date().getHours())
  useEffect(() => {
    if (!on) return
    const look = (): void => setH(new Date().getHours())
    look()
    const t = window.setInterval(look, 60_000)
    return () => window.clearInterval(t)
  }, [on])
  return h
}
