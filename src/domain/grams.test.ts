import { describe, expect, it } from 'vitest'
import { editableGrams, parseGrams } from './grams'

describe('grammi scritti a mano', () => {
  it('accetta virgola e punto come decimali', () => {
    expect(parseGrams('12,5')).toBe(12.5)
    expect(parseGrams('12.5')).toBe(12.5)
    expect(parseGrams('0,5')).toBe(0.5)
    expect(parseGrams(',5')).toBe(0.5)
    expect(parseGrams('150 g')).toBe(150)
  })
  it('distingue le migliaia dai decimali', () => {
    expect(parseGrams('1.250')).toBe(1250)
    expect(parseGrams('0.125')).toBe(0.1)
  })
  it('non trasforma in porzione ciò che non lo è', () => {
    for (const text of ['', '0', '0,', '-5', 'abc', '1,2,3', '99999999', '10001', ',']) expect(parseGrams(text)).toBeUndefined()
  })
  it('torna leggibile nel campo', () => {
    expect(editableGrams(12.5)).toBe('12,5')
    expect(editableGrams(1250)).toBe('1250')
    expect(editableGrams(0)).toBe('')
    for (const grams of [0.1, 7.5, 80, 1250, 10000]) expect(parseGrams(editableGrams(grams))).toBe(grams)
  })
})
