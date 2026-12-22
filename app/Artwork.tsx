import { useEffect, useRef } from 'react'

export default function Artwork() {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const video = ref.current!
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => {
      if (motion.matches || document.hidden) video.pause()
      else void video.play().catch(() => {})
    }
    update()
    motion.addEventListener('change', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      motion.removeEventListener('change', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  return (
    <video
      ref={ref}
      aria-hidden="true"
      muted
      playsInline
      loop
      preload="none"
      poster="/research.jpg"
      src="/research.mp4"
    />
  )
}
