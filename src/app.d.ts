import type { User } from './lib/server/identity'

declare global {
  namespace App {
    interface Bindings {
      DB: D1Database
      FILES: R2Bucket
    }
    interface Platform {
      env: Bindings
      ctx: ExecutionContext
    }
    interface Locals {
      user: User | null
      env: Bindings
    }
  }
}
