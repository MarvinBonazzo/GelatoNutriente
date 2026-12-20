import { describe, expect, it } from 'vitest'
import { defaultFoods as foods } from '../data/catalog'
import { createDiet, createPortion, nutrientsForPortion, validateDiet } from './diet'
import { foodKinds, servingFor } from './food-kinds'
import type { Food } from './models'
import { foodSubstitutes, replaceFood } from './substitutions'

const named = (name: string) => foods.find(food => food.name === name)!
const cod = createPortion(named('Merluzzo'), 150)
const find = (result: ReturnType<typeof foodSubstitutes>, name: string) => result.items.find(item => item.food.name === name)

describe('proposte per sostituire un alimento', () => {
  it('a parità di kcal adatta i grammi e mostra le differenze reali dopo l’arrotondamento', () => {
    // 150 g di merluzzo: 123 kcal, 27 g di proteine, 1,05 g di grassi. L’orata ha 121 kcal per 100 g.
    const bream = find(foodSubstitutes(cod, foods), 'Orata')!
    expect(bream.grams).toBe(100)
    expect(bream.difference.kcal).toBeCloseTo(-2)
    expect(bream.difference.protein).toBeCloseTo(-7)
    expect(bream.difference.carbs).toBeCloseTo(0)
    expect(bream.difference.fat).toBeCloseTo(3.75)
    expect(bream.unusual).toBe(false)
  })

  it('a parità di proteine usa le proteine, non le kcal', () => {
    const bream = find(foodSubstitutes(cod, foods, { basis: 'protein' }), 'Orata')!
    expect(bream.grams).toBe(135)
    expect(bream.difference.protein).toBeCloseTo(0)
    expect(bream.difference.kcal).toBeCloseTo(40.35)
  })

  it('propone solo lo stesso tipo, oppure su richiesta lo stesso uso nel pasto', () => {
    const same = foodSubstitutes(cod, foods)
    expect(same.items.length).toBeGreaterThan(5)
    expect(same.items.every(item => item.food.kind === 'fish')).toBe(true)
    expect(same.items.some(item => item.food.id === cod.foodId)).toBe(false)
    expect(same.matchedBy).toBe('kind')
    const wider = foodSubstitutes(cod, foods, { scope: 'role' })
    expect(wider.items.every(item => foodKinds[item.food.kind!].role === 'main')).toBe(true)
    expect(find(wider, 'Petto di pollo')).toBeDefined()
    expect(find(wider, 'Mela')).toBeUndefined()
  })

  it('non propone gli alimenti esclusi dal paziente e dice quanti sono', () => {
    const excludedFoodIds = [named('Orata').id, named('Gamberi').id, named('Mela').id]
    const result = foodSubstitutes(cod, foods, { excludedFoodIds })
    expect(find(result, 'Orata')).toBeUndefined()
    expect(find(result, 'Gamberi')).toBeUndefined()
    expect(result.excluded).toBe(2)
  })

  it('mette prima le porzioni abituali e i macro più vicini, e segnala le quantità insolite', () => {
    const { items } = foodSubstitutes(cod, foods, { scope: 'role' })
    const firstUnusual = items.findIndex(item => item.unusual)
    expect(firstUnusual).toBeGreaterThan(0)
    expect(items.slice(firstUnusual).every(item => item.unusual)).toBe(true)
    for (const { food, grams, unusual } of items) {
      const serving = servingFor(food)!
      expect(unusual).toBe(grams < serving.min || grams > serving.max)
      expect(grams % serving.step).toBeCloseTo(0)
      expect(grams).toBeGreaterThan(0)
    }
    const moved = ({ difference: d }: typeof items[number]) => Math.abs(d.protein) * 4 + Math.abs(d.carbs) * 4 + Math.abs(d.fat) * 9
    const usual = items.slice(0, firstUnusual).map(moved)
    expect(usual).toEqual([...usual].sort((a, b) => a - b))
  })

  it('senza un tipo scelto ripiega sulla categoria, anche per alimenti non più in catalogo', () => {
    const butter = foodSubstitutes(createPortion(named('Burro'), 10), foods)
    expect(butter.matchedBy).toBe('category')
    expect(butter.items.every(item => item.food.category === 'Grassi e frutta secca')).toBe(true)
    const imported = { ...cod, foodId: 'non-in-catalogo' }
    expect(foodSubstitutes(imported, foods).matchedBy).toBe('category')
    expect(foodSubstitutes(imported, foods, { scope: 'role' }).matchedBy).toBe('category')
  })

  it('non inventa quantità quando il confronto è impossibile', () => {
    expect(foodSubstitutes({ ...cod, grams: 0 }, foods).items).toEqual([])
    expect(foodSubstitutes({ ...cod, grams: NaN }, foods).items).toEqual([])
    // Il merluzzo non ha carboidrati: non c’è nulla da pareggiare.
    expect(foodSubstitutes(cod, foods, { basis: 'carbs' }).items).toEqual([])
    const water: Food = { ...named('Orata'), id: 'zero', name: 'Zero', per100g: { kcal: 0, protein: 0, carbs: 0, fat: 0 } }
    expect(find(foodSubstitutes(cod, [...foods, water]), 'Zero')).toBeUndefined()
    const diluted: Food = { ...water, id: 'poco', name: 'Poco', per100g: { kcal: .1, protein: 0, carbs: 0, fat: 0 } }
    expect(find(foodSubstitutes(cod, [...foods, diluted]), 'Poco')).toBeUndefined()
  })
})

describe('sostituzione confermata dal professionista', () => {
  it('cambia solo alimento e grammi, con i valori del catalogo, e conserva le altre alternative', () => {
    const chicken = createPortion(named('Petto di pollo'), 120); const bream = createPortion(named('Orata'), 90)
    const portion = { ...cod, alternatives: [chicken, bream] }
    const copy = structuredClone(portion)
    const replaced = replaceFood(portion, named('Orata'), 100)
    expect(replaced).toMatchObject({ id: cod.id, foodId: named('Orata').id, grams: 100, foodSnapshot: { name: 'Orata' } })
    expect(nutrientsForPortion(replaced).kcal).toBeCloseTo(121)
    // L’orata non può essere l’alternativa di sé stessa.
    expect(replaced.alternatives).toEqual([chicken])
    expect(portion).toEqual(copy)
  })

  it('il piano resta valido e senza identificatori doppi', () => {
    const diet = createDiet()
    diet.days[0].variants[0].meals[2].portions = [replaceFood(cod, named('Orata'), 100), createPortion(named('Orata'), 50)]
    expect(() => validateDiet(diet)).not.toThrow()
    expect('alternatives' in diet.days[0].variants[0].meals[2].portions[0]).toBe(false)
  })
})
