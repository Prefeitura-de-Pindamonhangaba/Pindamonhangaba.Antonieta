import { NextResponse, type NextRequest } from 'next/server'
import { readToken } from '@/shared/lib/auth/token'

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  if (pathname.startsWith('/api')) return NextResponse.next()
  const token = request.cookies.get('access_token')?.value
  let signedIn = false
  if (token) {
    try {
      await readToken(token)
      signedIn = true
    } catch {
      signedIn = false
    }
  }
  if (pathname === '/login') {
    return signedIn ? NextResponse.redirect(new URL('/dashboard', request.url)) : NextResponse.next()
  }
  if (!signedIn) return NextResponse.redirect(new URL('/login', request.url))
  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|logo.svg).*)'],
}
