# react-remote-combo

[![npm version](https://img.shields.io/npm/v/react-remote-combo.svg)](https://www.npmjs.com/package/react-remote-combo)
[![npm downloads](https://img.shields.io/npm/dw/react-remote-combo.svg)](https://www.npmjs.com/package/react-remote-combo)
[![CI](https://github.com/Elgedawy31/react-remote-combo/actions/workflows/ci.yml/badge.svg)](https://github.com/Elgedawy31/react-remote-combo/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/react-remote-combo.svg)](https://github.com/Elgedawy31/react-remote-combo/blob/master/LICENSE)

Headless-first remote autocomplete for React with debounced search and paginated results.  
Use the optional UI component (`UiAutocomplete`) or stay fully headless with hooks.

## Features

- Remote search with infinite pagination
- Debounced search input
- Single and multi-select modes (`multiple`)
- Custom rendering: `renderOption`, `renderEmpty`, `renderLoading`, `renderError`
- Optional icon slots: `loading`, `clear`, `check`, `chevron`
- Style overrides: `className`, `popoverContentClassName`, `commandListClassName`, `clearButtonClassName`
- Translatable built-in text with `labels` (loading, load more, retry, aria labels)
- Full keyboard support, with the active option announced to screen readers
- RTL-ready: logical spacing and mirrored icons, works under `dir="rtl"`
- Theme colours (`primary`, `muted-foreground`, `accent`) so dark mode follows your app
- TypeScript-first API and exported types

## Installation

```bash
npm install react-remote-combo @tanstack/react-query @radix-ui/react-popover cmdk
```

Works with React 18 and 19. `@tanstack/react-query`, `@radix-ui/react-popover` and `cmdk` are peer dependencies. All three are required, even if you only use the hooks.

`UiAutocomplete` is styled with Tailwind CSS classes. See [Tailwind CSS v4](#tailwind-css-v4) for the setup.

## Demo

Try it live: https://codesandbox.io/p/sandbox/gw72f4

## Quick Example

Wrap your app with `QueryClientProvider` before using the component.

```tsx
import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  UiAutocomplete,
  type OptionType,
  type FetchPaginatedPageArgs,
  type PaginatedApiResponse,
} from 'react-remote-combo'

const queryClient = new QueryClient()

function App() {
  const [value, setValue] = useState<OptionType | null>(null)

  const fetchPage = async (
    args: FetchPaginatedPageArgs,
  ): Promise<PaginatedApiResponse<Record<string, unknown>>> => {
    type UserRow = { id: number; name: string; email: string; username: string }

    const res = await fetch('https://jsonplaceholder.typicode.com/users', {
      signal: args.signal,
    })
    const users = (await res.json()) as UserRow[]
    const expandedUsers = Array.from({ length: 10 }, (_, groupIndex) =>
      users.map((user, index) => ({
        ...user,
        id: groupIndex * users.length + index + 1,
        name: `${user.name} ${groupIndex + 1}`,
        email: user.email.replace('@', `+${groupIndex + 1}@`),
        username: `${user.username}${groupIndex + 1}`,
      })),
    ).flat()

    const term = args.searchTerm.trim().toLowerCase()
    const filtered = term
      ? expandedUsers.filter((user) => user.name.toLowerCase().includes(term))
      : expandedUsers
    const start = (args.page - 1) * args.pageSize
    const end = start + args.pageSize
    const pageData = filtered.slice(start, end)
    const lastPage = Math.max(1, Math.ceil(filtered.length / args.pageSize))

    return {
      data: pageData,
      pagination: {
        total: filtered.length,
        current_page: args.page,
        last_page: lastPage,
        per_page: args.pageSize,
      },
    }
  }

  return (
    <QueryClientProvider client={queryClient}>
      <UiAutocomplete
        queryKey={['items']}
        fetchPage={fetchPage}
        value={value}
        onChange={setValue}
        placeholder="Search items..."
        pageSize={10}
      />
    </QueryClientProvider>
  )
}
```

Multi-select mode:

```tsx
const [users, setUsers] = useState<OptionType[]>([])

<UiAutocomplete
  multiple
  queryKey={['items']}
  fetchPage={fetchPage}
  value={users}
  onChange={setUsers}
  pageSize={10}
/>
```

## API

### `UiAutocomplete`

Required props:

- `queryKey: readonly unknown[]`
- `fetchPage: FetchPaginatedPage<Record<string, unknown>>`
- `value: OptionType | null` (single) or `OptionType[]` (multiple)
- `onChange: (value) => void` matching the selected mode

Optional props:

- Data/search: `pageSize`, `searchParam`, `nameKey`, `idKey`, `additionalParams`, `debounceMs`
- Behavior: `multiple`, `triggerOnFocus` (default: `true`), `disabled`, `clearable`
- Render customization: `renderOption`, `renderEmpty`, `renderLoading`, `renderError`
- Label/value mapping: `getOptionLabel`, `getOptionValue`
- Forms: `id`, `name`, `onBlur`, `aria-invalid`, `aria-describedby`, `aria-label`, `aria-labelledby`
- Styling: `className`, `popoverContentClassName`, `commandListClassName`, `clearButtonClassName`
- Text: `labels` (partial `UiAutocompleteLabels`, English defaults in `defaultUiAutocompleteLabels`)
- Icon slots: `icons?: { loading?: ReactNode; clear?: ReactNode; check?: ReactNode; chevron?: ReactNode }`

### `usePaginatedSearch`

Thin adapter hook for custom UIs.

Options:

- `queryKey`, `fetchPage`
- `pageSize`, `searchParam`, `nameKey`, `idKey`, `additionalParams`, `debounceMs`

Returns:

- `options`
- `isLoading`, `isError`, `error`
- `fetchNextPage`, `hasNextPage`, `isFetchingNextPage`, `isFetchNextPageError`
- `searchTerm`, `handleSearchChange`, `refetch`

### Types

- `OptionType`
- `PaginatedApiResponse<T>`
- `FetchPaginatedPageArgs`
- `FetchPaginatedPage<T>`

## Forms

With React Hook Form:

```tsx
<label htmlFor="user">User</label>
<Controller
  name="user"
  control={control}
  rules={{ required: true }}
  render={({ field, fieldState }) => (
    <UiAutocomplete
      {...field}
      id="user"
      aria-invalid={fieldState.invalid}
      queryKey={['users']}
      fetchPage={fetchPage}
    />
  )}
/>
```

In a plain `<form>`, `name` submits the selected option's value (its `id` by default), with one entry per item in `multiple` mode.

## Keyboard

Focus stays in the input while the list is open.

- `ArrowDown` / `ArrowUp`: open the list, then move between options
- `Enter`: select the highlighted option, or retry after a failed request
- `Escape`: close the list
- `Tab`: move to the clear and remove buttons, then to the next field

While the list is closed, `Enter` submits the surrounding form as usual.

## Translations and RTL

Every built-in string can be replaced. Pass only the keys you need:

```tsx
<UiAutocomplete
  queryKey={['groups']}
  fetchPage={fetchPage}
  value={value}
  onChange={setValue}
  placeholder="ابحث عن مجموعة"
  emptyMessage="لا توجد نتائج"
  labels={{
    loading: 'جارٍ التحميل…',
    loadMore: 'تحميل المزيد',
    retry: 'إعادة المحاولة',
    loadFailed: 'تعذر تحميل الخيارات',
    genericError: 'حدث خطأ ما',
    clearSelection: 'مسح الاختيار',
    expandOptions: 'عرض الخيارات',
    collapseOptions: 'إخفاء الخيارات',
    removeItem: (label) => `إزالة ${label}`,
  }}
/>
```

Spacing uses logical properties (`ps-*`, `pe-*`, `inset-inline-end`), so the component mirrors itself inside `dir="rtl"`.

### Tailwind CSS v4

The UI component ships Tailwind class names. Let Tailwind scan the package so those classes are generated:

```css
@import "tailwindcss";
@source "../node_modules/react-remote-combo/dist";
```

Colours come from the same theme tokens as shadcn/ui. If your app already uses shadcn/ui, there is nothing to add. Otherwise define them, or the popover background and the highlighted option will not be visible:

```css
@theme {
  --color-background: #ffffff;
  --color-foreground: #18181b;
  --color-popover: #ffffff;
  --color-popover-foreground: #18181b;
  --color-primary: #2563eb;
  --color-primary-foreground: #ffffff;
  --color-accent: #f4f4f5;
  --color-accent-foreground: #18181b;
  --color-muted-foreground: #71717a;
  --color-destructive: #dc2626;
  --color-input: #e4e4e7;
  --color-border: #e4e4e7;
  --color-ring: #a1a1aa;
}
```

## Custom UI (Headless)

Use `usePaginatedSearch` when you want full UI control:

```tsx
const {
  options,
  searchTerm,
  handleSearchChange,
  fetchNextPage,
  hasNextPage,
  isLoading,
  isError,
  error,
} = usePaginatedSearch({
  queryKey: ['users'],
  fetchPage,
})
```

## Development

```bash
npm install
npm run dev    # demo page
npm test
npm run lint
npm run build
```

## Links

- GitHub: https://github.com/elgedawy31/react-remote-combo
- npm: https://www.npmjs.com/package/react-remote-combo
- Changelog: https://github.com/Elgedawy31/react-remote-combo/blob/master/CHANGELOG.md

## License

[MIT](https://github.com/Elgedawy31/react-remote-combo/blob/master/LICENSE)
