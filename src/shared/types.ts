export type Actor = {
  id: number
  email: string
  fullName: string
  role: string
}

export type RequestMeta = {
  ip: string
  userAgent: string | null
}

export type Page = { skip: number; limit: number }
