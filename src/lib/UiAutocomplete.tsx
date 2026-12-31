import React, { useRef, useState, useCallback, useEffect, useImperativeHandle, useMemo } from 'react'
import type { ReactNode } from 'react'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from 'cmdk'
import { Input } from './primitives/input'
import { Popover, PopoverAnchor, PopoverContent } from './primitives/popover'
import { cn } from './cn'
import { usePaginatedSearch, type FetchPaginatedPage } from './usePaginatedSearch'
import type { MultiSelectValue, OptionType, SingleSelectValue } from './types'
import { defaultGetOptionLabel, defaultGetOptionValue } from './optionDefaults'
import { defaultUiAutocompleteLabels, type UiAutocompleteLabels } from './labels'

const LOAD_MORE_VALUE = '__react-remote-combo-load-more__'
const CMDK_KEYS = new Set(['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter'])
const FOCUSABLE_SELECTOR = 'a, button, input, select, textarea, [contenteditable="true"]'

const DefaultLoadingIcon = (
  <svg
    className="h-4 w-4 animate-spin text-muted-foreground"
    viewBox="0 0 24 24"
    fill="none"
  >
    <circle
      cx="12"
      cy="12"
      r="10"
      stroke="currentColor"
      strokeWidth="4"
      opacity="0.2"
    />
    <path
      d="M22 12a10 10 0 0 1-10 10"
      stroke="currentColor"
      strokeWidth="4"
    />
  </svg>
)

const DefaultClearIcon = (
  <svg className="h-4 w-4" viewBox="0 0 24 24">
    <path
      d="M6 6l12 12M18 6L6 18"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
)

const DefaultCheckIcon = (
  <svg
    className="h-4 w-4 text-primary"
    viewBox="0 0 24 24"
    fill="none"
  >
    <path
      d="M5 13l4 4L19 7"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

const DefaultChevronDown = (
  <svg className="h-4 w-4 text-muted-foreground" viewBox="0 0 24 24" fill="none">
    <path
      d="M6 9l6 6 6-6"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

const DefaultArrowRight = (
  <svg className="h-4 w-4 text-muted-foreground rtl:-scale-x-100" viewBox="0 0 24 24">
    <path
      d="M9 6l6 6-6 6"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

function DefaultLoadingState({
  icon,
  spinnerStyle,
  label,
}: {
  icon: ReactNode
  spinnerStyle: React.CSSProperties
  label: string
}) {
  return (
    <div className="flex items-center justify-center gap-2 p-6 text-sm text-muted-foreground">
      <span className="inline-flex items-center justify-center" style={spinnerStyle}>
        {icon}
      </span>
      <span>{label}</span>
    </div>
  )
}

function DefaultEmptyState({ message }: { message: string }) {
  return (
    <div className="flex items-center justify-center p-4 text-sm text-muted-foreground">
      <CommandEmpty>{message}</CommandEmpty>
    </div>
  )
}

function DefaultQueryError({
  error,
  onRetry,
  labels,
}: {
  error: unknown
  onRetry: () => void
  labels: UiAutocompleteLabels
}) {
  const message = error instanceof Error ? error.message : labels.genericError
  return (
    <div className="flex flex-col gap-2 p-4 text-sm">
      <p className="font-medium text-destructive">{labels.loadFailed}</p>
      <p className="text-muted-foreground">{message}</p>
      <button
        type="button"
        className="self-start rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
        onClick={() => onRetry()}
      >
        {labels.retry}
      </button>
    </div>
  )
}

interface UiAutocompleteBaseProps {
  queryKey: readonly unknown[]
  fetchPage: FetchPaginatedPage<Record<string, unknown>>
  placeholder?: string
  /** Id of the input, so a `<label htmlFor>` can point at it */
  id?: string
  /** Submits the selected value(s) with the surrounding form, under this name */
  name?: string
  /** Called when focus leaves the whole field, not when it moves to its own buttons or list */
  onBlur?: (event: React.FocusEvent<HTMLElement>) => void
  'aria-invalid'?: React.AriaAttributes['aria-invalid']
  'aria-describedby'?: string
  'aria-label'?: string
  'aria-labelledby'?: string
  pageSize?: number
  searchParam?: string
  nameKey?: string
  idKey?: string
  /** Merged onto the trigger input (existing API) */
  className?: string
  disabled?: boolean
  emptyMessage?: string
  triggerOnFocus?: boolean
  additionalParams?: Record<string, string | number | undefined>
  debounceMs?: number
  /** Override displayed text for an option (list + trigger when selected) */
  getOptionLabel?: (item: OptionType) => string
  /** Override identity for keys and selection compare (default: `item.id`) */
  getOptionValue?: (item: OptionType) => string | number
  /** Custom row content; default uses `getOptionLabel` */
  renderOption?: (item: OptionType, selected: boolean) => ReactNode
  /** Shown when there are no options and not loading/error */
  renderEmpty?: () => ReactNode
  /** Shown while the first page is loading (no rows yet) */
  renderLoading?: () => ReactNode
  /** Shown when loading fails and there are no options to show */
  renderError?: (error: unknown) => ReactNode
  /** Show clear control when `value` is set (default: `true`) */
  clearable?: boolean
  /** Extra classes for the popover panel */
  popoverContentClassName?: string
  /** Extra classes for the scrollable list region */
  commandListClassName?: string
  /** Extra classes for the clear button */
  clearButtonClassName?: string
  /** Override any built-in text (loading, load more, retry, aria labels…) */
  labels?: Partial<UiAutocompleteLabels>
  /** Optional icon slots for UI customization */
  icons?: {
    loading?: ReactNode
    clear?: ReactNode
    check?: ReactNode
    chevron?: ReactNode
  }
}

interface UiAutocompleteSingleProps extends UiAutocompleteBaseProps {
  multiple?: false
  value: SingleSelectValue
  onChange: (value: SingleSelectValue) => void
}

interface UiAutocompleteMultiProps extends UiAutocompleteBaseProps {
  multiple: true
  value: MultiSelectValue
  onChange: (value: MultiSelectValue) => void
}

export type UiAutocompleteProps = UiAutocompleteSingleProps | UiAutocompleteMultiProps

export const UiAutocomplete = React.forwardRef<HTMLInputElement | null, UiAutocompleteProps>(
  (
    {
      queryKey,
      fetchPage,
      onChange,
      value,
      placeholder = 'Select an option',
      id,
      name,
      onBlur,
      'aria-invalid': ariaInvalid,
      'aria-describedby': ariaDescribedby,
      'aria-label': ariaLabel,
      'aria-labelledby': ariaLabelledby,
      pageSize,
      searchParam,
      nameKey,
      idKey,
      className,
      disabled,
      emptyMessage = 'No results found.',
      triggerOnFocus = true,
      additionalParams = {},
      debounceMs,
      getOptionLabel,
      getOptionValue,
      renderOption,
      renderEmpty,
      renderLoading,
      renderError,
      clearable = true,
      popoverContentClassName,
      commandListClassName,
      clearButtonClassName,
      icons,
      labels: labelOverrides,
      multiple = false,
    },
    ref,
  ) => {
    const labels = useMemo<UiAutocompleteLabels>(
      () => ({ ...defaultUiAutocompleteLabels, ...labelOverrides }),
      [labelOverrides],
    )
    const [open, setOpen] = useState(false)
    const [isTyping, setIsTyping] = useState(false)
    const [highlighted, setHighlighted] = useState('')
    // How many options were loaded when "Load more" was highlighted
    const [loadMoreIndex, setLoadMoreIndex] = useState(0)
    const [activeItem, setActiveItem] = useState<HTMLElement | null>(null)
    const labelOf = useMemo(
      () => getOptionLabel ?? defaultGetOptionLabel,
      [getOptionLabel],
    )
    const valueOf = useMemo(() => getOptionValue ?? defaultGetOptionValue, [getOptionValue])

    const inputRef = useRef<HTMLInputElement>(null)
    const anchorRef = useRef<HTMLDivElement>(null)
    const listRef = useRef<HTMLDivElement>(null)

    const {
      options,
      fetchNextPage,
      hasNextPage,
      isFetchingNextPage,
      isFetchNextPageError,
      isLoading,
      isError,
      error,
      refetch,
      handleSearchChange,
      searchTerm,
    } = usePaginatedSearch({
      queryKey,
      fetchPage,
      pageSize,
      searchParam,
      nameKey,
      idKey,
      additionalParams,
      debounceMs,
    })
    // A later page or a background refresh can fail while loaded options are still usable
    const showError = isError && options.length === 0
    const selectedItems = useMemo<OptionType[]>(
      () => (Array.isArray(value) ? value : value != null ? [value] : []),
      [value],
    )
    const selectedSingleValue = Array.isArray(value) ? null : value
    const displayValue = multiple
      ? searchTerm
      : isTyping
        ? searchTerm
        : selectedSingleValue != null
          ? labelOf(selectedSingleValue)
          : ''

    useImperativeHandle(ref, () => inputRef.current!)

    const isOptionSelected = useCallback(
      (opt: OptionType) =>
        selectedItems.some((item) => String(valueOf(item)) === String(valueOf(opt))),
      [selectedItems, valueOf],
    )

    const handleScroll = useCallback(
      (e: React.UIEvent<HTMLDivElement>) => {
        const target = e.currentTarget
        if (
          target.scrollHeight - target.scrollTop <= target.clientHeight + 50 &&
          hasNextPage &&
          !isFetchingNextPage &&
          // After a failure, wait for the user to retry instead of asking again on every scroll
          !isFetchNextPageError
        ) {
          fetchNextPage()
        }
      },
      [fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError],
    )

    const handleOpenChange = useCallback(
      (newOpen: boolean) => {
        if (!newOpen) {
          setIsTyping(false)
          setHighlighted('')
          handleSearchChange('')
        }
        setOpen(newOpen)
      },
      [handleSearchChange],
    )

    // The highlight always points at a rendered row. When "Load more" brings a page in,
    // it moves to the first new option; when results replace the old ones, to the first.
    const optionValues = options.map((option) => String(valueOf(option)))
    const highlightedValue =
      highlighted === LOAD_MORE_VALUE
        ? (optionValues[loadMoreIndex] ?? (hasNextPage ? LOAD_MORE_VALUE : (optionValues.at(-1) ?? '')))
        : optionValues.includes(highlighted)
          ? highlighted
          : (optionValues[0] ?? '')

    // cmdk only scrolls to rows the user moves to, not to the one we picked for them
    const movedPastLoadMore = highlighted === LOAD_MORE_VALUE && highlightedValue !== LOAD_MORE_VALUE
    useEffect(() => {
      if (movedPastLoadMore) activeItem?.scrollIntoView({ block: 'nearest' })
    }, [movedPastLoadMore, activeItem])

    const handleHighlightChange = (next: string) => {
      setHighlighted(next)
      setLoadMoreIndex(options.length)
    }

    // cmdk handles every keydown that reaches <Command>. Keep the ones it must not take:
    // caret movement, form submit while closed, and keys pressed on inner buttons.
    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.nativeEvent.isComposing) return

      if (e.target !== inputRef.current) {
        if (CMDK_KEYS.has(e.key)) e.stopPropagation()
        return
      }

      if (e.key === 'Home' || e.key === 'End') {
        e.stopPropagation()
      } else if (!open) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault()
          setOpen(true)
        } else if (e.key === 'Enter') {
          e.stopPropagation()
        }
      } else if (e.key === 'Enter' && showError) {
        e.preventDefault()
        refetch()
      }
    }

    // React blur events bubble, also out of the popover's portal
    const handleBlur = (e: React.FocusEvent<HTMLDivElement>) => {
      const next = e.relatedTarget
      if (anchorRef.current?.contains(next) || listRef.current?.contains(next)) return
      onBlur?.(e)
    }

    const showClear = clearable && selectedItems.length > 0 && !disabled
    const triggerPaddingStyle = {
      paddingInlineEnd: showClear ? '5rem' : '2.75rem',
    } as const

    const clearOffsetStyle = {
      insetInlineEnd: '2.25rem',
    } as const

    const iconOffsetStyle = {
      insetInlineEnd: '0.75rem',
    } as const

    // Pure CSS fallback spinner (independent from Tailwind animate utilities)
    const spinnerStyle = {
      animation: 'uiAutocompleteSpin 0.9s linear infinite',
    } as const

    const defaultLoading = (
      <DefaultLoadingState
        icon={icons?.loading ?? DefaultLoadingIcon}
        spinnerStyle={spinnerStyle}
        label={labels.loading}
      />
    )

    const defaultEmpty = <DefaultEmptyState message={emptyMessage} />

    return (
      <Command
        shouldFilter={false}
        vimBindings={false}
        value={highlightedValue}
        onValueChange={handleHighlightChange}
        className="w-full"
      >
        <div onKeyDown={handleKeyDown} onBlur={handleBlur}>
          <style>{`@keyframes uiAutocompleteSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
          {name &&
            !disabled &&
            selectedItems.map((item) => {
              const itemValue = String(valueOf(item))
              return <input key={itemValue} type="hidden" name={name} value={itemValue} />
            })}
          <Popover open={disabled ? false : open} onOpenChange={disabled ? undefined : handleOpenChange}>
            <PopoverAnchor asChild>
              <div ref={anchorRef} className="w-full">
                <div className="relative">
                  <CommandInput asChild value={displayValue}>
                    <Input
                      ref={inputRef}
                      // An undefined id would erase the one cmdk generates
                      {...(id !== undefined && { id })}
                      value={displayValue}
                      placeholder={placeholder}
                      className={cn('w-full', className, disabled && 'cursor-not-allowed opacity-50')}
                      style={multiple ? undefined : triggerPaddingStyle}
                      disabled={disabled}
                      onPointerDown={(e) => {
                        e.stopPropagation()
                        if (!disabled) {
                          setOpen(true)
                        }
                      }}
                      onClick={(e) => {
                        e.stopPropagation()
                        if (!disabled) {
                          setOpen(true)
                        }
                      }}
                      onChange={(e) => {
                        setIsTyping(true)
                        setOpen(true)
                        setHighlighted('')
                        handleSearchChange(e.target.value)
                      }}
                      onFocus={() => {
                        if (triggerOnFocus) {
                          setOpen(true)
                        }
                      }}
                      role="combobox"
                      aria-autocomplete="list"
                      aria-expanded={open}
                      // Let the app's own <label> (or the placeholder) name the field
                      aria-labelledby={ariaLabelledby}
                      aria-label={ariaLabel}
                      aria-describedby={ariaDescribedby}
                      aria-invalid={ariaInvalid}
                      aria-activedescendant={activeItem?.id}
                    />
                  </CommandInput>
                  {showClear && (
                    <button
                      type="button"
                      aria-label={labels.clearSelection}
                      className={cn(
                        'absolute top-1/2 z-10 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground',
                        clearButtonClassName,
                      )}
                      style={clearOffsetStyle}
                      onPointerDown={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                      }}
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        if (multiple) {
                          ;(onChange as (value: MultiSelectValue) => void)([])
                        } else {
                          ;(onChange as (value: SingleSelectValue) => void)(null)
                        }
                        // The button unmounts, so don't drop keyboard focus on <body>
                        if (e.currentTarget === document.activeElement) {
                          inputRef.current?.focus()
                        }
                      }}
                    >
                      {icons?.clear ?? DefaultClearIcon}
                    </button>
                  )}
                  {!disabled &&
                    (isLoading ? (
                      <span
                        className="absolute top-1/2 z-10 inline-flex size-8 -translate-y-1/2 items-center justify-center text-muted-foreground"
                        style={{ ...iconOffsetStyle, ...spinnerStyle }}
                      >
                        {icons?.loading ?? DefaultLoadingIcon}
                      </span>
                    ) : (
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label={open ? labels.collapseOptions : labels.expandOptions}
                        className="absolute top-1/2 z-10 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                        style={iconOffsetStyle}
                        onPointerDown={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                        }}
                        onClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          handleOpenChange(!open)
                          if (!open) inputRef.current?.focus()
                        }}
                      >
                        <span
                          className={cn(
                            'inline-flex h-4 w-4 items-center justify-center transition-transform duration-200 ease-in-out',
                            open && 'rotate-180',
                          )}
                        >
                          {icons?.chevron ?? DefaultChevronDown}
                        </span>
                      </button>
                    ))}
                </div>
                {multiple && selectedItems.length > 0 && (
                  <div
                    className="mt-2 flex max-h-20 flex-wrap gap-1 overflow-y-auto rounded-md border border-input bg-background p-2"
                  >
                    {selectedItems.map((item) => {
                      const itemValue = String(valueOf(item))
                      return (
                        <span
                          key={itemValue}
                          className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-xs"
                        >
                          <span>{labelOf(item)}</span>
                          <button
                            type="button"
                            className="inline-flex items-center justify-center text-muted-foreground hover:text-foreground"
                            onPointerDown={(e) => {
                              e.preventDefault()
                              e.stopPropagation()
                            }}
                            onClick={(e) => {
                              e.preventDefault()
                              e.stopPropagation()
                              const next = selectedItems.filter(
                                (selected) => String(valueOf(selected)) !== itemValue,
                              )
                              ;(onChange as (value: MultiSelectValue) => void)(next)
                            }}
                            aria-label={labels.removeItem(labelOf(item))}
                          >
                            ×
                          </button>
                        </span>
                      )
                    })}
                  </div>
                )}
              </div>
            </PopoverAnchor>
            {!disabled && (
              <PopoverContent
                className={cn(
                  'w-full p-0 border border-input max-h-80',
                  popoverContentClassName,
                )}
                align="start"
                role="presentation"
                // Focus stays in the input: it drives the list through aria-activedescendant
                onOpenAutoFocus={(e) => e.preventDefault()}
                onInteractOutside={(e) => {
                  if (anchorRef.current?.contains(e.target as Node)) e.preventDefault()
                }}
                onMouseDown={(e) => {
                  if (!(e.target as Element).closest(FOCUSABLE_SELECTOR)) e.preventDefault()
                }}
                style={{ width: 'var(--radix-popover-trigger-width)' }}
              >
                <CommandList
                  ref={listRef}
                  label={placeholder}
                  onScroll={handleScroll}
                  className={cn('p-0 pe-1 pb-1 max-h-64 overflow-y-auto', commandListClassName)}
                >
                  {showError ? (
                    renderError ? (
                      renderError(error)
                    ) : (
                      <DefaultQueryError
                        error={error}
                        onRetry={() => {
                          refetch()
                          inputRef.current?.focus()
                        }}
                        labels={labels}
                      />
                    )
                  ) : isLoading && options.length === 0 ? (
                    renderLoading ? (
                      renderLoading()
                    ) : (
                      defaultLoading
                    )
                  ) : options.length === 0 ? (
                    renderEmpty ? (
                      renderEmpty()
                    ) : (
                      defaultEmpty
                    )
                  ) : (
                    <CommandGroup>
                      {options.map((option) => {
                        const selected = isOptionSelected(option)
                        const v = String(valueOf(option))
                        return (
                          <CommandItem
                            key={v}
                            ref={v === highlightedValue ? setActiveItem : undefined}
                            value={v}
                            onSelect={() => {
                              if (multiple) {
                                const exists = selectedItems.some(
                                  (item) => String(valueOf(item)) === v,
                                )
                                const next = exists
                                  ? selectedItems.filter(
                                      (item) => String(valueOf(item)) !== v,
                                    )
                                  : [...selectedItems, option]
                                ;(onChange as (value: MultiSelectValue) => void)(next)
                                setIsTyping(true)
                              } else {
                                ;(onChange as (value: SingleSelectValue) => void)(option)
                                handleOpenChange(false)
                              }
                            }}
                            className="relative flex w-full cursor-pointer select-none items-center justify-between gap-2 rounded-sm py-1.5 pe-8 ps-2 text-sm outline-none transition-colors duration-150 hover:bg-accent/70 hover:text-accent-foreground aria-selected:bg-accent aria-selected:text-accent-foreground [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
                          >
                            {renderOption ? renderOption(option, selected) : labelOf(option)}
                            {selected && (
                              <span
                                className="absolute flex size-5 items-center justify-center rounded-full bg-primary/10"
                                style={{ insetInlineEnd: '0.5rem' }}
                              >
                                {icons?.check ?? DefaultCheckIcon}
                              </span>
                            )}
                          </CommandItem>
                        )
                      })}
                      {(hasNextPage || highlighted === LOAD_MORE_VALUE) && (
                        <CommandItem
                          // cmdk jumps to the first option when the highlighted item unmounts, so this
                          // one stays mounted (hidden after the last page) until the highlight moves on
                          disabled={!hasNextPage}
                          style={hasNextPage ? undefined : { display: 'none' }}
                          ref={highlightedValue === LOAD_MORE_VALUE ? setActiveItem : undefined}
                          value={LOAD_MORE_VALUE}
                          onSelect={() => {
                            if (!isFetchingNextPage) fetchNextPage()
                          }}
                          className="flex cursor-pointer items-center justify-center gap-2 rounded-sm py-1.5 text-sm text-primary transition-colors duration-150 hover:bg-accent/70 hover:text-accent-foreground aria-selected:bg-accent aria-selected:text-accent-foreground"
                        >
                          {isFetchingNextPage ? (
                            <span role="status" aria-label={labels.loading} style={spinnerStyle}>
                              {icons?.loading ?? DefaultLoadingIcon}
                            </span>
                          ) : isFetchNextPageError ? (
                            <>
                              <span className="text-destructive">{labels.loadFailed}</span>
                              <span className="font-medium underline">{labels.retry}</span>
                            </>
                          ) : (
                            <>
                              {labels.loadMore}
                              <span aria-hidden="true">{DefaultArrowRight}</span>
                            </>
                          )}
                        </CommandItem>
                      )}
                    </CommandGroup>
                  )}
                </CommandList>
              </PopoverContent>
            )}
          </Popover>
        </div>
      </Command>
    )
  },
)

UiAutocomplete.displayName = 'UiAutocomplete'
