import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { usePaginatedSearch, type FetchPaginatedPage } from '../src/lib'
import { createWrapper, pageOf, users } from './helpers'

type Row = Record<string, unknown>

const setup = (fetchPage: FetchPaginatedPage<Row>, options = {}) =>
  renderHook(() => usePaginatedSearch({ queryKey: ['t'], fetchPage, debounceMs: 20, ...options }), {
    wrapper: createWrapper(),
  }).result

describe('usePaginatedSearch', () => {
  it('loads pages until the last one', async () => {
    const result = setup(pageOf(users))
    await waitFor(() => expect(result.current.options).toHaveLength(10))
    for (const total of [20, 25]) {
      act(() => void result.current.fetchNextPage())
      await waitFor(() => expect(result.current.options).toHaveLength(total))
    }
    expect(result.current.hasNextPage).toBe(false)
  })

  it('sends one request for a burst of typing', async () => {
    const fetchPage = vi.fn(pageOf(users))
    const result = setup(fetchPage)
    await waitFor(() => expect(result.current.options).toHaveLength(10))
    for (const text of ['User 2', 'User 25']) act(() => result.current.handleSearchChange(text))
    await waitFor(() => expect(result.current.options).toHaveLength(1))
    expect(fetchPage.mock.calls.map(([args]) => args.searchTerm)).toEqual(['', 'User 25'])
  })

  it('uses idKey and nameKey even when items have their own id and name', async () => {
    const result = setup(pageOf([{ id: 1, name: 'internal', code: 'EG', title: 'Egypt' }]), {
      idKey: 'code',
      nameKey: 'title',
    })
    await waitFor(() => expect(result.current.options[0]).toMatchObject({ id: 'EG', name: 'Egypt' }))
  })

  it('keeps the original id type by default', async () => {
    const result = setup(pageOf(users))
    await waitFor(() => expect(result.current.options[0]?.id).toBe(1))
  })

  it('reports a malformed response as an error', async () => {
    const result = setup((async () => ({ data: [] })) as unknown as FetchPaginatedPage<Row>)
    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})
