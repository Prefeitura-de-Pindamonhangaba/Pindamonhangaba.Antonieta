export function readEnv() {
  const databaseUrl = process.env.DATABASE_URL
  const secret = process.env.SECRET_KEY
  if (!databaseUrl) throw new Error('DATABASE_URL ausente')
  if (!secret) throw new Error('SECRET_KEY ausente')
  if (process.env.KEYCLOAK_ENABLED === 'true') {
    throw new Error('KEYCLOAK_ENABLED não é suportado. A identidade permanece na tabela users.')
  }
  const minutes = Number(process.env.ACCESS_TOKEN_EXPIRE_MINUTES || 30)
  return {
    databaseUrl,
    secret,
    algorithm: process.env.ALGORITHM || 'HS256',
    accessTokenExpireMinutes: Number.isFinite(minutes) && minutes > 0 ? minutes : 30,
  }
}
