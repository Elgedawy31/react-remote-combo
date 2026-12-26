import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

// Browser APIs used by cmdk and Radix that jsdom does not implement
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Element.prototype.scrollIntoView ??= () => {}

afterEach(cleanup)
