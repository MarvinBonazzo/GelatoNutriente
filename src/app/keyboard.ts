type Press = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>

/** Ctrl+S or Cmd+S. Ctrl+Alt is how Windows reports AltGr, used to type symbols. */
export const isSaveShortcut = (event: Press) => event.key.toLowerCase() === 's' && (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey

/** Position to move to in a row of tabs (WAI-ARIA tabs pattern), or undefined for keys that are not ours. */
export function nextTab(key: string, index: number, count: number): number | undefined {
  if (key === 'ArrowRight') return (index + 1) % count
  if (key === 'ArrowLeft') return (index - 1 + count) % count
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
}
