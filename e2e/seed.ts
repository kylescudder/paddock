// Seeds the disposable e2e database after migrations and before the production
// server starts. Run by e2e/run.ts only; it refuses anything but a *_test
// database because it deletes every application and auth row.
import { randomUUID } from 'node:crypto'
import postgres from 'postgres'
import { drizzle } from 'drizzle-orm/postgres-js'
import { hashPassword } from 'better-auth/crypto'
import { Store } from '../server/db.ts'
import { seedCalendars } from '../server/calendar.ts'
import { authAccount, authUser } from '../server/auth-schema.ts'

const url = process.env.DATABASE_URL!
if (!new URL(url).pathname.endsWith('_test'))
  throw new Error('The e2e seed only runs against a database ending in _test')
const sql = postgres(url, { max: 1, onnotice: () => {} })
try {
  await sql`TRUNCATE state, events, backgrounds, jobs, attempts, mappings, overlays, studio_versions, studio_drafts`
  await sql`DELETE FROM auth_user`
  await sql`DELETE FROM auth_verification`
  await sql`DELETE FROM auth_rate_limit`
  await sql`DELETE FROM auth_email_limit`

  const store = await new Store(sql).open()
  await seedCalendars(store, process.cwd())
  await store.set('settings', {
    ...(await store.settings()),
    autoGenerate: false,
    modelId: 'fixture/image'
  })
  // A calendar check has just run, so the scheduler makes no live Jolpica
  // request during the suite. Calendar sync is covered by unit tests.
  const now = new Date().toISOString()
  await store.set('lastSync', now)
  await store.set('lastSyncAttempt', now)

  // The operator is allowlisted. The outsider is a verified account whose
  // address is not on the allowlist, as after access has been removed.
  const db = drizzle({ client: sql })
  for (const [name, email, password] of [
    ['Fixture Operator', process.env.E2E_USERNAME!, process.env.E2E_PASSWORD!],
    [
      'Former Member',
      process.env.E2E_OUTSIDER_USERNAME!,
      process.env.E2E_OUTSIDER_PASSWORD!
    ]
  ]) {
    const id = randomUUID()
    await db.insert(authUser).values({ id, name, email, emailVerified: true })
    await db.insert(authAccount).values({
      id: randomUUID(),
      accountId: id,
      providerId: 'credential',
      userId: id,
      password: await hashPassword(password)
    })
  }
} finally {
  await sql.end()
}
