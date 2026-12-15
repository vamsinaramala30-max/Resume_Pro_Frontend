const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(', ')

export function getFocusableElements(container) {
  if (!container || typeof container.querySelectorAll !== 'function') return []
  return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter((el) => {
    if (el.getAttribute('aria-hidden') === 'true') return false
    if (typeof el.hasAttribute === 'function' && el.hasAttribute('disabled')) return false
    return true
  })
}

export function trapFocusOnKeyDown(event, container, activeElement) {
  if (!event || event.key !== 'Tab' || !container) return false

  const focusables = getFocusableElements(container)
  if (focusables.length === 0) {
    event.preventDefault()
    container.focus?.()
    return true
  }

  const first = focusables[0]
  const last = focusables[focusables.length - 1]
  const current = activeElement

  if (event.shiftKey) {
    if (current === first || current === container || !focusables.includes(current)) {
      event.preventDefault()
      last.focus?.()
      return true
    }
    return false
  }

  if (current === last || !focusables.includes(current)) {
    event.preventDefault()
    first.focus?.()
    return true
  }

  return false
}
