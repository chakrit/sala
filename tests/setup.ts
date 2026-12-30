import { applyD1Migrations, reset } from 'cloudflare:test'
import { beforeEach } from 'vitest'
import { env } from 'cloudflare:workers'

declare global {
  namespace Cloudflare {
    interface Env extends App.Bindings {
      TEST_MIGRATIONS: Parameters<typeof applyD1Migrations>[1]
    }
  }
}

beforeEach(async () => {
  await reset()
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS)
})
