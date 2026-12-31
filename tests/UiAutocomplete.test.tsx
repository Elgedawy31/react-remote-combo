import { createRef, useState } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { UiAutocomplete, type FetchPaginatedPageArgs, type OptionType, type UiAutocompleteProps } from '../src/lib'
import { createWrapper, pageOf, users } from './helpers'

type Extra = Partial<
  Pick<
    UiAutocompleteProps,
    'fetchPage' | 'labels' | 'disabled' | 'id' | 'name' | 'onBlur' | 'aria-invalid' | 'aria-describedby'
  >
>
const base = { queryKey: ['t'], fetchPage: pageOf(users), debounceMs: 10, placeholder: 'Pick a user' }

function Single(props: Extra) {
  const [value, setValue] = useState<OptionType | null>(null)
  return <UiAutocomplete {...base} {...props} value={value} onChange={setValue} />
}

function Multi(props: Extra) {
  const [value, setValue] = useState<OptionType[]>([])
  return <UiAutocomplete {...base} {...props} multiple value={value} onChange={setValue} />
}

const input = () => screen.getByRole<HTMLInputElement>('combobox')
const isOpen = () => input().getAttribute('aria-expanded') === 'true'
const activeOption = () =>
  document.getElementById(input().getAttribute('aria-activedescendant') ?? '')?.textContent

describe('UiAutocomplete', () => {
  it('keeps focus in the input when opened with Tab', async () => {
    const user = userEvent.setup()
    render(<Single />, { wrapper: createWrapper() })
    await user.tab()
    await screen.findByRole('option', { name: 'User 1' })
    expect(document.activeElement).toBe(input())
    await user.keyboard('User 25')
    expect(input().value).toBe('User 25')
    await waitFor(() => expect(activeOption()).toBe('User 25'))
  })

  it('selects with the arrow keys and Enter', async () => {
    const user = userEvent.setup()
    render(<Single />, { wrapper: createWrapper() })
    await user.tab()
    await waitFor(() => expect(activeOption()).toBe('User 1'))
    await user.keyboard('{ArrowDown}')
    expect(activeOption()).toBe('User 2')
    await user.keyboard('{Enter}')
    expect(input().value).toBe('User 2')
    expect(isOpen()).toBe(false)
  })

  it('closes with Escape and reopens with an arrow key', async () => {
    const user = userEvent.setup()
    render(<Single />, { wrapper: createWrapper() })
    await user.tab()
    await user.keyboard('{Escape}')
    expect(isOpen()).toBe(false)
    expect(document.activeElement).toBe(input())
    await user.keyboard('{ArrowDown}')
    expect(isOpen()).toBe(true)
  })

  it('submits the form with Enter only while the list is closed', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault())
    render(
      <form onSubmit={onSubmit}>
        <Single />
        <button type="submit">Send</button>
      </form>,
      { wrapper: createWrapper() },
    )
    await user.tab()
    await waitFor(() => expect(activeOption()).toBe('User 1'))
    await user.keyboard('{Enter}')
    expect(onSubmit).not.toHaveBeenCalled()
    await user.keyboard('{Enter}')
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('adds, removes and clears values in multiple mode', async () => {
    const user = userEvent.setup()
    render(<Multi />, { wrapper: createWrapper() })
    await user.click(input())
    await user.click(await screen.findByRole('option', { name: 'User 1' }))
    await user.click(screen.getByRole('option', { name: 'User 3' }))
    expect(isOpen()).toBe(true)
    screen.getByRole('button', { name: 'Remove User 1' }).focus()
    await user.keyboard('{Enter}')
    expect(screen.queryByRole('button', { name: 'Remove User 1' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Remove User 3' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Clear selection' }))
    expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull()
  })

  it('moves the highlight to the first new option after loading more', async () => {
    const user = userEvent.setup()
    render(<Single fetchPage={pageOf(users.slice(0, 15))} />, { wrapper: createWrapper() })
    await user.tab()
    await waitFor(() => expect(activeOption()).toBe('User 1'))
    await user.keyboard('{ArrowDown}'.repeat(10))
    await user.keyboard('{Enter}')
    await waitFor(() => expect(activeOption()).toBe('User 11'))
  })

  it('retries a failed request with Enter', async () => {
    const user = userEvent.setup()
    const fetchPage = vi.fn(pageOf(users)).mockRejectedValueOnce(new Error('offline'))
    render(<Single fetchPage={fetchPage} />, { wrapper: createWrapper() })
    await user.tab()
    await screen.findByText('offline')
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('option', { name: 'User 1' })).toBeTruthy()
  })

  it('keeps the loaded options when the next page fails, and retries only that page', async () => {
    const user = userEvent.setup()
    let online = false
    const fetchPage = vi.fn(async (args: FetchPaginatedPageArgs) => {
      if (args.page === 2 && !online) throw new Error('offline')
      return pageOf(users)(args)
    })
    const pages = () => fetchPage.mock.calls.map(([args]) => args.page)
    render(<Single fetchPage={fetchPage} />, { wrapper: createWrapper() })
    await user.click(input())
    await user.click(await screen.findByRole('option', { name: 'Load More' }))
    const retry = await screen.findByRole('option', { name: /Retry/ })
    expect(screen.getByRole('option', { name: 'User 1' })).toBeTruthy()

    // Scrolling must not repeat the failed request
    fireEvent.scroll(screen.getByRole('listbox'))
    expect(pages()).toEqual([1, 2])

    online = true
    await user.click(retry)
    expect(await screen.findByRole('option', { name: 'User 11' })).toBeTruthy()
    expect(pages()).toEqual([1, 2, 2])
  })

  it('selects with Enter after the next page fails', async () => {
    const user = userEvent.setup()
    const fetchPage = async (args: FetchPaginatedPageArgs) => {
      if (args.page === 2) throw new Error('offline')
      return pageOf(users)(args)
    }
    render(<Single fetchPage={fetchPage} />, { wrapper: createWrapper() })
    await user.click(input())
    await user.click(await screen.findByRole('option', { name: 'Load More' }))
    await screen.findByRole('option', { name: /Retry/ })
    await user.keyboard('{ArrowUp}')
    expect(activeOption()).toBe('User 10')
    await user.keyboard('{Enter}')
    expect(input().value).toBe('User 10')
  })

  it('connects to a label and passes the error state to the input', () => {
    render(
      <>
        <label htmlFor="owner">Owner</label>
        <Single id="owner" aria-invalid aria-describedby="owner-error" />
      </>,
      { wrapper: createWrapper() },
    )
    expect(screen.getByLabelText('Owner')).toBe(input())
    expect(input().getAttribute('aria-invalid')).toBe('true')
    expect(input().getAttribute('aria-describedby')).toBe('owner-error')
  })

  it('submits the selected values under its name', async () => {
    const user = userEvent.setup()
    render(
      <form data-testid="form">
        <Multi name="users" />
      </form>,
      { wrapper: createWrapper() },
    )
    const submitted = () => new FormData(screen.getByTestId<HTMLFormElement>('form')).getAll('users')
    await user.click(input())
    expect(submitted()).toEqual([])
    await user.click(await screen.findByRole('option', { name: 'User 1' }))
    await user.click(screen.getByRole('option', { name: 'User 3' }))
    expect(submitted()).toEqual(['1', '3'])
  })

  it('calls onBlur only when focus leaves the whole field', async () => {
    const user = userEvent.setup()
    const onBlur = vi.fn()
    const fetchPage = vi.fn(pageOf(users)).mockRejectedValueOnce(new Error('offline'))
    render(
      <>
        <Single onBlur={onBlur} fetchPage={fetchPage} />
        <button type="button">Next</button>
      </>,
      { wrapper: createWrapper() },
    )
    await user.click(input())
    await user.click(await screen.findByRole('button', { name: 'Retry' }))
    await user.click(await screen.findByRole('option', { name: 'User 1' }))
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Clear selection' }))
    expect(onBlur).not.toHaveBeenCalled()
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Next' }))
    expect(onBlur).toHaveBeenCalledTimes(1)
  })

  it('forwards ref to the input', () => {
    const ref = createRef<HTMLInputElement>()
    render(<UiAutocomplete {...base} ref={ref} value={null} onChange={() => {}} />, { wrapper: createWrapper() })
    expect(ref.current).toBe(input())
  })

  it('translates built-in text and stays closed when disabled', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<Single labels={{ loadMore: 'المزيد' }} />, { wrapper: createWrapper() })
    await user.click(input())
    expect(await screen.findByText('المزيد')).toBeTruthy()
    unmount()
    render(<Single disabled />, { wrapper: createWrapper() })
    await user.click(input())
    expect(isOpen()).toBe(false)
  })
})
