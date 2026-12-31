# Changelog

This project follows [Semantic Versioning](https://semver.org/).

## 1.4.1

### Fixed

- When loading more options fails, the options already loaded stay in the list and can still be selected. The "Load More" row shows the error and retries only the failed page.
- `renderError` is now used only when there are no options to show.

### Added

- `usePaginatedSearch` returns `isFetchNextPageError`.

## 1.4.0

### Added

- Form support in `UiAutocomplete`:
  - `id` connects the field to a `<label htmlFor>`.
  - `name` submits the selected value with the form, one entry per item in `multiple` mode.
  - `onBlur` runs when focus leaves the whole field, not when it moves to the clear button or the list.
  - `aria-invalid`, `aria-describedby`, `aria-label` and `aria-labelledby` reach the input.

## 1.3.0

### Added

- Keyboard support in `UiAutocomplete`: arrow keys move through the options, `Enter` selects, `Escape` closes.
- The highlighted option is announced to screen readers through `aria-activedescendant`.
- `Enter` retries after a failed request.
- The clear button can be reached with `Tab`.

### Fixed

- Tabbing into the field no longer moves focus into the popover, so you can type right away.
- Focus stays in the input after choosing an option with the mouse.
- Typing reopens a closed list.
- After "Load More", the highlight moves to the first new option instead of jumping away.
- Closing the list with the chevron resets the search text, like every other way of closing it.
- `idKey` and `nameKey` are respected when items also have their own `id` or `name`.
- `ref` now reaches the input on React 18.
- Removed invalid button attributes from the wrapper element.

### Changed

- The README now lists the required peer dependencies correctly.
- The README documents the theme colours the component needs.
- Added the MIT license file.

## 1.2.0

- `labels` prop to translate every built-in string.
- RTL-safe layout.
- Theme tokens instead of fixed colours, so dark mode follows your app.
