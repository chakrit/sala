import { mcp } from './src/lib/server/mcp'
import { CleanupUploads } from './src/lib/server/actions/cleanup-uploads'
import app from './.svelte-kit/cloudflare/_worker.js'

export default {
  fetch(request, env, ctx) {
    if (new URL(request.url).pathname === '/mcp') return mcp(request, env, ctx)

    return app.fetch(request, env, ctx)
  },

  async scheduled(_controller, env) {
    await new CleanupUploads().run(env)
  }
}
