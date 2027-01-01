import adapter from '@sveltejs/adapter-cloudflare'

export default {
  kit: {
    adapter: adapter(),
    typescript: {
      config: config => ({ ...config, include: [...config.include, '../e2e/**/*.ts', '../*.ts'] })
    }
  }
}
