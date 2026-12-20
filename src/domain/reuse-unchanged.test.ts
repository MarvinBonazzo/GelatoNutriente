import { describe, expect, it } from 'vitest'
import { reuseUnchanged } from './reuse-unchanged'

describe('riuso delle parti non modificate', () => {
  it('restituisce lo stesso oggetto se il contenuto è uguale', () => {
    const previous = { a: [{ b: 1 }, { b: 2 }], c: undefined }
    expect(reuseUnchanged(previous, structuredClone(previous))).toBe(previous)
  })
  it('il risultato ha sempre il contenuto nuovo, anche con voci tolte, aggiunte o spostate', () => {
    const previous = { name: 'x', endsOn: '2026-01-01' as string | undefined, meals: [{ id: 1, portions: [1, 2] }, { id: 2, portions: [3] }, { id: 3, portions: [] as number[] }] }
    const changes: ((value: typeof previous) => void)[] = [
      value => { value.meals.shift() }, value => { value.meals.pop() }, value => { value.meals.reverse() }, value => { value.meals.push({ id: 4, portions: [9] }) },
      value => { value.meals[1].portions = [] }, value => { value.endsOn = undefined }, value => { delete value.endsOn }, value => { value.name = '' },
    ]
    for (const change of changes) {
      const next = structuredClone(previous); change(next)
      const before = structuredClone(previous)
      const result = reuseUnchanged(previous, next)
      expect(result).toStrictEqual(next)
      expect(result).not.toBe(previous)
      expect(previous).toStrictEqual(before)
    }
  })
  it('non confonde elenchi, oggetti, zero e valori vuoti', () => {
    expect(reuseUnchanged<unknown>([], {})).toEqual({})
    expect(reuseUnchanged<unknown>({ a: 0 }, { a: null })).toEqual({ a: null })
    expect(reuseUnchanged<unknown>({ a: null }, { a: {} })).toEqual({ a: {} })
    expect(Array.isArray(reuseUnchanged<unknown>([1, 2], [1, 3]))).toBe(true)
  })
})
