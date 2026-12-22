export const maxGrams = 10000

/**
 * Grams as people type them: "12,5" and "12.5" are the same amount, "1.250" is a thousand and a bit.
 * Returns undefined while the text is not a usable portion (empty, zero, negative, above the limit).
 */
export function parseGrams(text: string): number | undefined {
  const compact = text.trim().replace(/\s*g$/i, '').replace(/\s/g, '')
  const plain = /^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(compact) ? compact.replace(/\./g, '') : compact
  if (!/^\d*[.,]?\d*$/.test(plain) || !/\d/.test(plain)) return undefined
  const grams = Math.round(Number(plain.replace(',', '.')) * 10) / 10
  return grams > 0 && grams <= maxGrams ? grams : undefined
}

/** The same number, ready to be edited: decimal comma, no thousands separator. */
export const editableGrams = (grams: number) => grams > 0 ? String(Math.round(grams * 10) / 10).replace('.', ',') : ''
