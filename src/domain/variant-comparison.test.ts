import { describe, expect, it } from 'vitest'
import { defaultFoods as foods } from '../data/catalog'
import { createPortion, createVariant, variantNutrients } from './diet'
import type { DayVariant } from './models'
import { compareVariants } from './variant-comparison'

const portion = (name: string, grams: number) => createPortion(foods.find(food => food.name === name)!, grams)
function variant(name: string, meals: Record<string, [string, number][]>): DayVariant {
  return { ...createVariant(name), meals: Object.entries(meals).map(([meal, list]) => ({ id: `${name}-${meal}`, name: meal, portions: list.map(([food, grams]) => portion(food, grams)) })) }
}

describe('confronto fra varianti del giorno', () => {
  const a = variant('A', { Colazione: [['Mela', 150]], Pranzo: [['Pasta di semola', 80], ['Olio extravergine di oliva', 10]], Cena: [['Merluzzo', 150]] })
  const b = variant('B', { Colazione: [['Mela', 150]], Pranzo: [['Olio extravergine di oliva', 10], ['Pasta di semola', 80]], 'Spuntino serale': [['Mandorle', 20]], Cena: [['Merluzzo', 200]] })

  it('usa per ogni variante gli stessi totali dell’editor', () => {
    const { columns } = compareVariants([a, b])
    expect(columns.map(column => column.name)).toEqual(['A', 'B'])
    expect(columns[0].nutrients).toEqual(variantNutrients(a))
    expect(columns[1].nutrients).toEqual(variantNutrients(b))
    expect(columns[0].percentages.protein + columns[0].percentages.carbs + columns[0].percentages.fat).toBeCloseTo(100)
  })

  it('mette sulla stessa riga i pasti con lo stesso nome e lascia vuoto quello che manca', () => {
    const { meals } = compareVariants([a, b])
    expect(meals.map(meal => meal.name)).toEqual(['Colazione', 'Pranzo', 'Cena', 'Spuntino serale'])
    expect(meals[3].cells[0]).toBeUndefined()
    expect(meals[3].cells[1]!.foods).toEqual([{ name: 'Mandorle', grams: 20 }])
  })

  it('segnala solo le differenze vere: l’ordine degli alimenti non conta, i grammi sì', () => {
    const different = Object.fromEntries(compareVariants([a, b]).meals.map(meal => [meal.name, meal.different]))
    expect(different).toEqual({ Colazione: false, Pranzo: false, Cena: true, 'Spuntino serale': true })
  })

  it('non unisce due pasti con lo stesso nome nella stessa variante', () => {
    const twice: DayVariant = { ...a, meals: [a.meals[0], { ...a.meals[2], name: 'Colazione' }] }
    const { meals } = compareVariants([twice, a])
    expect(meals.filter(meal => meal.name === 'Colazione')).toHaveLength(2)
    expect(meals.flatMap(meal => meal.cells.filter(Boolean))).toHaveLength(twice.meals.length + a.meals.length)
  })
})
