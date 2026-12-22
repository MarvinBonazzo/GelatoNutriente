import { useRef, useState, type KeyboardEvent } from 'react'
import { editableGrams, maxGrams, parseGrams } from '../domain/grams'

/**
 * Portion size. The text being typed is kept as it is ("0" on the way to "0,5"), and the plan
 * only receives real portions: leaving the field with something else restores the initial one.
 */
export function GramsField({ grams, label, onChange }: { grams: number; label: string; onChange: (grams: number) => void }) {
  const [text, setText] = useState<string>()
  const initial = useRef(grams)
  const invalid = text !== undefined && text.trim() !== '' && parseGrams(text) === undefined
  function change(value: string) {
    setText(value)
    const next = parseGrams(value)
    if (next !== undefined && next !== grams) onChange(next)
  }
  function leave() {
    // "99999999" passes through 9999, and deleting "40" passes through 4: neither was a choice.
    if (text !== undefined && parseGrams(text) === undefined && initial.current > 0 && initial.current !== grams) onChange(initial.current)
    setText(undefined)
  }
  function step(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') return event.currentTarget.blur()
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    event.preventDefault()
    const next = Math.min(maxGrams, Math.max(1, grams + (event.key === 'ArrowUp' ? 5 : -5)))
    change(editableGrams(next))
  }
  return <label className={`grams ${invalid ? 'invalid' : ''}`} title={invalid ? 'Scrivi un numero fra 0,1 e 10.000 grammi' : undefined}>
    <input type="text" inputMode="decimal" autoComplete="off" value={text ?? editableGrams(grams)} aria-label={label} aria-invalid={invalid || undefined}
      onFocus={event => { initial.current = grams; event.currentTarget.select() }} onChange={event => change(event.target.value)} onBlur={leave} onKeyDown={step} /><span>g</span>
  </label>
}
