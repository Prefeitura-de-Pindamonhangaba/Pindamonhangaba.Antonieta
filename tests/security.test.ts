import { expect, it } from 'bun:test'
import { signToken } from '@/shared/lib/auth/token'
import { detail, withApp } from './support'

const protectedRoutes: Array<[string, string]> = [
  ['GET', '/auth/me'],
  ['POST', '/auth/refresh'],
  ['POST', '/auth/logout'],
  ['GET', '/users'],
  ['POST', '/users'],
  ['GET', '/users/1'],
  ['PUT', '/users/1'],
  ['DELETE', '/users/1'],
  ['GET', '/audit/logs'],
  ['GET', '/beneficiary'],
  ['POST', '/beneficiary'],
  ['PUT', '/beneficiary'],
  ['GET', '/beneficiary/1'],
  ['DELETE', '/beneficiary/1'],
  ['GET', '/beneficiary/search/neighborhood/Centro'],
  ['GET', '/beneficiary/search/street/Rua'],
  ['GET', '/distribution'],
  ['POST', '/distribution'],
  ['PUT', '/distribution'],
  ['GET', '/distribution/beneficiary/1'],
  ['GET', '/distribution/1'],
  ['PUT', '/distribution/1'],
  ['DELETE', '/distribution/1'],
  ['GET', '/ration-stock'],
  ['POST', '/ration-stock'],
  ['GET', '/ration-stock/1'],
  ['PUT', '/ration-stock/1'],
  ['PATCH', '/ration-stock/1'],
  ['DELETE', '/ration-stock/1'],
  ['GET', '/ration-input'],
  ['POST', '/ration-input'],
  ['GET', '/ration-input/ration-stock/1'],
  ['GET', '/ration-input/1'],
  ['PUT', '/ration-input/1'],
  ['DELETE', '/ration-input/1'],
  ['GET', '/dashboard/total-inputs-month'],
  ['GET', '/dashboard/total-distributions-month'],
  ['GET', '/dashboard/current-total-stock'],
  ['GET', '/dashboard/beneficiaries'],
  ['GET', '/reports/distribution-volume-by-month'],
  ['GET', '/reports/distribution-summary-by-ration'],
  ['GET', '/reports/distribution-volume-by-month/export?format=csv'],
]

it('requires authentication on every route except login', async () => {
  await withApp(async (app) => {
    const login = await app.request('POST', '/auth/token', {
      auth: 'none',
      form: { grant_type: 'password', username: 'user@example.com', password: 'wrong-password' },
    })
    expect(login.status).toBe(401)
    expect(detail(login.body)).toBe('Email ou senha incorretos')

    for (const [method, path] of protectedRoutes) {
      const response = await app.request(method, path, { auth: 'none' })
      expect(response.status).toBe(401)
      expect(response.headers.get('www-authenticate')).toBe('Bearer')
    }
  })
})

it('rejects invalid and expired tokens', async () => {
  await withApp(async (app) => {
    const expired = await signToken('user@example.com', -30)
    for (const token of ['invalid-token', expired]) {
      for (const [method, path] of protectedRoutes) {
        const response = await app.request(method, path, { auth: 'none', token })
        expect(response.status).toBe(401)
      }
    }
  })
})

it('blocks a common user from user management and allows business routes', async () => {
  await withApp(async (app) => {
    for (const [method, path] of protectedRoutes.filter(([, path]) => path.startsWith('/users') || path.startsWith('/audit'))) {
      const response = await app.request(method, path)
      expect(response.status).toBe(403)
    }
    expect((await app.request('GET', '/users', { auth: 'admin' })).status).toBe(200)
    expect((await app.request('GET', '/beneficiary')).status).toBe(200)
  })
})

it('does not publish api documentation', async () => {
  await withApp(async (app) => {
    for (const path of ['/docs', '/redoc', '/openapi.json']) {
      expect((await app.request('GET', path, { auth: 'none' })).status).toBe(404)
    }
  })
})
