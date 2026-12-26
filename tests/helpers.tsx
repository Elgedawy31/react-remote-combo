import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { FetchPaginatedPageArgs } from '../src/lib'

type Row = Record<string, unknown>

export const users: Row[] = Array.from({ length: 25 }, (_, i) => ({ id: i + 1, name: `User ${i + 1}` }))

export const pageOf =
  (rows: Row[]) =>
  async ({ page, pageSize, searchTerm }: FetchPaginatedPageArgs) => {
    const found = rows.filter((row) => String(row.name).includes(searchTerm))
    return {
      data: found.slice((page - 1) * pageSize, page * pageSize),
      pagination: {
        total: found.length,
        current_page: page,
        last_page: Math.max(1, Math.ceil(found.length / pageSize)),
        per_page: pageSize,
      },
    }
  }

export function createWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }
}
