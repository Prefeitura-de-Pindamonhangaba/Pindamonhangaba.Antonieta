import { jwtVerify, SignJWT } from 'jose'

function secret(): Uint8Array {
  const value = process.env.SECRET_KEY
  if (!value) throw new Error('SECRET_KEY ausente')
  return new TextEncoder().encode(value)
}

function lifetimeSeconds(): number {
  const minutes = Number(process.env.ACCESS_TOKEN_EXPIRE_MINUTES || 30)
  return Number.isFinite(minutes) && minutes > 0 ? minutes * 60 : 30 * 60
}

export async function signToken(email: string, lifetime = lifetimeSeconds()): Promise<string> {
  return new SignJWT({ sub: email })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(email)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + lifetime)
    .sign(secret())
}

export async function readToken(token: string): Promise<string> {
  const { payload } = await jwtVerify(token, secret(), { algorithms: ['HS256'] })
  if (typeof payload.sub !== 'string' || payload.sub.length === 0) throw new Error('Token sem sujeito')
  return payload.sub
}
