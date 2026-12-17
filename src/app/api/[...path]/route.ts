import { handle } from '@/modules/api/dispatch'

async function route(request: Request): Promise<Response> {
  return handle(request)
}

export const GET = route
export const POST = route
export const PUT = route
export const PATCH = route
export const DELETE = route
