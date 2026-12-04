/** Every built-in text, so the component can be translated (and used in RTL apps). */
export interface UiAutocompleteLabels {
  loading: string
  loadMore: string
  retry: string
  loadFailed: string
  genericError: string
  clearSelection: string
  expandOptions: string
  collapseOptions: string
  removeItem: (label: string) => string
}

export const defaultUiAutocompleteLabels: UiAutocompleteLabels = {
  loading: 'Loading…',
  loadMore: 'Load More',
  retry: 'Retry',
  loadFailed: 'Failed to load options',
  genericError: 'Something went wrong',
  clearSelection: 'Clear selection',
  expandOptions: 'Expand options',
  collapseOptions: 'Collapse options',
  removeItem: (label) => `Remove ${label}`,
}
