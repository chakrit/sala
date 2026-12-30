import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { alias: { $lib: import.meta.dirname + '/src/lib' } },
  plugins: [cloudflareTest(async () => ({
    miniflare: {
      d1Databases: ['DB'],
      r2Buckets: ['FILES'],
      compatibilityFlags: ['nodejs_compat'],
      bindings: { TEST_MIGRATIONS: await readD1Migrations('migrations') }
    }
  }))],
  test: {
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    deps: { optimizer: { ssr: { enabled: true, include: ['sanitize-html'] } } }
  }
})
