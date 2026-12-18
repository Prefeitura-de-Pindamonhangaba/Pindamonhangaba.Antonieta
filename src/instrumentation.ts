export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.ENSURE_SCHEMA === 'true') {
    const { ensureSchema } = await import('./instrumentation-node')
    await ensureSchema()
  }
}
