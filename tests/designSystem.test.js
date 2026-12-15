import test from 'node:test'
import assert from 'node:assert/strict'
import { MAIN_NAV_ITEMS, GUEST_NAV_ITEMS, isNavItemActive } from '../src/lib/navigation.js'
import { collectSavedSkills, filterSkillGroups } from '../src/lib/skills/skillsHelpers.js'
import { getFocusableElements, trapFocusOnKeyDown } from '../src/lib/focusTrap.js'

test('main navigation defines the five simple areas: Home, Profile, Skills, Resume, Jobs', () => {
  assert.deepEqual(
    MAIN_NAV_ITEMS.map((item) => item.label),
    ['Home', 'Profile', 'Skills', 'Resume', 'Jobs'],
  )
  assert.deepEqual(
    GUEST_NAV_ITEMS.map((item) => item.label),
    ['Home', 'Templates', 'Plans'],
  )
})

test('isNavItemActive maps workspace and legacy routes to the correct main navigation area', () => {
  const byId = Object.fromEntries(MAIN_NAV_ITEMS.map((i) => [i.id, i]))

  assert.equal(isNavItemActive(byId.home, '/career'), true)
  assert.equal(isNavItemActive(byId.home, '/career/profile'), false)

  assert.equal(isNavItemActive(byId.profile, '/career/profile'), true)
  assert.equal(isNavItemActive(byId.profile, '/career/documents'), true)
  assert.equal(isNavItemActive(byId.profile, '/profile'), true)
  assert.equal(isNavItemActive(byId.profile, '/settings'), true)

  assert.equal(isNavItemActive(byId.skills, '/skills'), true)

  assert.equal(isNavItemActive(byId.resume, '/resumes'), true)
  assert.equal(isNavItemActive(byId.resume, '/builder/123'), true)
  assert.equal(isNavItemActive(byId.resume, '/templates'), true)
  assert.equal(isNavItemActive(byId.resume, '/normal'), true)
  assert.equal(isNavItemActive(byId.resume, '/premium/dashboard'), true)

  assert.equal(isNavItemActive(byId.jobs, '/career/jobs'), true)
  assert.equal(isNavItemActive(byId.jobs, '/career/interviews'), true)
  assert.equal(isNavItemActive(byId.jobs, '/career/assistant'), true)
})

test('collectSavedSkills returns empty inventory when profile and resumes have no skills', () => {
  const result = collectSavedSkills({ profile: null, resumes: [] })
  assert.equal(result.totalUniqueSkills, 0)
  assert.equal(result.profileSkillCount, 0)
  assert.equal(result.resumeSkillCount, 0)
  assert.equal(result.categoryCount, 0)
  assert.deepEqual(result.groups, [])
  assert.deepEqual(result.targetRoles, [])
})

test('collectSavedSkills deduplicates saved skills across profile and resumes with honest source tracking', () => {
  const profile = {
    targetRoles: ['Frontend Engineer', '  '],
    skills: [
      { category: 'Technical', items: ['React', 'TypeScript', ' react '] },
      { category: 'Tools', items: ['Git'] },
    ],
  }
  const resumes = [
    {
      title: 'Frontend CV',
      payload: {
        skills: [
          { category: 'technical', items: ['react', 'CSS'] },
        ],
      },
    },
    {
      title: 'Backup CV',
      payload: {
        skills: [
          { category: 'Technical', items: ['React'] },
        ],
      },
    },
  ]

  const result = collectSavedSkills({ profile, resumes })
  assert.equal(result.totalUniqueSkills, 4)
  assert.equal(result.profileSkillCount, 3)
  assert.equal(result.resumeSkillCount, 2)
  assert.equal(result.categoryCount, 2)
  assert.deepEqual(result.targetRoles, ['Frontend Engineer'])

  const tech = result.groups.find((g) => g.category === 'Technical')
  assert.equal(tech.items.length, 3)
  const reactItem = tech.items.find((i) => i.name.toLowerCase() === 'react')
  assert.equal(reactItem.inProfile, true)
  assert.deepEqual(reactItem.resumeTitles, ['Frontend CV', 'Backup CV'])

  const filtered = filterSkillGroups(result.groups, { category: 'Technical', query: 'css' })
  assert.equal(filtered.length, 1)
  assert.deepEqual(filtered[0].items.map((i) => i.name), ['CSS'])
})

test('getFocusableElements filters hidden and disabled controls', () => {
  const makeNode = ({ ariaHidden = null, disabled = false } = {}) => ({
    getAttribute: (name) => (name === 'aria-hidden' ? ariaHidden : null),
    hasAttribute: (name) => name === 'disabled' && disabled,
    focusCalled: false,
    focus() {
      this.focusCalled = true
    },
  })

  const btn1 = makeNode()
  const hiddenBtn = makeNode({ ariaHidden: 'true' })
  const disabledBtn = makeNode({ disabled: true })
  const btn2 = makeNode()

  const container = {
    querySelectorAll: () => [btn1, hiddenBtn, disabledBtn, btn2],
  }

  assert.deepEqual(getFocusableElements(container), [btn1, btn2])
})

test('trapFocusOnKeyDown wraps Tab and Shift+Tab within modal boundaries', () => {
  const makeFocusable = () => ({
    getAttribute: () => null,
    hasAttribute: () => false,
    focused: false,
    focus() {
      this.focused = true
    },
  })

  const first = makeFocusable()
  const middle = makeFocusable()
  const last = makeFocusable()

  const container = {
    focused: false,
    focus() {
      this.focused = true
    },
    querySelectorAll: () => [first, middle, last],
  }

  // Forward Tab on last item wraps to first
  let prevented = false
  const wrappedForward = trapFocusOnKeyDown(
    { key: 'Tab', shiftKey: false, preventDefault: () => { prevented = true } },
    container,
    last,
  )
  assert.equal(wrappedForward, true)
  assert.equal(prevented, true)
  assert.equal(first.focused, true)

  // Backward Shift+Tab on first item wraps to last
  prevented = false
  const wrappedBackward = trapFocusOnKeyDown(
    { key: 'Tab', shiftKey: true, preventDefault: () => { prevented = true } },
    container,
    first,
  )
  assert.equal(wrappedBackward, true)
  assert.equal(prevented, true)
  assert.equal(last.focused, true)

  // Forward Tab on middle item does not interfere with native tab order
  prevented = false
  const middleTab = trapFocusOnKeyDown(
    { key: 'Tab', shiftKey: false, preventDefault: () => { prevented = true } },
    container,
    middle,
  )
  assert.equal(middleTab, false)
  assert.equal(prevented, false)

  // Empty modal keeps focus on container
  const emptyContainer = {
    focused: false,
    focus() {
      this.focused = true
    },
    querySelectorAll: () => [],
  }
  prevented = false
  const trappedEmpty = trapFocusOnKeyDown(
    { key: 'Tab', shiftKey: false, preventDefault: () => { prevented = true } },
    emptyContainer,
    emptyContainer,
  )
  assert.equal(trappedEmpty, true)
  assert.equal(prevented, true)
  assert.equal(emptyContainer.focused, true)
})
