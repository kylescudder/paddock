// Runs the browser suite against the production build with real Better Auth
// sign-in. Everything is disposable: a throwaway PostgreSQL cluster on a free
// port, random fixture passwords that exist only in the child environment, a
// temporary data directory, and loopback stand-ins for OpenRouter and Emby.
// Never reads the application DATABASE_URL.
import { spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'node:net'
import { startProviders } from './providers.ts'

const database = 'paddock_e2e_test'
const variable = 'E2E_DATABASE_URL'
const artifacts = '.local/e2e'
const external = process.env[variable]
if (external) {
  const url = new URL(external)
  if (
    !['localhost', '127.0.0.1'].includes(url.hostname) ||
    !url.pathname.endsWith('_test')
  )
    throw new Error(
      `${variable} must name a disposable local database ending in _test`
    )
}
const temp = mkdtempSync(join(tmpdir(), `${database}-`))
const run = (command: string[], env: NodeJS.ProcessEnv = process.env) => {
  const result = spawnSync(command[0], command.slice(1), {
    env,
    stdio: 'inherit'
  })
  if (result.status !== 0)
    throw new Error(`${command.join(' ')} failed (${result.status})`)
}
const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const server = createServer()
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const port = (server.address() as { port: number }).port
      server.close(() => resolve(port))
    })
  })
const secret = (bytes = 24) => randomBytes(bytes).toString('base64url')

let started = false
let child: ReturnType<typeof spawn> | undefined
let providers: Awaited<ReturnType<typeof startProviders>> | undefined
function cleanup() {
  child?.kill('SIGTERM')
  void providers?.stop()
  if (started)
    spawnSync(
      'pg_ctl',
      ['-D', join(temp, 'data'), '-m', 'immediate', '-w', 'stop'],
      { stdio: 'ignore', env: { ...process.env, LC_ALL: 'C', LANG: 'C' } }
    )
  rmSync(temp, { recursive: true, force: true })
}
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.on(signal, () => {
    cleanup()
    process.exit(130)
  })

let exitCode = 1
try {
  let url = external
  if (!external) {
    const port = await freePort()
    // macOS Postgres refuses to start ("postmaster became multithreaded")
    // under a UTF-8 locale inherited from the shell.
    const pgEnv = { ...process.env, LC_ALL: 'C', LANG: 'C' }
    run(
      [
        'initdb',
        '-D',
        join(temp, 'data'),
        '-U',
        'postgres',
        '--auth=trust',
        '--locale=C',
        '-E',
        'UTF8'
      ],
      pgEnv
    )
    run(
      [
        'pg_ctl',
        '-D',
        join(temp, 'data'),
        '-l',
        join(temp, 'postgres.log'),
        '-o',
        `-h 127.0.0.1 -p ${port} -k ''`,
        '-w',
        'start'
      ],
      pgEnv
    )
    started = true
    run(
      [
        'createdb',
        '-h',
        '127.0.0.1',
        '-p',
        String(port),
        '-U',
        'postgres',
        database
      ],
      pgEnv
    )
    url = `postgres://postgres@127.0.0.1:${port}/${database}`
  }

  // Official fonts are cached in the ignored ./data folder between runs, then
  // copied into this run's own data directory.
  run(['bun', 'run', 'setup'])
  const dataDir = join(temp, 'app-data')
  mkdirSync(dataDir, { recursive: true })
  cpSync('data/fonts', join(dataDir, 'fonts'), { recursive: true })
  rmSync(artifacts, { recursive: true, force: true })
  mkdirSync(artifacts, { recursive: true })

  const keys = { openrouter: secret(), emby: secret() }
  providers = await startProviders(keys)
  const appPort = await freePort()
  const origin = `http://127.0.0.1:${appPort}`
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DATABASE_URL: url,
    PORT: String(appPort),
    APP_URL: origin,
    DATA_DIR: dataDir,
    BETTER_AUTH_URL: origin,
    BETTER_AUTH_SECRET: secret(32),
    AUTH_ALLOWED_EMAILS: 'operator@paddock.test',
    // No mail provider: outside production Paddock sends no codes or links.
    BREVO_API_KEY: '',
    AUTH_EMAIL_FROM: '',
    OPENROUTER_API_KEY: keys.openrouter,
    OPENROUTER_API_URL: providers.openrouterUrl,
    EMBY_URL: providers.embyUrl,
    EMBY_API_KEY: keys.emby,
    PADDOCK_REVISION: 'e2e',
    E2E_BASE_URL: origin,
    E2E_PROVIDER_URL: providers.origin,
    E2E_ARTIFACT_DIR: artifacts,
    E2E_USERNAME: 'operator@paddock.test',
    E2E_PASSWORD: secret(),
    E2E_OUTSIDER_USERNAME: 'former-member@paddock.test',
    E2E_OUTSIDER_PASSWORD: secret()
  }
  delete env.DATABASE_PASSWORD_FILE
  delete env.NODE_ENV
  run(['bun', 'run', 'db:migrate'], env)
  run(['bun', 'e2e/seed.ts'], env)
  run(['bun', 'run', 'build'], env)

  const filters = process.argv.slice(2)
  // Playwright's webServer starts the production server (bun run start).
  child = spawn(
    'bunx',
    [
      '--no-install',
      'playwright',
      'test',
      '--config',
      'e2e/playwright.config.ts',
      ...filters
    ],
    { env, stdio: 'inherit' }
  )
  exitCode = await new Promise<number>((resolve, reject) => {
    child!.once('error', reject)
    child!.once('exit', (code) => resolve(code ?? 1))
  })
  child = undefined
  if (providers.unexpected.length) {
    console.error(
      'Unexpected provider requests:\n  ' + providers.unexpected.join('\n  ')
    )
    exitCode ||= 1
  }
  // A filtered run is a developer convenience; only a full run must prove
  // that nothing was skipped, retried or silently dropped.
  if (!filters.length && exitCode === 0)
    run(['bun', 'e2e/verify-results.ts'], env)
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  exitCode ||= 1
} finally {
  cleanup()
}
process.exit(exitCode)
