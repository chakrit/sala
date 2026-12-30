export async function generateToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  const secret = 'sala_' + bytes.toHex()

  return { secret, digest: await digest(secret) }
}

export async function digest(secret: string) {
  const bytes = new TextEncoder().encode(secret)
  const hash = await crypto.subtle.digest('SHA-256', bytes)

  return new Uint8Array(hash).toHex()
}
