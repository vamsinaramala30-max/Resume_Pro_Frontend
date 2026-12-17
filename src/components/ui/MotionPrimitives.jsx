import {
  Children,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { EDITORIAL_EASE, isMotionDomAvailable } from '../../lib/motionConfig.js'
import { notifySectionChange } from '../../lib/navigation.js'
import { cn } from './Button.jsx'

/**
 * Top hairline reading / page scroll progress indicator driven by GPU transform.
 */
export function ScrollProgressRule({ className = '' }) {
  const shouldReduceMotion = useReducedMotion()
  const canMotion = isMotionDomAvailable() && !shouldReduceMotion
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  })

  if (!canMotion) return null

  return (
    <motion.div
      aria-hidden="true"
      className={cn(
        'pointer-events-none fixed top-16 inset-x-0 z-40 h-[2px] origin-left bg-primary/80',
        className,
      )}
      style={{ scaleX }}
    />
  )
}

/**
 * Scroll-triggered reveal using transform and opacity only.
 */
export function EditorialReveal({
  children,
  className = '',
  delay = 0,
  y = 14,
  once = true,
}) {
  const shouldReduceMotion = useReducedMotion()
  const canMotion = isMotionDomAvailable() && !shouldReduceMotion
  if (!canMotion) {
    return <div className={className}>{children}</div>
  }

  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once, amount: 0.12 }}
      transition={{ duration: 0.36, ease: EDITORIAL_EASE, delay }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

const staggerContainerVariants = {
  hidden: {},
  visible: (stagger = 0.05) => ({
    transition: {
      staggerChildren: stagger,
    },
  }),
}

const staggerItemVariants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.34, ease: EDITORIAL_EASE },
  },
}

/**
 * Container that staggers child StaggerItem cards sequentially when entering viewport.
 */
export function StaggerGrid({
  children,
  className = '',
  stagger = 0.05,
  once = true,
  ...props
}) {
  const shouldReduceMotion = useReducedMotion()
  const canMotion = isMotionDomAvailable() && !shouldReduceMotion
  if (!canMotion) {
    return (
      <div className={className} {...props}>
        {children}
      </div>
    )
  }

  return (
    <motion.div
      variants={staggerContainerVariants}
      custom={stagger}
      initial="hidden"
      whileInView="visible"
      viewport={{ once, amount: 0.08 }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  )
}

export function StaggerItem({ children, className = '', ...props }) {
  const shouldReduceMotion = useReducedMotion()
  const canMotion = isMotionDomAvailable() && !shouldReduceMotion
  if (!canMotion) {
    return (
      <div className={className} {...props}>
        {children}
      </div>
    )
  }

  return (
    <motion.div variants={staggerItemVariants} className={className} {...props}>
      {children}
    </motion.div>
  )
}

/**
 * Scroll-linked spread wrapper for multi-card decks (fans cards sequentially from stacked origin on scroll).
 */
export function ScrollSpreadDeck({
  cards,
  activeIndex = 0,
  onSelectCard,
  className = '',
}) {
  const shouldReduceMotion = useReducedMotion()
  const canMotion = isMotionDomAvailable() && !shouldReduceMotion
  const deckRef = useRef(null)
  const [isDesktopSpread, setIsDesktopSpread] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined
    const mq = window.matchMedia('(min-width: 768px)')
    const sync = () => setIsDesktopSpread(mq.matches)
    sync()
    mq.addEventListener?.('change', sync)
    return () => mq.removeEventListener?.('change', sync)
  }, [])

  const { scrollYProgress } = useScroll({
    target: deckRef,
    offset: ['start 0.92', 'center 0.58'],
  })

  // Spread factors run 0 -> 1 as section scrolls into center viewport (desktop/tablet md+ only)
  // Keep horizontal spread within gutter so neighboring cards never overlap or ghost each other
  const leftSpreadX = useTransform(scrollYProgress, [0, 1], [10, 0])
  const rightSpreadX = useTransform(scrollYProgress, [0, 1], [-10, 0])
  const sideSpreadY = useTransform(scrollYProgress, [0, 1], [10, 0])
  const leftRotate = useTransform(scrollYProgress, [0, 1], [-1.2, 0])
  const rightRotate = useTransform(scrollYProgress, [0, 1], [1.2, 0])
  const sideScale = useTransform(scrollYProgress, [0, 1], [0.97, 1])
  const sideOpacity = useTransform(scrollYProgress, [0, 1], [1, 1])

  const safeCards = Array.isArray(cards) ? cards.slice(0, 3) : []
  const count = safeCards.length
  const safeActive = count > 0 ? Math.max(0, Math.min(count - 1, activeIndex)) : 0

  const stepCard = useCallback(
    (delta) => {
      if (count <= 1) return
      const next = (safeActive + delta + count) % count
      onSelectCard?.(next)
    },
    [count, onSelectCard, safeActive],
  )

  return (
    <div className={cn('space-y-5', className)}>
      <div
        ref={deckRef}
        style={{ perspective: 1400 }}
        className={cn(
          isDesktopSpread
            ? 'relative grid gap-4 md:grid-cols-3 md:gap-5 items-stretch'
            : 'relative grid grid-cols-1 pb-7',
        )}
      >
        {safeCards.map((card, idx) => {
          const isSelected = idx === safeActive
          const relOffset = count > 0 ? (idx - safeActive + count) % count : 0

          // Desktop: 3-column scroll-linked fan triptych (strictly non-overlapping)
          const desktopStyle =
            !canMotion
              ? { zIndex: isSelected ? 10 : 2 }
              : idx === 0
                ? { x: leftSpreadX, y: sideSpreadY, rotate: leftRotate, scale: sideScale, opacity: sideOpacity, zIndex: isSelected ? 10 : 2 }
                : idx === 2
                  ? { x: rightSpreadX, y: sideSpreadY, rotate: rightRotate, scale: sideScale, opacity: sideOpacity, zIndex: isSelected ? 10 : 2 }
                  : { zIndex: isSelected ? 10 : 3 }

          // Mobile: Opaque interactive layered card deck occupying same CSS grid area (zero text bleed/ghosting)
          const mobileStackProps =
            relOffset === 0
              ? {
                  y: 0,
                  scale: 1,
                  rotate: 0,
                  opacity: 1,
                }
              : relOffset === 1
                ? {
                    y: 10,
                    scale: 0.96,
                    rotate: 0,
                    opacity: 1,
                  }
                : {
                    y: 18,
                    scale: 0.92,
                    rotate: 0,
                    opacity: 1,
                  }

          const CardWrapper = canMotion ? motion.div : 'div'
          const wrapperMotionProps = !canMotion
            ? {}
            : isDesktopSpread
              ? {
                  style: desktopStyle,
                  whileHover: { y: -6, scale: 1.015 },
                  transition: { type: 'spring', stiffness: 320, damping: 28 },
                }
              : {
                  animate: mobileStackProps,
                  transition: { type: 'spring', stiffness: 310, damping: 28 },
                  ...(isSelected && count > 1
                    ? {
                        drag: 'x',
                        dragDirectionLock: true,
                        dragConstraints: { left: 0, right: 0 },
                        dragElastic: 0.25,
                        onDragEnd: (_, info) => {
                          if (info.offset.x < -40 || info.velocity.x < -260) {
                            stepCard(1)
                          } else if (info.offset.x > 40 || info.velocity.x > 260) {
                            stepCard(-1)
                          }
                        },
                      }
                    : {}),
                }

          const mobileStackStaticStyle = !isDesktopSpread
            ? {
                touchAction: 'pan-y',
                zIndex: isSelected ? 20 : Math.max(0, 15 - relOffset * 5),
                transform: !canMotion
                  ? `translateY(${relOffset * 10}px) scale(${1 - relOffset * 0.035})`
                  : undefined,
              }
            : undefined

          const isInteractiveMobileTop = isDesktopSpread || isSelected

          return (
            <CardWrapper
              key={card.key || idx}
              {...wrapperMotionProps}
              style={{
                ...(wrapperMotionProps.style || {}),
                ...(mobileStackStaticStyle || {}),
              }}
              onClick={isInteractiveMobileTop ? () => onSelectCard?.(idx) : undefined}
              role="button"
              tabIndex={isInteractiveMobileTop ? 0 : -1}
              aria-hidden={!isInteractiveMobileTop}
              aria-pressed={isSelected}
              onKeyDown={(e) => {
                if (!isInteractiveMobileTop) return
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelectCard?.(idx)
                } else if (e.key === 'ArrowRight') {
                  e.preventDefault()
                  stepCard(1)
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault()
                  stepCard(-1)
                }
              }}
              className={cn(
                'overflow-hidden rounded-2xl border bg-card p-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary select-none',
                isInteractiveMobileTop ? 'cursor-pointer' : 'pointer-events-none',
                !isDesktopSpread && 'col-start-1 row-start-1',
                isSelected
                  ? 'border-primary ring-1 ring-primary/25 shadow-card-hover'
                  : 'border-border shadow-card hover:border-primary/40',
              )}
            >
              <div className={cn(!isDesktopSpread && !isSelected && 'opacity-0 pointer-events-none select-none')}>
                {card.content}
              </div>
            </CardWrapper>
          )
        })}
      </div>

      {!isDesktopSpread && count > 1 && (
        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="font-mono text-[11px] text-muted tabular-nums">
            Swipe stack · {safeActive + 1} / {count}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => stepCard(-1)}
              aria-label="Previous preset card"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-surface-hover cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => stepCard(1)}
              aria-label="Next preset card"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-surface-hover cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Responsive horizontal carousel with touch swipe, desktop drag, keyboard arrow nav, and slide dots.
 */
export function InteractiveCarousel({
  children,
  ariaLabel = 'Items carousel',
  gap = 16,
  desktopCols = 3,
  tabletCols = 2,
  mobileCols = 1,
  className = '',
  controlsClassName = '',
}) {
  const shouldReduceMotion = useReducedMotion()
  const canMotion = isMotionDomAvailable() && !shouldReduceMotion
  const items = useMemo(() => Children.toArray(children), [children])
  const viewportRef = useRef(null)
  const [containerWidth, setContainerWidth] = useState(0)
  const [visibleCount, setVisibleCount] = useState(mobileCols)
  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => {
    const el = viewportRef.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined

    const updateLayout = () => {
      const w = el.clientWidth
      if (!w) return
      setContainerWidth(w)
      if (w >= 1024) setVisibleCount(desktopCols)
      else if (w >= 640) setVisibleCount(tabletCols)
      else setVisibleCount(mobileCols)
    }

    updateLayout()
    const ro = new ResizeObserver(updateLayout)
    ro.observe(el)
    return () => ro.disconnect()
  }, [desktopCols, tabletCols, mobileCols])

  const maxIndex = Math.max(0, items.length - visibleCount)
  const clampedIndex = Math.min(activeIndex, maxIndex)

  useEffect(() => {
    setActiveIndex((prev) => Math.min(prev, maxIndex))
  }, [maxIndex])

  const slideWidth =
    containerWidth > 0
      ? Math.max(0, (containerWidth - gap * Math.max(0, visibleCount - 1)) / visibleCount)
      : 0
  const stepPx = slideWidth > 0 ? slideWidth + gap : 0
  const translateX = -(clampedIndex * stepPx)

  const goTo = useCallback(
    (next) => {
      setActiveIndex(Math.max(0, Math.min(maxIndex, next)))
    },
    [maxIndex],
  )

  const handleDragEnd = (_, info) => {
    if (shouldReduceMotion) return
    const velocity = info.velocity.x
    const offset = info.offset.x
    if (velocity < -260 || offset < -48) {
      goTo(clampedIndex + 1)
    } else if (velocity > 260 || offset > 48) {
      goTo(clampedIndex - 1)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      goTo(clampedIndex + 1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      goTo(clampedIndex - 1)
    } else if (e.key === 'Home') {
      e.preventDefault()
      goTo(0)
    } else if (e.key === 'End') {
      e.preventDefault()
      goTo(maxIndex)
    }
  }

  const pageDots = Array.from({ length: maxIndex + 1 }, (_, i) => i)

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className={cn('space-y-4 outline-none focus-visible:ring-2 focus-visible:ring-primary/60 rounded-xl', className)}
    >
      <div
        ref={viewportRef}
        className="overflow-hidden"
        style={{ touchAction: 'pan-y' }}
      >
        {canMotion ? (
          <motion.div
            className="flex items-stretch cursor-grab active:cursor-grabbing"
            style={{ gap: `${gap}px`, touchAction: 'pan-y' }}
            drag={maxIndex === 0 ? false : 'x'}
            dragDirectionLock
            dragElastic={0.14}
            dragConstraints={{
              left: Math.min(0, -(maxIndex * stepPx) - 24),
              right: 24,
            }}
            onDragEnd={handleDragEnd}
            animate={{ x: slideWidth > 0 ? translateX : 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 34, mass: 0.9 }}
          >
            {items.map((child, idx) => {
              const isHiddenSlide = idx < clampedIndex || idx >= clampedIndex + visibleCount
              return (
                <div
                  key={idx}
                  style={{
                    ...(slideWidth > 0 ? { width: `${slideWidth}px`, flexShrink: 0 } : { width: '100%', flexShrink: 0 }),
                    minWidth: 0,
                    zIndex: isHiddenSlide ? 0 : 2,
                  }}
                  aria-hidden={isHiddenSlide}
                  className={cn('select-none overflow-hidden', isHiddenSlide && 'pointer-events-none')}
                >
                  {child}
                </div>
              )
            })}
          </motion.div>
        ) : (
          <div
            className="flex items-stretch transition-transform duration-200"
            style={{
              gap: `${gap}px`,
              transform: slideWidth > 0 ? `translateX(${translateX}px)` : undefined,
            }}
          >
            {items.map((child, idx) => {
              const isHiddenSlide = idx < clampedIndex || idx >= clampedIndex + visibleCount
              return (
                <div
                  key={idx}
                  style={{
                    ...(slideWidth > 0 ? { width: `${slideWidth}px`, flexShrink: 0 } : { width: '100%', flexShrink: 0 }),
                    minWidth: 0,
                    zIndex: isHiddenSlide ? 0 : 2,
                  }}
                  aria-hidden={isHiddenSlide}
                  className={cn('overflow-hidden', isHiddenSlide && 'pointer-events-none')}
                >
                  {child}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {maxIndex > 0 && (
        <div className={cn('flex items-center justify-between gap-4 pt-1', controlsClassName)}>
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Slide controls">
            {pageDots.map((dot) => {
              const active = dot === clampedIndex
              return (
                <button
                  key={dot}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Show slide group ${dot + 1} of ${maxIndex + 1}`}
                  onClick={() => goTo(dot)}
                  className={cn(
                    'h-2 rounded-full transition-[width,background-color] duration-200 cursor-pointer',
                    active ? 'w-6 bg-primary' : 'w-2 bg-border hover:bg-muted',
                  )}
                />
              )
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[11px] text-muted tabular-nums mr-1">
              {clampedIndex + 1} / {maxIndex + 1}
            </span>
            <button
              type="button"
              onClick={() => goTo(clampedIndex - 1)}
              disabled={clampedIndex <= 0}
              aria-label="Previous items"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-surface-hover disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => goTo(clampedIndex + 1)}
              disabled={clampedIndex >= maxIndex}
              aria-label="Next items"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-surface-hover disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Segmented tab switcher with scoped Framer Motion layoutId background pill.
 */
export function SegmentedTabs({
  tabs,
  value,
  onChange,
  ariaLabel = 'Options',
  className = '',
  tabClassName = '',
}) {
  const groupId = useId()
  const shouldReduceMotion = useReducedMotion()
  const canMotion = isMotionDomAvailable() && !shouldReduceMotion

  return (
    <LayoutGroup id={`seg-${groupId}`}>
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={cn(
          'inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-surface p-1',
          className,
        )}
      >
        {tabs.map((tab) => {
          const active = tab.id === value
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                notifySectionChange({ source: 'segmented-tabs', id: tab.id })
                onChange?.(tab.id)
              }}
              className={cn(
                'relative inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-primary',
                active ? 'text-primary-foreground' : 'text-muted hover:text-foreground',
                tabClassName,
              )}
            >
              {active &&
                (canMotion ? (
                  <motion.span
                    layoutId="segmented-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-primary shadow-sm"
                  />
                ) : (
                  <span className="absolute inset-0 rounded-lg bg-primary shadow-sm" />
                ))}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                {Icon ? <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
                <span>{tab.label}</span>
              </span>
            </button>
          )
        })}
      </div>
    </LayoutGroup>
  )
}

/**
 * Expandable editorial FAQ / detail row with smooth height and chevron transition.
 */
export function AccordionItem({
  question,
  answer,
  isOpen,
  onToggle,
  index,
}) {
  const shouldReduceMotion = useReducedMotion()
  const canMotion = isMotionDomAvailable() && !shouldReduceMotion
  const contentId = useId()

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden transition-colors hover:border-primary/35">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={contentId}
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-4 p-5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
      >
        <div className="flex items-baseline gap-3 min-w-0">
          {typeof index === 'number' && (
            <span className="font-mono text-xs text-primary-text tabular-nums shrink-0">
              {String(index + 1).padStart(2, '0')}
            </span>
          )}
          <span className="text-base font-medium text-foreground">{question}</span>
        </div>
        <span
          className={cn(
            'text-muted shrink-0 transition-transform duration-200',
            isOpen && 'rotate-180',
          )}
          aria-hidden="true"
        >
          <ChevronDown className="h-4 w-4" />
        </span>
      </button>

      {canMotion ? (
        <AnimatePresence initial={false}>
          {isOpen && (
            <motion.div
              id={contentId}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{
                height: { duration: 0.24, ease: EDITORIAL_EASE },
                opacity: { duration: 0.18 },
              }}
              className="overflow-hidden"
            >
              <div className="px-5 pb-4 pt-3 text-sm text-muted leading-relaxed border-t border-border/60">
                {answer}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      ) : (
        isOpen && (
          <div id={contentId} className="px-5 pb-4 pt-3 text-sm text-muted leading-relaxed border-t border-border/60">
            {answer}
          </div>
        )
      )}
    </div>
  )
}

/**
 * Cursor-responsive subtle depth tilt surface restricted to fine pointers via MotionValues (zero re-renders).
 */
export function SpatialTiltSurface({
  children,
  className = '',
  maxTilt = 2.4,
  glare = true,
}) {
  const shouldReduceMotion = useReducedMotion()
  const [finePointer, setFinePointer] = useState(false)
  const cardRef = useRef(null)

  const pointerX = useMotionValue(0.5)
  const pointerY = useMotionValue(0.5)

  const rotateX = useSpring(
    useTransform(pointerY, [0, 1], [maxTilt, -maxTilt]),
    { stiffness: 220, damping: 24, mass: 0.6 },
  )
  const rotateY = useSpring(
    useTransform(pointerX, [0, 1], [-maxTilt, maxTilt]),
    { stiffness: 220, damping: 24, mass: 0.6 },
  )

  const lightX = useTransform(pointerX, [0, 1], ['0%', '100%'])
  const lightY = useTransform(pointerY, [0, 1], ['0%', '100%'])
  const lightBackground = useMotionTemplate`radial-gradient(420px circle at ${lightX} ${lightY}, rgba(138, 94, 20, 0.085), transparent 68%)`

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined
    const mq = window.matchMedia('(pointer: fine)')
    const sync = () => setFinePointer(mq.matches)
    sync()
    mq.addEventListener?.('change', sync)
    return () => mq.removeEventListener?.('change', sync)
  }, [])

  const canTilt = isMotionDomAvailable() && !shouldReduceMotion && finePointer

  const handlePointerMove = useCallback(
    (e) => {
      if (!canTilt) return
      const el = cardRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
      const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
      pointerX.set(nx)
      pointerY.set(ny)
    },
    [canTilt, pointerX, pointerY],
  )

  const handlePointerLeave = useCallback(() => {
    pointerX.set(0.5)
    pointerY.set(0.5)
  }, [pointerX, pointerY])

  if (!canTilt) {
    return <div className={className}>{children}</div>
  }

  return (
    <motion.div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{
        rotateX,
        rotateY,
        transformPerspective: 1100,
        transformStyle: 'preserve-3d',
      }}
      className={cn('relative will-change-transform', className)}
    >
      {children}
      {glare && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] z-20 transition-opacity duration-200"
          style={{ background: lightBackground }}
        />
      )}
    </motion.div>
  )
}

/**
 * Floating contextual action bar anchored smoothly when scrolled into context.
 */
export function FloatingContextDock({
  visible,
  children,
  ariaLabel = 'Quick actions toolbar',
  className = '',
}) {
  const shouldReduceMotion = useReducedMotion()
  const canMotion = isMotionDomAvailable() && !shouldReduceMotion
  const dockClasses = cn(
    'print-hide fixed bottom-4 left-3 right-[4.75rem] sm:right-auto sm:left-1/2 sm:-translate-x-1/2 z-40 max-w-full overflow-x-auto no-scrollbar rounded-xl border border-border bg-card/95 backdrop-blur-md shadow-card-hover px-2 sm:px-3 py-1.5 sm:py-2',
    className,
  )

  if (!canMotion) {
    if (!visible) return null
    return (
      <div role="region" aria-label={ariaLabel} className={dockClasses}>
        {children}
      </div>
    )
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="region"
          aria-label={ariaLabel}
          initial={{ opacity: 0, y: 14, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.98 }}
          transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
          className={dockClasses}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/**
 * Wide-viewport chapter rail + compact mobile/tablet floating chapter scrubber.
 */
export function FloatingSectionRail({ sections = [], className = '' }) {
  const shouldReduceMotion = useReducedMotion()
  const canMotion = isMotionDomAvailable() && !shouldReduceMotion
  const [activeId, setActiveId] = useState(sections[0]?.id || '')
  const [hoveredId, setHoveredId] = useState('')
  const [showMobilePill, setShowMobilePill] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
      return undefined
    }
    const elements = sections
      .map((s) => document.getElementById(s.id))
      .filter(Boolean)
    if (elements.length === 0) return undefined

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]?.target?.id) {
          setActiveId(visible[0].target.id)
        }
      },
      { rootMargin: '-28% 0px -55% 0px', threshold: 0.01 },
    )

    for (const el of elements) {
      observer.observe(el)
    }

    return () => observer.disconnect()
  }, [sections])

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const syncScroll = () => {
      const next = window.scrollY > 360
      setShowMobilePill((prev) => (prev === next ? prev : next))
      if (!next) setDrawerOpen(false)
    }
    syncScroll()
    window.addEventListener('scroll', syncScroll, { passive: true })
    return () => window.removeEventListener('scroll', syncScroll)
  }, [])

  useEffect(() => {
    if (!drawerOpen) return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setDrawerOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [drawerOpen])

  const jumpTo = useCallback(
    (id) => {
      const target = document.getElementById(id)
      if (!target) return
      target.scrollIntoView({
        behavior: shouldReduceMotion ? 'auto' : 'smooth',
        block: 'start',
      })
      notifySectionChange({ source: 'section-rail', id })
      setActiveId(id)
      setDrawerOpen(false)
    },
    [shouldReduceMotion],
  )

  if (!sections.length) return null

  const activeIdx = Math.max(0, sections.findIndex((s) => s.id === activeId))
  const activeSec = sections[activeIdx] || sections[0]
  const drawerItems = sections.map((sec, idx) => {
    const isActive = sec.id === activeSec?.id
    return (
      <button
        key={sec.id}
        type="button"
        role="menuitem"
        onClick={() => jumpTo(sec.id)}
        className={cn(
          'w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs text-left min-h-[38px] transition-colors cursor-pointer',
          isActive
            ? 'bg-primary text-primary-foreground font-medium'
            : 'text-foreground hover:bg-surface-hover',
        )}
      >
        <span className="truncate">{sec.label}</span>
        <span className="font-mono text-[10px] opacity-80 tabular-nums">
          {String(idx + 1).padStart(2, '0')}
        </span>
      </button>
    )
  })

  return (
    <>
      <nav
        aria-label="Page sections"
        className={cn(
          'print-hide hidden min-[1460px]:flex fixed right-5 top-1/2 -translate-y-1/2 z-30 flex-col items-end gap-2',
          className,
        )}
      >
        {sections.map((sec) => {
          const isActive = activeId === sec.id
          const showLabel = isActive || hoveredId === sec.id
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => jumpTo(sec.id)}
              onMouseEnter={() => setHoveredId(sec.id)}
              onMouseLeave={() => setHoveredId('')}
              aria-label={`Jump to ${sec.label}`}
              aria-current={isActive ? 'true' : undefined}
              className="group flex items-center gap-2 py-0.5 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
            >
              <span
                className={cn(
                  'font-mono text-[10px] tracking-wide transition-opacity duration-150',
                  showLabel ? 'opacity-100' : 'opacity-0',
                  isActive ? 'text-primary-text font-medium' : 'text-muted',
                )}
              >
                {sec.label}
              </span>
              <span
                className={cn(
                  'block rounded-full transition-[width,height,background-color] duration-200',
                  isActive ? 'h-2.5 w-2.5 bg-primary' : 'h-1.5 w-1.5 bg-border group-hover:bg-muted',
                )}
              />
            </button>
          )
        })}
      </nav>

      {/* Mobile & Tablet Floating Chapter Scrubber (positioned bottom-left clear of right FAB) */}
      {showMobilePill && (
        <div className="print-hide min-[1460px]:hidden fixed bottom-4 left-3.5 sm:left-5 z-30 max-w-[calc(100vw-5.5rem)]">
          {canMotion ? (
            <AnimatePresence>
              {drawerOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  transition={{ duration: 0.16, ease: EDITORIAL_EASE }}
                  role="menu"
                  aria-label="Chapter index"
                  className="mb-2 w-52 max-h-[52dvh] overflow-y-auto overscroll-contain rounded-xl border border-border bg-card ring-1 ring-black/5 dark:ring-white/10 p-1.5 shadow-elevation-4"
                >
                  {drawerItems}
                </motion.div>
              )}
            </AnimatePresence>
          ) : (
            drawerOpen && (
              <div
                role="menu"
                aria-label="Chapter index"
                className="mb-2 w-52 max-h-[52dvh] overflow-y-auto overscroll-contain rounded-xl border border-border bg-card p-1.5 shadow-card-hover"
              >
                {drawerItems}
              </div>
            )
          )}

          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            aria-expanded={drawerOpen}
            aria-label="Jump to section"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-border bg-card/95 backdrop-blur-md px-3.5 py-2 text-xs font-medium text-foreground shadow-card-hover hover:border-primary/45 transition-colors cursor-pointer"
          >
            <span className="font-mono text-[11px] text-primary-text tabular-nums">
              {String(activeIdx + 1).padStart(2, '0')}
            </span>
            <span className="truncate max-w-[110px]">{activeSec?.label}</span>
            <ChevronDown
              className={cn('h-3.5 w-3.5 text-muted transition-transform duration-150', drawerOpen && 'rotate-180')}
              aria-hidden="true"
            />
          </button>
        </div>
      )}
    </>
  )
}

/**
 * Architectural registration ticks anchoring studio artifact containers.
 */
export function RegistrationCorners({ className = '' }) {
  return (
    <div aria-hidden="true" className={cn('pointer-events-none absolute inset-0', className)}>
      <span className="absolute -top-1.5 -left-1.5 font-mono text-[10px] leading-none text-primary/55 select-none">+</span>
      <span className="absolute -top-1.5 -right-1.5 font-mono text-[10px] leading-none text-primary/55 select-none">+</span>
      <span className="absolute -bottom-1.5 -left-1.5 font-mono text-[10px] leading-none text-primary/55 select-none">+</span>
      <span className="absolute -bottom-1.5 -right-1.5 font-mono text-[10px] leading-none text-primary/55 select-none">+</span>
    </div>
  )
}

/**
 * Architectural hairline seam that draws across viewport entry with folio notation.
 */
export function ScrollHairlineRule({ label = '', meta = '', className = '' }) {
  const shouldReduceMotion = useReducedMotion()
  const canMotion = isMotionDomAvailable() && !shouldReduceMotion

  return (
    <div className={cn('flex items-center gap-3 text-xs font-mono text-muted', className)}>
      {label ? <span className="text-primary-text shrink-0">{label}</span> : null}
      <div className="relative flex-1 h-px bg-border/60 overflow-hidden">
        {canMotion ? (
          <motion.div
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.55, ease: EDITORIAL_EASE }}
            className="h-full w-full origin-left bg-primary/45"
          />
        ) : (
          <div className="h-full w-full bg-primary/45" />
        )}
      </div>
      {meta ? <span className="shrink-0 tabular-nums">{meta}</span> : null}
    </div>
  )
}

/**
 * Scroll-linked vertical depth numeral anchored cleanly in margin space.
 */
export function ParallaxPlateNumeral({ number = '01', className = '' }) {
  const shouldReduceMotion = useReducedMotion()
  const canMotion = isMotionDomAvailable() && !shouldReduceMotion
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  })
  const y = useTransform(scrollYProgress, [0, 1], [-18, 18])

  if (!canMotion) {
    return (
      <div
        aria-hidden="true"
        className={cn(
          'font-display text-6xl sm:text-7xl lg:text-8xl leading-none font-normal text-border/75 select-none pointer-events-none tabular-nums',
          className,
        )}
      >
        {number}
      </div>
    )
  }

  return (
    <motion.div
      ref={ref}
      aria-hidden="true"
      style={{ y }}
      className={cn(
        'font-display text-6xl sm:text-7xl lg:text-8xl leading-none font-normal text-border/75 select-none pointer-events-none tabular-nums will-change-transform',
        className,
      )}
    >
      {number}
    </motion.div>
  )
}

/**
 * Sticky multi-beat storytelling stage: left beats drive or follow scroll/clicks while right proof transforms cleanly.
 */
export function PinnedStoryStage({
  steps = [],
  activeStepId,
  onSelectStep,
  renderPreview,
  className = '',
}) {
  const shouldReduceMotion = useReducedMotion()
  const canMotion = isMotionDomAvailable() && !shouldReduceMotion
  const [internalId, setInternalId] = useState(steps[0]?.id || '')
  const currentId = activeStepId || internalId
  const currentIndex = Math.max(0, steps.findIndex((s) => s.id === currentId))
  const currentStep = steps[currentIndex] || steps[0]
  const beatRefs = useRef({})
  const manualLockUntilRef = useRef(0)

  const handleSelect = useCallback(
    (id) => {
      manualLockUntilRef.current = Date.now() + 900
      if (onSelectStep) onSelectStep(id)
      else setInternalId(id)
    },
    [onSelectStep],
  )

  useEffect(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') return undefined
    const mq = window.matchMedia?.('(min-width: 1024px)')
    if (mq && !mq.matches) return undefined

    const observer = new IntersectionObserver(
      (entries) => {
        if (Date.now() < manualLockUntilRef.current) return
        const hit = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => Math.abs(a.boundingClientRect.top - 180) - Math.abs(b.boundingClientRect.top - 180))[0]
        const stepId = hit?.target?.getAttribute?.('data-story-step')
        if (stepId) {
          if (onSelectStep) onSelectStep(stepId)
          else setInternalId(stepId)
        }
      },
      { rootMargin: '-24% 0px -52% 0px', threshold: 0.2 },
    )

    for (const s of steps) {
      const node = beatRefs.current[s.id]
      if (node) observer.observe(node)
    }

    return () => observer.disconnect()
  }, [steps, onSelectStep])

  if (!steps.length) return null

  return (
    <div className={cn('grid gap-8 lg:gap-12 lg:grid-cols-12 items-start', className)}>
      <div className="lg:col-span-5 space-y-3 sm:space-y-4">
        {steps.map((step, idx) => {
          const active = step.id === currentStep?.id
          return (
            <button
              key={step.id}
              ref={(el) => {
                beatRefs.current[step.id] = el
              }}
              data-story-step={step.id}
              type="button"
              onClick={() => handleSelect(step.id)}
              aria-current={active ? 'step' : undefined}
              className={cn(
                'w-full text-left rounded-2xl border p-5 sm:p-6 transition-colors cursor-pointer relative overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                active
                  ? 'border-primary/65 bg-card shadow-card-hover'
                  : 'border-border bg-surface/65 hover:bg-card hover:border-border/80',
              )}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="font-mono text-xs text-primary-text tabular-nums">
                  {step.num || String(idx + 1).padStart(2, '0')} · {step.eyebrow}
                </span>
                {step.meta && (
                  <span className="font-mono text-[11px] text-muted">{step.meta}</span>
                )}
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-normal text-foreground">
                {step.title}
              </h3>
              <p className="mt-1.5 text-xs sm:text-sm text-muted leading-relaxed">
                {step.description}
              </p>
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-3 bottom-3 w-1 rounded-r-full bg-primary"
                />
              )}
            </button>
          )
        })}
      </div>

      <div className="lg:col-span-7 lg:sticky lg:top-24 min-w-0">
        {canMotion ? (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={currentStep?.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
            >
              {renderPreview?.(currentStep, currentIndex)}
            </motion.div>
          </AnimatePresence>
        ) : (
          <div>{renderPreview?.(currentStep, currentIndex)}</div>
        )}
      </div>
    </div>
  )
}
