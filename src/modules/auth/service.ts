import { recordLogin } from '@/modules/audit/services/audit-service'
import { findUserByEmail, userJson } from '@/modules/users/service'
import { verifyPassword } from '@/shared/lib/auth/password'
import { signToken } from '@/shared/lib/auth/token'
import { DomainError } from '@/shared/lib/errors'
import type { RequestMeta } from '@/shared/types'

export async function login(username: string, password: string, grantType: string, meta: RequestMeta) {
  if (grantType !== 'password') throw new DomainError('business', "Invalid grant_type. Must be 'password'")
  const user = await findUserByEmail(username)
  if (!user || !(await verifyPassword(password, user.hashedPassword))) {
    throw new DomainError('unauthorized', 'Email ou senha incorretos')
  }
  const actor = { id: user.id, email: user.email, fullName: user.fullName, role: user.role }
  await recordLogin(actor, meta)
  return {
    access_token: await signToken(user.email),
    token_type: 'bearer',
    user: userJson(user),
  }
}

export async function refresh(email: string) {
  const user = await findUserByEmail(email)
  if (!user) throw new DomainError('unauthorized', 'Credenciais inválidas')
  return {
    access_token: await signToken(user.email),
    token_type: 'bearer',
    user: userJson(user),
  }
}
