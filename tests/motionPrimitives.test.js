import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const FRONTEND_ROOT = path.resolve(__dirname, '..')

test('motionConfig helpers safely handle SSR and export editorial easing curve', async () => {
  const { EDITORIAL_EASE, isMotionDomAvailable } = await import('../src/lib/motionConfig.js')
  assert.deepEqual(EDITORIAL_EASE, [0.22, 1, 0.36, 1])
  assert.equal(isMotionDomAvailable(), false)
})

test('MotionPrimitives, GlobalHeader, Modal, Toast, and Home render cleanly under Vite SSR without DOM globals', async () => {
  const vite = await createServer({
    root: FRONTEND_ROOT,
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  })

  try {
    const mod = await vite.ssrLoadModule('/src/components/ui/MotionPrimitives.jsx')
    const {
      StaggerGrid,
      StaggerItem,
      ScrollSpreadDeck,
      InteractiveCarousel,
      SegmentedTabs,
      AccordionItem,
      SpatialTiltSurface,
      FloatingContextDock,
      FloatingSectionRail,
      RegistrationCorners,
      ScrollHairlineRule,
      ParallaxPlateNumeral,
      PinnedStoryStage,
    } = mod

    const pinnedHtml = renderToStaticMarkup(
      React.createElement(PinnedStoryStage, {
        steps: [
          { id: 'raw', num: '01', eyebrow: 'Draft', title: 'Raw step', description: 'Step one copy' },
          { id: 'proof', num: '02', eyebrow: 'Proof', title: 'Print step', description: 'Step two copy' },
        ],
        renderPreview: (s) => React.createElement('div', null, `Preview: ${s.id}`),
      }),
    )
    assert.match(pinnedHtml, /Raw step/)
    assert.match(pinnedHtml, /Preview: raw/)

    const plateHtml = renderToStaticMarkup(React.createElement(ParallaxPlateNumeral, { number: '04' }))
    assert.match(plateHtml, /04/)

    const ruleHtml = renderToStaticMarkup(React.createElement(ScrollHairlineRule, { label: 'PLATE 01', meta: 'A4' }))
    assert.match(ruleHtml, /PLATE 01/)

    const cornersHtml = renderToStaticMarkup(React.createElement(RegistrationCorners))
    assert.match(cornersHtml, /\+/)

    const tiltHtml = renderToStaticMarkup(
      React.createElement(SpatialTiltSurface, null, React.createElement('div', null, 'Tilted Folio')),
    )
    assert.match(tiltHtml, /Tilted Folio/)

    const hiddenDockHtml = renderToStaticMarkup(
      React.createElement(FloatingContextDock, { visible: false }, React.createElement('button', null, 'Save')),
    )
    assert.equal(hiddenDockHtml, '')

    const visibleDockHtml = renderToStaticMarkup(
      React.createElement(
        FloatingContextDock,
        { visible: true, ariaLabel: 'Quick dock' },
        React.createElement('button', null, 'Save Draft'),
      ),
    )
    assert.match(visibleDockHtml, /role="region"/)
    assert.match(visibleDockHtml, /aria-label="Quick dock"/)
    assert.match(visibleDockHtml, /Save Draft/)

    const railHtml = renderToStaticMarkup(
      React.createElement(FloatingSectionRail, {
        sections: [
          { id: 'hero', label: 'Overview' },
          { id: 'features', label: 'Capabilities' },
        ],
      }),
    )
    assert.match(railHtml, /aria-label="Page sections"/)
    assert.match(railHtml, /Overview/)
    assert.match(railHtml, /Capabilities/)

    const carouselHtml = renderToStaticMarkup(
      React.createElement(
        InteractiveCarousel,
        { ariaLabel: 'Templates carousel' },
        React.createElement('div', null, 'Card A'),
        React.createElement('div', null, 'Card B'),
        React.createElement('div', null, 'Card C'),
      ),
    )
    assert.match(carouselHtml, /aria-roledescription="carousel"/)
    assert.match(carouselHtml, /touch-action:\s*pan-y/)
    assert.match(carouselHtml, /Previous items/)
    assert.match(carouselHtml, /Next items/)

    const deckHtml = renderToStaticMarkup(
      React.createElement(ScrollSpreadDeck, {
        activeIndex: 1,
        cards: [
          { key: 'a', content: React.createElement('span', null, 'First Sheet') },
          { key: 'b', content: React.createElement('span', null, 'Second Sheet') },
          { key: 'c', content: React.createElement('span', null, 'Third Sheet') },
        ],
      }),
    )
    assert.match(deckHtml, /First Sheet/)
    assert.match(deckHtml, /Second Sheet/)
    assert.match(deckHtml, /Third Sheet/)
    assert.match(deckHtml, /aria-pressed="true"/)
    assert.match(deckHtml, /col-start-1 row-start-1/)
    assert.match(deckHtml, /invisible select-none pointer-events-none/)
    assert.match(deckHtml, /Previous preset card/)
    assert.match(deckHtml, /Next preset card/)

    const tabsHtml = renderToStaticMarkup(
      React.createElement(SegmentedTabs, {
        value: 'design',
        tabs: [
          { id: 'product', label: 'Product' },
          { id: 'design', label: 'Design' },
        ],
      }),
    )
    assert.match(tabsHtml, /role="tablist"/)
    assert.match(tabsHtml, /aria-selected="true"/)

    const closedAccordion = renderToStaticMarkup(
      React.createElement(AccordionItem, {
        index: 0,
        question: 'Question 1',
        answer: 'Hidden answer',
        isOpen: false,
      }),
    )
    assert.match(closedAccordion, /aria-expanded="false"/)
    assert.ok(!closedAccordion.includes('Hidden answer'))

    const openAccordion = renderToStaticMarkup(
      React.createElement(AccordionItem, {
        index: 0,
        question: 'Question 1',
        answer: 'Visible answer',
        isOpen: true,
      }),
    )
    assert.match(openAccordion, /aria-expanded="true"/)
    assert.match(openAccordion, /Visible answer/)

    const gridHtml = renderToStaticMarkup(
      React.createElement(
        StaggerGrid,
        null,
        React.createElement(StaggerItem, null, 'Step 1'),
        React.createElement(StaggerItem, null, 'Step 2'),
      ),
    )
    assert.match(gridHtml, /Step 1/)
    assert.match(gridHtml, /Step 2/)

    const headerMod = await vite.ssrLoadModule('/src/components/GlobalHeader.jsx')
    const headerHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/templates'] },
        React.createElement(headerMod.default, { user: null, onLogout: () => {}, theme: 'light', toggleTheme: () => {} }),
      ),
    )
    assert.match(headerHtml, /Resume PRO/)
    assert.match(headerHtml, /Templates/)

    const modalMod = await vite.ssrLoadModule('/src/components/ui/Modal.jsx')
    const modalHtml = renderToStaticMarkup(
      React.createElement(
        modalMod.Modal,
        { open: true, title: 'Preview Dialog', onClose: () => {} },
        React.createElement('p', null, 'Body content'),
      ),
    )
    assert.match(modalHtml, /role="dialog"/)
    assert.match(modalHtml, /Preview Dialog/)

    const toastMod = await vite.ssrLoadModule('/src/components/Toast.jsx')
    const toastHtml = renderToStaticMarkup(
      React.createElement(toastMod.default, {
        toasts: [{ id: '1', type: 'success', title: 'Saved', message: 'Draft synced' }],
        onRemove: () => {},
      }),
    )
    assert.match(toastHtml, /Saved/)
    assert.match(toastHtml, /Draft synced/)

    const faqMod = await vite.ssrLoadModule('/src/pages/FAQ.jsx')
    const faqHtml = renderToStaticMarkup(
      React.createElement(MemoryRouter, null, React.createElement(faqMod.default)),
    )
    assert.match(faqHtml, /FAQ/)
    assert.match(faqHtml, /aria-expanded="true"/)

    const plansMod = await vite.ssrLoadModule('/src/pages/Plans.jsx')
    const plansHtml = renderToStaticMarkup(
      React.createElement(MemoryRouter, null, React.createElement(plansMod.default)),
    )
    assert.match(plansHtml, /Compare Free and Premium access item by item/)
    assert.match(plansHtml, /₹49/)
    assert.match(plansHtml, /₹499/)
    assert.match(plansHtml, /30 days/)
    assert.match(plansHtml, /365 days/)
    assert.equal(plansHtml.includes('Founder Premium'), false)
    assert.match(plansHtml, /aria-expanded="false"/)

    const homeMod = await vite.ssrLoadModule('/src/pages/Home.jsx')
    const homeHtml = renderToStaticMarkup(
      React.createElement(MemoryRouter, null, React.createElement(homeMod.default, { user: null })),
    )
    assert.match(homeHtml, /Inspect Folio Anatomy/)
    assert.match(homeHtml, /PLATE 02 · STUDIO WORKFLOW/)
    assert.match(homeHtml, /₹49/)
    assert.match(homeHtml, /₹499/)
    assert.match(homeHtml, /30 days/)
    assert.match(homeHtml, /365 days/)
    assert.equal(homeHtml.includes('Founder Premium'), false)
    assert.equal(homeHtml.includes('href="/builder"'), false)

    const templatesMod = await vite.ssrLoadModule('/src/pages/Templates.jsx')
    const templatesHtml = renderToStaticMarkup(
      React.createElement(MemoryRouter, null, React.createElement(templatesMod.default)),
    )
    assert.match(templatesHtml, /SPECIMEN NO\. 01/)
    assert.match(templatesHtml, /Swipe Deck/)

    const aboutMod = await vite.ssrLoadModule('/src/pages/About.jsx')
    const aboutHtml = renderToStaticMarkup(
      React.createElement(MemoryRouter, null, React.createElement(aboutMod.default)),
    )
    assert.match(aboutHtml, /Editorial Colophon/)

    const blogMod = await vite.ssrLoadModule('/src/pages/blog/BlogIndex.jsx')
    const blogHtml = renderToStaticMarkup(
      React.createElement(MemoryRouter, null, React.createElement(blogMod.default)),
    )
    assert.match(blogHtml, /Featured Dispatch/)

    const selectPlanMod = await vite.ssrLoadModule('/src/pages/SelectPlan.jsx')
    const selectPlanHtml = renderToStaticMarkup(
      React.createElement(MemoryRouter, null, React.createElement(selectPlanMod.default)),
    )
    assert.match(selectPlanHtml, /Choose your resume workflow/)

    const headerUserHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/career'] },
        React.createElement(headerMod.default, {
          user: { id: 'u1', name: 'Alex Morgan', email: 'alex@example.com' },
          onLogout: () => {},
          theme: 'dark',
          toggleTheme: () => {},
        }),
      ),
    )
    assert.match(headerUserHtml, /Resume PRO/)
    assert.match(headerUserHtml, /Jobs/)

    const contactMod = await vite.ssrLoadModule('/src/pages/Contact.jsx')
    const contactHtml = renderToStaticMarkup(
      React.createElement(MemoryRouter, null, React.createElement(contactMod.default)),
    )
    assert.match(contactHtml, /Contact Us|Get in touch|Send/i)

    const profileMod = await vite.ssrLoadModule('/src/pages/Profile.jsx')
    const profileHtml = renderToStaticMarkup(
      React.createElement(MemoryRouter, null, React.createElement(profileMod.default)),
    )
    assert.ok(profileHtml.length > 0)

    const settingsMod = await vite.ssrLoadModule('/src/pages/Settings.jsx')
    const settingsHtml = renderToStaticMarkup(
      React.createElement(MemoryRouter, null, React.createElement(settingsMod.default)),
    )
    assert.ok(settingsHtml.length > 0)

    const homeSrc = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/pages/Home.jsx'), 'utf8')
    assert.match(homeSrc, /ScrollSpreadDeck/)
    assert.match(homeSrc, /InteractiveCarousel/)
    assert.match(homeSrc, /AccordionItem/)
    assert.match(homeSrc, /ScrollProgressRule/)
    assert.match(homeSrc, /SpatialTiltSurface/)
    assert.match(homeSrc, /FloatingSectionRail/)
    assert.match(homeSrc, /PinnedStoryStage/)
    assert.match(homeSrc, /font-display-hero/)
    assert.match(homeSrc, /font-display-section/)
    assert.match(homeSrc, /Raw note/)

    const builderSrc = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/pages/WorkspaceBuilder.jsx'), 'utf8')
    assert.match(builderSrc, /FloatingContextDock/)
    assert.match(builderSrc, /toolbarOutOfView/)

    const myResumesSrc = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/pages/MyResumes.jsx'), 'utf8')
    assert.match(myResumesSrc, /SpatialTiltSurface/)
    assert.match(myResumesSrc, /Pinned Master Dossier/)

    const skillsSrc = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/pages/Skills.jsx'), 'utf8')
    assert.match(skillsSrc, /ScrollHairlineRule/)
    assert.match(skillsSrc, /gap-px/)

    const dashboardSrc = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/pages/career/CareerDashboard.jsx'), 'utf8')
    assert.match(dashboardSrc, /expandedRecId/)
    assert.match(dashboardSrc, /aria-expanded/)

    const jobTrackerSrc = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/pages/career/JobTracker.jsx'), 'utf8')
    assert.match(jobTrackerSrc, /snap-x snap-mandatory/)
    assert.match(jobTrackerSrc, /Swipe columns horizontally/)

    const careerNavSrc = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/components/career/CareerWorkspaceNav.jsx'), 'utf8')
    assert.match(careerNavSrc, /flex-nowrap overflow-x-auto no-scrollbar/)

    const settingsSrc = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/pages/Settings.jsx'), 'utf8')
    assert.match(settingsSrc, /flex-nowrap overflow-x-auto no-scrollbar/)

    const chatMod = await vite.ssrLoadModule('/src/components/ai/ChatBotAIAssistant.jsx')
    const chatHtml = renderToStaticMarkup(
      React.createElement(MemoryRouter, null, React.createElement(chatMod.default)),
    )
    assert.match(chatHtml, /Open AI assistant/)
    assert.match(chatHtml, /Copilot/)
    assert.match(chatHtml, /--copilot/)
  } finally {
    await vite.close()
  }
})

test('tailwind color tokens never emit NaN% and UI overlays keep solid backgrounds & dismissal handlers', async () => {
  const { default: tailwindConfig } = await import('../tailwind.config.js')
  const colors = tailwindConfig.theme.extend.colors
  const tokenChecks = [
    colors.card.DEFAULT,
    colors.surface.DEFAULT,
    colors.background,
    colors.foreground,
    colors.border,
    colors.primary.DEFAULT,
  ]

  for (const fn of tokenChecks) {
    const defaultVal = fn({ opacityValue: 'var(--tw-bg-opacity)' })
    assert.ok(!defaultVal.includes('NaN'), `Unexpected NaN in ${defaultVal}`)
    assert.match(defaultVal, /^var\(--/)

    const undefinedVal = fn({ opacityValue: undefined })
    assert.match(undefinedVal, /^var\(--/)

    const partialVal = fn({ opacityValue: '0.85' })
    assert.match(partialVal, /color-mix\(in srgb, var\(--[^)]+\) 85%, transparent\)/)
  }

  const motionSrc = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/components/ui/MotionPrimitives.jsx'), 'utf8')
  assert.ok(!motionSrc.includes('bg-card/98'), 'Invalid Tailwind opacity modifier bg-card/98 should not be used')
  assert.match(motionSrc, /pointerdown/)
  assert.match(motionSrc, /window\.addEventListener\('scroll'/)

  const chatSrc = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/components/ai/ChatBotAIAssistant.jsx'), 'utf8')
  assert.match(chatSrc, /pointerdown/)
  assert.match(chatSrc, /window\.addEventListener\('scroll'/)

  const headerSrc = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/components/GlobalHeader.jsx'), 'utf8')
  assert.ok(!headerSrc.includes('bg-card/98'), 'Invalid Tailwind opacity modifier bg-card/98 should not be used')
  assert.match(headerSrc, /pointerdown/)
  assert.match(headerSrc, /window\.addEventListener\('scroll'/)
})
