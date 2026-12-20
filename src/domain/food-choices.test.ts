import { describe, expect, it } from 'vitest'
import { defaultFoods as foods } from '../data/catalog'
import { now } from './diet'
import { bulkExclusion, bulkExclusionOptions, changeChoice, searchFoods } from './food-choices'
import type { Food } from './models'

const mine: Food = { id: 'mio', createdAt: now(), updatedAt: now(), name: 'Torta di casa', category: 'Altro', preparation: 'cotta', source: 'ricetta', isCustom: true, per100g: { kcal: 300, protein: 5, carbs: 45, fat: 10 } }
const names = (ids: string[]) => ids.map(id => [...foods, mine].find(food => food.id === id)!.name)

describe('scelta di preferiti ed esclusi', () => {
  it('aggiunge e toglie un alimento alla volta senza toccare gli altri', () => {
    const many = foods.slice(0, 40).map(food => food.id)
    expect(changeChoice(many, 'nuovo', true)).toEqual([...many, 'nuovo'])
    expect(changeChoice(many, many[3], true)).toEqual(many)
    expect(changeChoice(many, many[3], false)).toEqual(many.filter(id => id !== many[3]))
    // An id no longer in the catalog stays until it is removed on purpose.
    expect(changeChoice(['eliminato'], many[0], true)).toEqual(['eliminato', many[0]])
  })
  it('cerca senza badare ad accenti e maiuscole, anche con parole in ordine diverso', () => {
    expect(searchFoods(foods, 'CAFFE').length).toBe(searchFoods(foods, 'caffè').length)
    expect(searchFoods(foods, 'integrale pane').map(food => food.name)).toContain('Pane integrale')
    expect(searchFoods(foods, '  ')).toHaveLength(foods.length)
    expect(searchFoods(foods, 'pane integrale', 'Verdura')).toEqual([])
  })
})

describe('esclusione in blocco, scelta dal professionista', () => {
  it('trova tutti gli alimenti che contengono l’allergene e tiene separati quelli da controllare', () => {
    const milk = bulkExclusion([...foods, mine], 'allergen:milk')
    expect(names(milk.contains)).toEqual(expect.arrayContaining(['Parmigiano Reggiano', 'Latte parzialmente scremato', 'Yogurt greco bianco 0%']))
    expect(names(milk.toCheck)).toContain('Torta di casa')
    expect(milk.contains.some(id => milk.toCheck.includes(id))).toBe(false)
    expect(foods.filter(food => food.allergens?.includes('milk')).map(food => food.id)).toEqual(milk.contains)
  })
  it('esclude carne e pesce per tipo, senza toccare legumi, uova e alternative vegetali', () => {
    const meat = names(bulkExclusion(foods, 'meat').contains); const fish = names(bulkExclusion(foods, 'fish').contains)
    expect(meat).toEqual(expect.arrayContaining(['Petto di pollo', 'Manzo magro', 'Bresaola']))
    expect(fish).toEqual(expect.arrayContaining(['Merluzzo', 'Tonno al naturale']))
    for (const name of ['Seitan', 'Uovo intero', 'Tofu al naturale', 'Lenticchie']) { expect(meat).not.toContain(name); expect(fish).not.toContain(name) }
  })
  it('offre i 14 allergeni del regolamento più carne e pesce, ognuno con un nome chiaro', () => {
    expect(bulkExclusionOptions).toHaveLength(16)
    expect(new Set(bulkExclusionOptions.map(option => option.label)).size).toBe(16)
    for (const option of bulkExclusionOptions) expect(() => bulkExclusion(foods, option.id)).not.toThrow()
  })
})
