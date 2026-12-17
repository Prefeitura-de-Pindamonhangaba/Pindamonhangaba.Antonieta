import type { ReactNode } from 'react'
import { Shell } from '@/shared/components/shell'

export default function AppLayout({ children }: { children: ReactNode }) {
  return <Shell>{children}</Shell>
}
