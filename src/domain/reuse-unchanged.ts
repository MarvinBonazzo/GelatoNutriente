/**
 * Returns "next" with every part equal to "previous" replaced by the previous object itself.
 * An unchanged meal or day can then be recognised at a glance (===) instead of being added up and drawn again.
 * Neither argument is modified. Only for plain data: objects, arrays and simple values.
 */
export function reuseUnchanged<T>(previous: T, next: T): T {
  if (Object.is(previous, next)) return previous
  if (typeof previous !== 'object' || typeof next !== 'object' || !previous || !next || Array.isArray(previous) !== Array.isArray(next)) return next
  const before = previous as Record<string, unknown>; const after = next as Record<string, unknown>
  const keys = Object.keys(after)
  let same = keys.length === Object.keys(before).length
  const merged: Record<string, unknown> = Array.isArray(next) ? [] as never : {}
  for (const key of keys) {
    merged[key] = key in before ? reuseUnchanged(before[key], after[key]) : after[key]
    if (!(key in before) || !Object.is(merged[key], before[key])) same = false
  }
  return same ? previous : merged as T
}
