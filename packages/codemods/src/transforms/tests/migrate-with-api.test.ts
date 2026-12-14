// @ts-expect-error - type definitions not available
import { defineInlineTest } from 'jscodeshift/dist/testUtils'
import transform from '../migrate-with-api'
import { getTestfixtures } from '../utils/getTestfixtures'

const { input, expectedOutput, testName } = getTestfixtures('migrate-with-api', 'jsx')

defineInlineTest(transform, null, input, expectedOutput, testName)

describe('migrate-with-api', () => {
  it('should leave the file unchanged when wrap is not used', () => {
    const source = "import { Suspense } from '@suspensive/react'\n\nemitter.on('change', () => {})"

    expect(transform({ path: 'file.jsx', source })).toBeUndefined()
  })
})
