const formatters = new Map<number, Intl.NumberFormat>()
/** Italian number, with at most the given decimals. Formatters are reused: creating one is slow. */
export function format(value: number, decimals = 0) {
  let formatter = formatters.get(decimals)
  if (!formatter) formatters.set(decimals, formatter = new Intl.NumberFormat('it-IT', { maximumFractionDigits: decimals }))
  return formatter.format(value)
}
/** Same, with an explicit sign and the typographic minus. */
export const formatSigned = (value: number, decimals = 0) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${format(Math.abs(value), decimals)}`
