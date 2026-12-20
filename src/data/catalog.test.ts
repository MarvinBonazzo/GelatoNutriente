import { describe, expect, it } from 'vitest'
import { allergenLabels, foodKinds, servingFor } from '../domain/food-kinds'
import type { Food } from '../domain/models'
import { completeFromCatalog, defaultFoods } from './catalog'

const named = (name: string) => defaultFoods.find(food => food.name === name)!

describe('catalogo predefinito', () => {
  it('indica per ogni alimento uso nel generatore, fonte, data e stato', () => {
    expect(defaultFoods).toHaveLength(249)
    for (const food of defaultFoods) {
      expect(foodKinds[food.kind!], food.name).toBeDefined()
      expect(food.source.length, food.name).toBeGreaterThan(0)
      expect(food.sourceDate, food.name).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      // No built-in value has been checked against a primary source yet.
      expect(food.status, food.name).toBe('indicative')
    }
  })
  it('usa porzioni coerenti e mai oltre il doppio o sotto la metà della porzione standard', () => {
    for (const [id, kind] of Object.entries(foodKinds)) {
      if (!kind.serving) continue
      const { typical, min, max, step } = kind.serving
      expect(min <= typical && typical <= max, id).toBe(true)
      expect([min % step, max % step, typical % step], id).toEqual([0, 0, 0])
      expect(min, id).toBeGreaterThanOrEqual(typical / 2)
      expect(max, id).toBeLessThanOrEqual(typical * 2)
    }
  })
  it('assegna lo stesso uso ad alimenti equivalenti, anche se non erano negli elenchi scritti a mano', () => {
    expect(named('Branzino').kind).toBe(named('Orata').kind)
    expect(named('Pistacchi').kind).toBe(named('Noci').kind)
    expect(named('Coscia di pollo').kind).toBe(named('Petto di pollo').kind)
  })
  it('segnala gli allergeni dell’ingrediente e distingue i prodotti da controllare in etichetta', () => {
    for (const food of defaultFoods) {
      expect(food.allergens, food.name).toBeDefined()
      expect(food.allergens!.every(allergen => allergen in allergenLabels), food.name).toBe(true)
      if (food.category === 'Latticini') expect(food.allergens, food.name).toContain('milk')
    }
    expect(Object.keys(allergenLabels)).toHaveLength(14)
    expect(named('Fiocchi di avena').allergens).toContain('gluten')
    expect(named('Gamberi').allergens).toEqual(['crustaceans'])
    expect(named('Biscotti secchi').allergensToCheck).toBe(true)
    expect(named('Riso bianco').allergens).toEqual([])
  })
  it('preferisce la porzione scelta dal professionista a quella standard', () => {
    const custom = { typical: 60, min: 30, max: 90, step: 10 }
    expect(servingFor({ ...named('Pane integrale'), serving: custom })).toEqual(custom)
    expect(servingFor(named('Pane integrale'))).toEqual(foodKinds.bread.serving)
  })
  it('completa soltanto le informazioni mancanti, senza toccare nomi, valori o scelte dell’utente', () => {
    const edited: Food = { ...named('Merluzzo'), name: 'Merluzzo del mercato', per100g: { kcal: 80, protein: 17, carbs: 0, fat: 1 }, kind: 'none', allergens: undefined }
    const completed = completeFromCatalog(edited)
    expect(completed).toMatchObject({ name: 'Merluzzo del mercato', per100g: edited.per100g, kind: 'none', allergens: ['fish'] })
    const mine: Food = { ...edited, id: 'mio', isCustom: true, kind: undefined }
    expect(completeFromCatalog(mine)).toEqual(mine)
  })
})
