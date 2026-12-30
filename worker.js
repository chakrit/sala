import { mcp } from './src/lib/server/mcp'
import { api } from './src/lib/server/http/router'
import { CleanupUploads } from './src/lib/server/actions/cleanup-uploads'
import app from './.svelte-kit/cloudflare/_worker.js'

export default {
  fetch(request, env, ctx) {
    const url = new URL(request.url)
    if (url.pathname === '/mcp') return mcp(request, env, ctx)
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return api(request, url, env)

    return app.fetch(request, env, ctx)
  },

  async scheduled(_controller, env) {
    await new CleanupUploads().run(env)
  }
}
