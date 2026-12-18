import { z } from 'zod'
import { login, refresh } from '@/modules/auth/service'
import { createBeneficiary, deleteBeneficiary, getBeneficiary, listBeneficiaries, updateBeneficiary, type BeneficiaryInput } from '@/modules/beneficiaries/service'
import { beneficiariesDashboard, currentTotalStock, totalDistributionsMonth, totalInputsMonth } from '@/modules/dashboard/service'
import { createDistribution, deleteDistribution, getDistribution, listDistributions, updateDistribution, type DistributionInput } from '@/modules/distributions/service'
import { createInput, deleteInput, getInput, listInputs, updateInput, type InputRecord } from '@/modules/ration-inputs/service'
import { createStock, deleteStock, getStock, listStock, updateStock, updateStockMetadata, type StockInput } from '@/modules/ration-stock/service'
import { reportFilename, toCsv, toPdf, toXlsx } from '@/modules/reports/export'
import { distributionSummaryByRation, distributionVolumeByMonth, type ReportFilters } from '@/modules/reports/service'
import { listAudit } from '@/modules/audit/services/audit-service'
import { createUser, deleteUser, findUserByEmail, getUser, listUsers, updateUser } from '@/modules/users/service'
import { readToken } from '@/shared/lib/auth/token'
import { DomainError, statusFor } from '@/shared/lib/errors'
import type { Actor, Page, RequestMeta } from '@/shared/types'

const role = z.enum(['comum', 'gestor', 'administrador'])
const textOrNull = (max: number) => z.string().max(max).nullish()
const beneficiaryBody = z.object({
  name: z.string().min(2).max(100),
  document: z.string().min(8).max(20),
  contact: z.string().min(8).max(50),
  street: z.string().min(5).max(200),
  neighborhood: z.string().min(2).max(100),
  number: textOrNull(10),
  complement: textOrNull(100),
  city: z.string().max(100).default('Pindamonhangaba'),
  state: z.string().max(2).default('SP'),
  zip_code: textOrNull(10),
  mother_name: textOrNull(100),
  birth_date: z.string().nullish(),
  qtd_dogs: z.number().int().min(0).max(50).default(0),
  qtd_castred_dogs: z.number().int().min(0).max(50).default(0),
  qtd_cats: z.number().int().min(0).max(50).default(0),
  qtd_castred_cats: z.number().int().min(0).max(50).default(0),
  government_benefit: z.boolean().default(false),
  receives_basic_basket: z.boolean().default(false),
  receives_bpc_loas: z.boolean().default(false),
  cadunico_code: textOrNull(50),
  income_range: textOrNull(100),
  how_did_you_hear: textOrNull(200),
  observations: textOrNull(500),
})
const stockBody = z.object({
  name: z.string().min(1),
  description: z.string(),
  unit: z.string().min(1),
  stock: z.number().finite().gte(0),
})
const metadataBody = z.object({ id: z.number().int().positive(), name: z.string().min(1), description: z.string() })
const inputBody = z.object({
  ration_stock_id: z.number().int().positive(),
  amount: z.number().finite().gt(0),
  date: z.string(),
  description: z.string().min(1),
})
const distributionBody = z.object({
  ration_id: z.number().int().positive(),
  beneficiary_id: z.number().int().positive(),
  amount: z.number().finite().gt(0),
  date: z.string(),
  observations: z.string().max(500).nullish(),
})
const userBody = z.object({
  email: z.email(),
  password: z.string().min(1),
  full_name: z.string().min(1),
  role: role.default('comum'),
})
const userUpdateBody = z.object({
  email: z.email().optional(),
  password: z.string().min(1).optional(),
  full_name: z.string().min(1).optional(),
  role: role.optional(),
})

type Route = {
  method: string
  pattern: RegExp
  auth: 'public' | 'user' | 'admin' | 'audit'
  handle: (ctx: { request: Request; url: URL; actor: Actor; params: string[] }) => Response | Promise<Response>
}

const routes: Route[] = [
  { method: 'POST', pattern: /^\/auth\/token$/, auth: 'public', handle: loginRoute },
  { method: 'GET', pattern: /^\/auth\/me$/, auth: 'user', handle: meRoute },
  { method: 'POST', pattern: /^\/auth\/refresh$/, auth: 'user', handle: refreshRoute },
  { method: 'POST', pattern: /^\/auth\/logout$/, auth: 'user', handle: logoutRoute },
  { method: 'GET', pattern: /^\/users$/, auth: 'admin', handle: () => listUsers().then(json) },
  { method: 'POST', pattern: /^\/users$/, auth: 'admin', handle: createUserRoute },
  { method: 'GET', pattern: /^\/users\/(\d+)$/, auth: 'admin', handle: (ctx) => getUser(pathId(ctx.params[0] ?? '')).then(json) },
  { method: 'PUT', pattern: /^\/users\/(\d+)$/, auth: 'admin', handle: updateUserRoute },
  { method: 'DELETE', pattern: /^\/users\/(\d+)$/, auth: 'admin', handle: deleteUserRoute },
  { method: 'GET', pattern: /^\/audit\/logs$/, auth: 'audit', handle: auditRoute },
  { method: 'GET', pattern: /^\/beneficiary$/, auth: 'user', handle: listBeneficiaryRoute },
  { method: 'POST', pattern: /^\/beneficiary$/, auth: 'user', handle: createBeneficiaryRoute },
  { method: 'PUT', pattern: /^\/beneficiary$/, auth: 'user', handle: updateBeneficiaryRoute },
  { method: 'GET', pattern: /^\/beneficiary\/(\d+)$/, auth: 'user', handle: (ctx) => getBeneficiary(pathId(ctx.params[0] ?? '')).then(json) },
  { method: 'DELETE', pattern: /^\/beneficiary\/(\d+)$/, auth: 'user', handle: deleteBeneficiaryRoute },
  { method: 'GET', pattern: /^\/beneficiary\/search\/neighborhood\/([^/]+)$/, auth: 'user', handle: searchNeighborhood },
  { method: 'GET', pattern: /^\/beneficiary\/search\/street\/([^/]+)$/, auth: 'user', handle: searchStreet },
  { method: 'GET', pattern: /^\/distribution$/, auth: 'user', handle: listDistributionRoute },
  { method: 'POST', pattern: /^\/distribution$/, auth: 'user', handle: createDistributionRoute },
  { method: 'PUT', pattern: /^\/distribution$/, auth: 'user', handle: updateDistributionRoute },
  { method: 'GET', pattern: /^\/distribution\/beneficiary\/(\d+)$/, auth: 'user', handle: distributionsByBeneficiary },
  { method: 'GET', pattern: /^\/distribution\/(\d+)$/, auth: 'user', handle: (ctx) => getDistribution(pathId(ctx.params[0] ?? '')).then(json) },
  { method: 'PUT', pattern: /^\/distribution\/(\d+)$/, auth: 'user', handle: updateDistributionById },
  { method: 'DELETE', pattern: /^\/distribution\/(\d+)$/, auth: 'user', handle: deleteDistributionRoute },
  { method: 'GET', pattern: /^\/ration-stock$/, auth: 'user', handle: (ctx) => listStock(pageOf(ctx.url)).then(json) },
  { method: 'POST', pattern: /^\/ration-stock$/, auth: 'user', handle: createStockRoute },
  { method: 'GET', pattern: /^\/ration-stock\/(\d+)$/, auth: 'user', handle: (ctx) => getStock(pathId(ctx.params[0] ?? '')).then(json) },
  { method: 'PUT', pattern: /^\/ration-stock\/(\d+)$/, auth: 'user', handle: updateStockRoute },
  { method: 'PATCH', pattern: /^\/ration-stock\/(\d+)$/, auth: 'user', handle: patchStockRoute },
  { method: 'DELETE', pattern: /^\/ration-stock\/(\d+)$/, auth: 'user', handle: deleteStockRoute },
  { method: 'GET', pattern: /^\/ration-input$/, auth: 'user', handle: (ctx) => listInputs(pageOf(ctx.url)).then(json) },
  { method: 'POST', pattern: /^\/ration-input$/, auth: 'user', handle: createInputRoute },
  { method: 'GET', pattern: /^\/ration-input\/ration-stock\/(\d+)$/, auth: 'user', handle: inputsByStock },
  { method: 'GET', pattern: /^\/ration-input\/(\d+)$/, auth: 'user', handle: (ctx) => getInput(pathId(ctx.params[0] ?? '')).then(json) },
  { method: 'PUT', pattern: /^\/ration-input\/(\d+)$/, auth: 'user', handle: updateInputRoute },
  { method: 'DELETE', pattern: /^\/ration-input\/(\d+)$/, auth: 'user', handle: deleteInputRoute },
  { method: 'GET', pattern: /^\/dashboard\/total-inputs-month$/, auth: 'user', handle: () => totalInputsMonth().then(json) },
  { method: 'GET', pattern: /^\/dashboard\/total-distributions-month$/, auth: 'user', handle: () => totalDistributionsMonth().then(json) },
  { method: 'GET', pattern: /^\/dashboard\/current-total-stock$/, auth: 'user', handle: () => currentTotalStock().then(json) },
  { method: 'GET', pattern: /^\/dashboard\/beneficiaries$/, auth: 'user', handle: (ctx) => beneficiariesDashboard(pageOf(ctx.url).skip, pageOf(ctx.url).limit).then(json) },
  { method: 'GET', pattern: /^\/reports\/distribution-volume-by-month$/, auth: 'user', handle: volumeRoute },
  { method: 'GET', pattern: /^\/reports\/distribution-summary-by-ration$/, auth: 'user', handle: summaryRoute },
  { method: 'GET', pattern: /^\/reports\/distribution-volume-by-month\/export$/, auth: 'user', handle: exportRoute },
]

export async function handle(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url)
    const path = url.pathname.replace(/\/+$/, '').replace(/^\/api/, '') || '/'
    const route = routes.find((item) => item.method === request.method && item.pattern.test(path))
    if (!route) return json({ detail: 'Não encontrado' }, 404)
    const actor = route.auth === 'public' ? emptyActor() : await authenticate(request)
    if (route.auth === 'admin') requireAdmin(actor, 'users')
    if (route.auth === 'audit') requireAdmin(actor, 'audit')
    const params = route.pattern.exec(path)?.slice(1) ?? []
    return await route.handle({ request, url, actor, params })
  } catch (error) {
    return fail(error)
  }
}

async function loginRoute(ctx: { request: Request }): Promise<Response> {
  const body = await readBody(ctx.request) as Record<string, string>
  const result = await login(String(body.username ?? ''), String(body.password ?? ''), String(body.grant_type ?? ''), metaOf(ctx.request))
  return json(result, 200, result.access_token, ctx.request)
}

async function meRoute(ctx: { actor: Actor }): Promise<Response> {
  const user = await findUserByEmail(ctx.actor.email)
  if (!user) throw new DomainError('unauthorized', 'Credenciais inválidas')
  return json({ id: user.id, email: user.email, full_name: user.fullName, role: user.role, created_at: user.createdAt, updated_at: user.updatedAt })
}

async function refreshRoute(ctx: { request: Request; actor: Actor }): Promise<Response> {
  const result = await refresh(ctx.actor.email)
  return json(result, 200, result.access_token, ctx.request)
}

function logoutRoute(): Response {
  const response = json({ message: 'Sessão encerrada' })
  response.headers.append('Set-Cookie', 'access_token=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0')
  return response
}

async function createUserRoute(ctx: { request: Request; actor: Actor }): Promise<Response> {
  const body = parse(userBody, await readBody(ctx.request))
  return json(await createUser(body, ctx.actor, metaOf(ctx.request)))
}

async function updateUserRoute(ctx: { request: Request; actor: Actor; params: string[] }): Promise<Response> {
  const body = parse(userUpdateBody, await readBody(ctx.request))
  return json(await updateUser(pathId(ctx.params[0] ?? ''), body, ctx.actor, metaOf(ctx.request)))
}

async function deleteUserRoute(ctx: { request: Request; actor: Actor; params: string[] }): Promise<Response> {
  await deleteUser(pathId(ctx.params[0] ?? ''), ctx.actor, metaOf(ctx.request))
  return new Response(null, { status: 204 })
}

function auditRoute(ctx: { url: URL }): Promise<Response> {
  return listAudit({
    action: ctx.url.searchParams.get('action') ?? undefined,
    userId: optionalInt(ctx.url, 'user_id'),
    entityType: ctx.url.searchParams.get('entity_type') ?? undefined,
    entityId: optionalInt(ctx.url, 'entity_id'),
    limit: pageOf(ctx.url).limit,
    offset: pageOf(ctx.url).skip,
  }).then(json)
}

function listBeneficiaryRoute(ctx: { url: URL; actor: Actor }): Promise<Response> {
  return listBeneficiaries(ctx.actor, pageOf(ctx.url), { includeOld: flag(ctx.url, 'include_old') }).then(json)
}

async function createBeneficiaryRoute(ctx: { request: Request; actor: Actor }): Promise<Response> {
  const body = parse(beneficiaryBody, await readBody(ctx.request))
  return json(await createBeneficiary(body, ctx.actor, metaOf(ctx.request)))
}

async function updateBeneficiaryRoute(ctx: { request: Request; actor: Actor }): Promise<Response> {
  const body = parse(beneficiaryBody.extend({ id: z.number().int().positive() }), await readBody(ctx.request))
  return json(await updateBeneficiary(body, ctx.actor, metaOf(ctx.request)))
}

async function deleteBeneficiaryRoute(ctx: { request: Request; actor: Actor; params: string[] }): Promise<Response> {
  await deleteBeneficiary(pathId(ctx.params[0] ?? ''), ctx.actor, metaOf(ctx.request))
  return json({ message: 'Beneficiario excluido' })
}

function searchNeighborhood(ctx: { url: URL; actor: Actor; params: string[] }): Promise<Response> {
  return searchBeneficiaries(ctx, 'neighborhood', ctx.params[0] ?? '')
}

function searchStreet(ctx: { url: URL; actor: Actor; params: string[] }): Promise<Response> {
  return searchBeneficiaries(ctx, 'street', ctx.params[0] ?? '')
}

async function searchBeneficiaries(ctx: { url: URL; actor: Actor }, field: 'neighborhood' | 'street', value: string): Promise<Response> {
  const [rows, total] = await listBeneficiaries(ctx.actor, pageOf(ctx.url), { [field]: decodeURIComponent(value) })
  return json({ beneficiaries: rows, total })
}

function listDistributionRoute(ctx: { url: URL; actor: Actor }): Promise<Response> {
  return listDistributions(ctx.actor, pageOf(ctx.url), { includeOld: flag(ctx.url, 'include_old') }).then(json)
}

async function createDistributionRoute(ctx: { request: Request; actor: Actor }): Promise<Response> {
  return json(await createDistribution(await distributionInput(ctx.request), ctx.actor, metaOf(ctx.request)))
}

async function updateDistributionRoute(ctx: { request: Request; actor: Actor }): Promise<Response> {
  const body = await distributionInput(ctx.request, true)
  return json(await updateDistribution(body, ctx.actor, metaOf(ctx.request)))
}

async function updateDistributionById(ctx: { request: Request; actor: Actor; params: string[] }): Promise<Response> {
  const body = await distributionInput(ctx.request, true)
  sameId(pathId(ctx.params[0] ?? ''), body.id)
  return json(await updateDistribution(body, ctx.actor, metaOf(ctx.request)))
}

function distributionsByBeneficiary(ctx: { url: URL; actor: Actor; params: string[] }): Promise<Response> {
  return listDistributions(ctx.actor, pageOf(ctx.url), { beneficiaryId: pathId(ctx.params[0] ?? '') }).then(json)
}

async function deleteDistributionRoute(ctx: { request: Request; actor: Actor; params: string[] }): Promise<Response> {
  await deleteDistribution(pathId(ctx.params[0] ?? ''), ctx.actor, metaOf(ctx.request))
  return json(true)
}

async function createStockRoute(ctx: { request: Request; actor: Actor }): Promise<Response> {
  return json(await createStock(parse(stockBody, await readBody(ctx.request)), ctx.actor, metaOf(ctx.request)))
}

async function updateStockRoute(ctx: { request: Request; actor: Actor; params: string[] }): Promise<Response> {
  const body = parse(stockBody.extend({ id: z.number().int().positive() }), await readBody(ctx.request))
  sameId(pathId(ctx.params[0] ?? ''), body.id)
  return json(await updateStock(body, ctx.actor, metaOf(ctx.request)))
}

async function patchStockRoute(ctx: { request: Request; actor: Actor; params: string[] }): Promise<Response> {
  const body = parse(metadataBody, await readBody(ctx.request))
  sameId(pathId(ctx.params[0] ?? ''), body.id)
  return json(await updateStockMetadata(body, ctx.actor, metaOf(ctx.request)))
}

async function deleteStockRoute(ctx: { request: Request; actor: Actor; params: string[] }): Promise<Response> {
  await deleteStock(pathId(ctx.params[0] ?? ''), ctx.actor, metaOf(ctx.request))
  return json(true)
}

async function createInputRoute(ctx: { request: Request; actor: Actor }): Promise<Response> {
  return json(await createInput(await movementInput(ctx.request), ctx.actor, metaOf(ctx.request)))
}

function inputsByStock(ctx: { url: URL; params: string[] }): Promise<Response> {
  return listInputs(pageOf(ctx.url), pathId(ctx.params[0] ?? '')).then(json)
}

async function updateInputRoute(ctx: { request: Request; actor: Actor; params: string[] }): Promise<Response> {
  const body = await movementInput(ctx.request, true)
  sameId(pathId(ctx.params[0] ?? ''), body.id)
  return json(await updateInput(body, ctx.actor, metaOf(ctx.request)))
}

async function deleteInputRoute(ctx: { request: Request; actor: Actor; params: string[] }): Promise<Response> {
  await deleteInput(pathId(ctx.params[0] ?? ''), ctx.actor, metaOf(ctx.request))
  return json(true)
}

function volumeRoute(ctx: { url: URL }): Promise<Response> {
  return distributionVolumeByMonth(reportFilters(ctx.url)).then(json)
}

function summaryRoute(ctx: { url: URL }): Promise<Response> {
  const filters = reportFilters(ctx.url)
  return distributionSummaryByRation(filters).then(json)
}

async function exportRoute(ctx: { url: URL; actor: Actor }): Promise<Response> {
  const format = ctx.url.searchParams.get('format')
  if (format !== 'csv' && format !== 'xlsx' && format !== 'pdf') {
    throw new DomainError('business', 'Formato inválido. Use csv, xlsx ou pdf.')
  }
  const filters = reportFilters(ctx.url)
  const report = await distributionVolumeByMonth(filters)
  let rationName: string | undefined
  if (filters.rationId != null) {
    try {
      rationName = (await getStock(filters.rationId)).name
    } catch (error) {
      if (!(error instanceof DomainError) || error.kind !== 'not_found') throw error
    }
  }
  const filename = reportFilename(report, format)
  const generatedAt = new Date()
  const body = format === 'csv'
    ? toCsv(report, generatedAt, ctx.actor.fullName)
    : format === 'xlsx'
      ? await toXlsx(report, generatedAt, ctx.actor.fullName, rationName)
      : await toPdf(report, generatedAt, ctx.actor.fullName, rationName)
  const type = format === 'csv'
    ? 'text/csv; charset=utf-8'
    : format === 'xlsx'
      ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      : 'application/pdf'
  return new Response(Buffer.from(body), { headers: { 'Content-Type': type, 'Content-Disposition': `attachment; filename="${filename}"` } })
}

async function distributionInput(request: Request, withId = false): Promise<DistributionInput & { id: number }> {
  const schema = withId ? distributionBody.extend({ id: z.number().int().positive() }) : distributionBody
  const body = parse(schema, await readBody(request))
  return { ...body, id: 'id' in body ? Number(body.id) : 0, date: timestamp(body.date), observations: body.observations ?? null }
}

async function movementInput(request: Request, withId = false): Promise<InputRecord & { id: number }> {
  const schema = withId ? inputBody.extend({ id: z.number().int().positive() }) : inputBody
  const body = parse(schema, await readBody(request))
  return { ...body, id: 'id' in body ? Number(body.id) : 0, date: timestamp(body.date) }
}

function reportFilters(url: URL): ReportFilters {
  return {
    year: optionalInt(url, 'year'),
    month: optionalInt(url, 'month'),
    rationId: optionalInt(url, 'ration_id'),
    beneficiaryId: optionalInt(url, 'beneficiary_id'),
    startDate: url.searchParams.get('start_date') ?? undefined,
    endDate: url.searchParams.get('end_date') ?? undefined,
  }
}

async function authenticate(request: Request): Promise<Actor> {
  const token = tokenFrom(request)
  if (!token) throw new DomainError('unauthorized', 'Credenciais inválidas')
  let email: string
  try {
    email = await readToken(token)
  } catch {
    throw new DomainError('unauthorized', 'Credenciais inválidas')
  }
  const user = await findUserByEmail(email)
  if (!user) throw new DomainError('unauthorized', 'Credenciais inválidas')
  return { id: user.id, email: user.email, fullName: user.fullName, role: user.role }
}

function requireAdmin(actor: Actor, area: 'users' | 'audit'): void {
  if (actor.role === 'administrador') return
  throw new DomainError('forbidden', area === 'users'
    ? 'Acesso negado. Apenas administradores podem gerenciar usuários.'
    : 'Acesso negado. Apenas administradores podem acessar os logs de auditoria.')
}

function emptyActor(): Actor {
  return { id: 0, email: '', fullName: '', role: '' }
}

function tokenFrom(request: Request): string | null {
  const header = request.headers.get('authorization')
  if (header?.toLowerCase().startsWith('bearer ')) return header.slice(7).trim()
  const cookie = request.headers.get('cookie') ?? ''
  const found = cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith('access_token='))
  return found ? decodeURIComponent(found.slice('access_token='.length)) : null
}

function metaOf(request: Request): RequestMeta {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  return { ip: forwarded || '127.0.0.1', userAgent: request.headers.get('user-agent') }
}

async function readBody(request: Request): Promise<unknown> {
  const type = request.headers.get('content-type') ?? ''
  if (type.includes('application/x-www-form-urlencoded') || type.includes('multipart/form-data')) {
    const form = await request.formData()
    return Object.fromEntries([...form.entries()].map(([key, value]) => [key, String(value)]))
  }
  const text = await request.text()
  if (!text) return {}
  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new DomainError('validation', 'JSON inválido')
  }
}

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value)
  if (!result.success) throw new DomainError('validation', 'Dados inválidos')
  return result.data
}

function timestamp(value: string): string {
  const match = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::(\d{2}))?/.exec(value)
  if (!match) throw new DomainError('validation', 'Data inválida')
  return `${match[1]} ${match[2]}:${match[3] ?? '00'}`
}

function pageOf(url: URL): Page {
  const skip = namedNumber(url, 'skip', 0)
  const limit = namedNumber(url, 'limit', 1000)
  if (!Number.isInteger(skip) || skip < 0 || !Number.isInteger(limit) || limit < 1 || limit > 1000) {
    throw new DomainError('validation', 'Paginação inválida')
  }
  return { skip, limit }
}

function namedNumber(url: URL, name: string, fallback: number): number {
  const value = url.searchParams.get(name)
  if (value == null || value === '') return fallback
  return Number(value)
}

function optionalInt(url: URL, name: string): number | undefined {
  const value = url.searchParams.get(name)
  if (value == null || value === '') return undefined
  if (!/^-?\d+$/.test(value)) throw new DomainError('validation', `${name} inválido`)
  return Number(value)
}

function flag(url: URL, name: string): boolean {
  const value = url.searchParams.get(name)
  return value === 'true' || value === '1'
}

function pathId(value: string): number {
  if (!/^\d+$/.test(value)) throw new DomainError('validation', 'Identificador inválido')
  return Number(value)
}

function sameId(routeId: number, bodyId: number): void {
  if (routeId !== bodyId) throw new DomainError('business', 'ID da rota não corresponde ao ID do corpo da requisição')
}

function json(body: unknown, status = 200, token?: string, request?: Request): Response {
  const response = Response.json(body, { status })
  if (token) {
    const minutes = Number(process.env.ACCESS_TOKEN_EXPIRE_MINUTES || 30)
    const secure = request?.url.startsWith('https:') ? '; Secure' : ''
    response.headers.append('Set-Cookie', `access_token=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${minutes * 60}${secure}`)
  }
  return response
}

function fail(error: unknown): Response {
  if (error instanceof DomainError) {
    const headers = new Headers()
    if (error.kind === 'unauthorized') headers.set('WWW-Authenticate', 'Bearer')
    return Response.json({ detail: error.message }, { status: statusFor(error.kind), headers })
  }
  console.error(error)
  return Response.json({ detail: 'Erro interno do servidor' }, { status: 500 })
}

export type { BeneficiaryInput, DistributionInput, InputRecord, StockInput }
