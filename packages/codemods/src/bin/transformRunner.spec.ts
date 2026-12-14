import { EventEmitter } from 'node:events'
import fs from 'node:fs'
import path from 'node:path'
import execa from 'execa'
import prompts from 'prompts'
import { jscodeshiftExecutable, transformRunner, transformerDirectory } from './transformRunner'

vi.mock('execa')
vi.mock('prompts')

const mockExeca = vi.mocked(execa)
const mockPrompts = vi.mocked(prompts)

const stdoutPipe = vi.fn()
const stderrPipe = vi.fn()

function createChildProcess(result: Promise<{ failed: boolean; exitCode: number }>, chunks: string[] = []) {
  const stdout = Object.assign(new EventEmitter(), { pipe: stdoutPipe })
  const stderr = { pipe: stderrPipe }
  const promise = result.then((value) => {
    for (const chunk of chunks) {
      stdout.emit('data', Buffer.from(chunk))
    }
    return value
  })
  return Object.assign(promise, { stdout, stderr }) as unknown as ReturnType<typeof execa>
}

const expectedCommand = (transformer: string, directory: string, flags = '') =>
  `Executing command: jscodeshift ${flags}--no-babel --ignore-pattern=**/node_modules/** --ignore-pattern=**/.next/** --extensions=tsx,ts,jsx,js --transform ${path.join(
    transformerDirectory,
    `${transformer}.cjs`
  )} ${directory}`

describe('transformRunner', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    console.log = vi.fn()
    console.error = vi.fn()
    mockExeca.mockImplementation(() => createChildProcess(Promise.resolve({ failed: false, exitCode: 0 })))
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('finds transformer directory', () => {
    const status = fs.lstatSync(transformerDirectory)
    expect(status).toBeTruthy()
  })

  it('finds jscodeshift executable', () => {
    const status = fs.lstatSync(jscodeshiftExecutable)
    expect(status).toBeTruthy()
  })

  it('runs jscodeshift for the given transformer', async () => {
    await transformRunner('tanstack-query-import', 'src')
    expect(console.log).toHaveBeenCalledWith(expectedCommand('tanstack-query-import', 'src'))
    expect(mockPrompts).not.toHaveBeenCalled()
  })

  it('passes --dry and --print to jscodeshift', async () => {
    await transformRunner('tanstack-query-import', 'src', { dry: true, print: true })
    expect(console.log).toHaveBeenCalledWith(expectedCommand('tanstack-query-import', 'src', '--dry --print '))
  })

  it('asks for the transformer and the path when they are not given', async () => {
    mockPrompts.mockImplementation((question) =>
      Promise.resolve(
        (question as { name: string }).name === 'transformer' ? { transformer: 'migrate-with-api' } : { path: 'app' }
      )
    )

    await transformRunner()

    expect(mockPrompts).toHaveBeenCalledTimes(2)
    expect(console.log).toHaveBeenCalledWith(expectedCommand('migrate-with-api', 'app'))
  })

  it('exits when the prompt is cancelled', async () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('process.exit')
    })
    mockPrompts.mockImplementation((_question, options) => {
      options?.onCancel?.({} as never, {})
      return Promise.resolve({})
    })

    await expect(transformRunner(undefined, 'src')).rejects.toThrow('process.exit')
    expect(exit).toHaveBeenCalledWith(1)
  })

  it('exits with the list of transforms when the transform is invalid', async () => {
    await expect(transformRunner('test', 'src')).rejects.toThrow('process.exit unexpectedly called with "1"')
    expect(console.error).toHaveBeenCalledWith('Invalid transform choice, pick one of:')
    expect(mockExeca).not.toHaveBeenCalled()
  })

  it('sets FORCE_COLOR only when stdout is a TTY', async () => {
    const isTTY = process.stdout.isTTY
    try {
      process.stdout.isTTY = true
      await transformRunner('migrate-with-api', 'src')
      expect(mockExeca).toHaveBeenLastCalledWith(jscodeshiftExecutable, expect.any(Array), {
        env: { FORCE_COLOR: 'true' },
      })

      process.stdout.isTTY = false
      await transformRunner('migrate-with-api', 'src')
      expect(mockExeca).toHaveBeenLastCalledWith(jscodeshiftExecutable, expect.any(Array), { env: {} })
    } finally {
      process.stdout.isTTY = isTTY
    }
  })

  it('pipes jscodeshift output to the terminal', async () => {
    const child = createChildProcess(Promise.resolve({ failed: false, exitCode: 0 }), [
      'Processing 2 files...\n',
      'All done.\nResults:\n0 errors\n',
      '2 ok\n',
    ])
    mockExeca.mockReturnValue(child)

    await transformRunner('migrate-with-api', 'src')

    expect(stdoutPipe).toHaveBeenCalledWith(process.stdout)
    expect(stderrPipe).toHaveBeenCalledWith(process.stderr)
  })

  it('runs without piping when jscodeshift has no stdout', async () => {
    const child = Object.assign(Promise.resolve({ failed: false, exitCode: 0 }), {
      stdout: null,
      stderr: null,
    }) as unknown as ReturnType<typeof execa>
    mockExeca.mockReturnValue(child)

    await expect(transformRunner('migrate-with-api', 'src')).resolves.toBeUndefined()
  })

  it('exits when jscodeshift reports a failure', async () => {
    mockExeca.mockReturnValue(createChildProcess(Promise.resolve({ failed: true, exitCode: 2 })))

    await expect(transformRunner('migrate-with-api', 'src')).rejects.toThrow(
      'process.exit unexpectedly called with "1"'
    )
    expect(console.error).toHaveBeenCalledWith(new Error('jscodeshift exited with code 2'))
  })

  it('rethrows jscodeshift errors', async () => {
    const error = new Error('spawn failed')
    mockExeca.mockReturnValue(createChildProcess(Promise.reject(error)))

    await expect(transformRunner('migrate-with-api', 'src')).rejects.toThrow(
      'process.exit unexpectedly called with "1"'
    )
    expect(console.error).toHaveBeenCalledWith(error)
  })
})
