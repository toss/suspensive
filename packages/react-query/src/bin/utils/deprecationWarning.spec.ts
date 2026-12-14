import { showDeprecationWarning } from './deprecationWarning'
import { logger } from './logger'
import { getPackageJson, getTanStackReactQueryPackageJson } from './package'

vi.mock('./logger')
vi.mock('./package')

describe('showDeprecationWarning', () => {
  const mockGetTanStackReactQueryPackageJson = vi.mocked(getTanStackReactQueryPackageJson)
  const mockGetPackageJson = vi.mocked(getPackageJson)
  const mockWarn = vi.mocked(logger.warn)

  beforeEach(() => {
    vi.clearAllMocks()
    mockGetPackageJson.mockReturnValue({
      name: '@suspensive/react-query',
      version: '3.20.0',
      description: 'Suspensive interfaces for @tanstack/react-query',
    })
  })

  it.each(['4', '5'])('should guide to install @suspensive/react-query-%s via npm alias', (major) => {
    mockGetTanStackReactQueryPackageJson.mockReturnValue({
      name: '@tanstack/react-query',
      version: `${major}.0.0`,
      description: `TanStack Query v${major}`,
    })

    showDeprecationWarning()

    expect(mockWarn).toHaveBeenCalledTimes(1)
    const message = mockWarn.mock.calls[0]?.[0]
    expect(message).toContain(
      `npm install @suspensive/react-query@npm:@suspensive/react-query-${major} @tanstack/react-query@${major}`
    )
    expect(message).toContain(`"@suspensive/react-query": "npm:@suspensive/react-query-${major}@^3.20.0"`)
  })
})
