export const EDITORIAL_EASE = [0.22, 1, 0.36, 1]

export function isMotionDomAvailable() {
  return (
    typeof window !== 'undefined' &&
    typeof SVGElement !== 'undefined' &&
    typeof HTMLElement !== 'undefined'
  )
}
