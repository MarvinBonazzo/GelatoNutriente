import { describe, expect, it } from 'vitest'
import { createPortion, nutrientDetails, totalNutrients, validateNutrients } from './diet'
import type { Food } from './models'

const food = (per100g: Food['per100g']): Food => ({ id: 'f', createdAt: '', updatedAt: '', name: 'Prova', category: 'Cereali', preparation: 'secco', source: 'test', isCustom: true, per100g })
const base = { kcal: 350, protein: 12, carbs: 70, fat: 2 }

describe('fibre, zuccheri, saturi e sodio facoltativi', () => {
  it('non scambia un valore mancante per zero', () => {
    const known = createPortion(food({ ...base, fiber: 8, sodiumMg: 10 }), 50)
    const unknown = createPortion(food(base), 100)
    const details = nutrientDetails([known, unknown])
    expect(details.fiber).toEqual({ value: 4, missing: 1 })
    expect(details.sodiumMg).toEqual({ value: 5, missing: 1 })
    expect(details.sugars).toEqual({ value: 0, missing: 2 })
    expect(totalNutrients([known, unknown])).toEqual({ kcal: 525, protein: 18, carbs: 105, fat: 3 })
  })
  it('accetta valori assenti e rifiuta quelli impossibili', () => {
    expect(() => validateNutrients({ ...base, fiber: undefined })).not.toThrow()
    expect(() => validateNutrients({ ...base, fiber: 8, sugars: 3, saturatedFat: .4, sodiumMg: 5 })).not.toThrow()
    expect(() => validateNutrients({ ...base, fiber: -1 })).toThrow()
    expect(() => validateNutrients({ ...base, sugars: 80 })).toThrow('zuccheri')
    expect(() => validateNutrients({ ...base, saturatedFat: 5 })).toThrow('saturi')
    expect(() => validateNutrients({ ...base, sodiumMg: 50000 })).toThrow()
  })
})
