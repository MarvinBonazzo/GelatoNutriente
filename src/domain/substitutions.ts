import { createPortion, emptyNutrients, nutrientsForPortion } from './diet'
import { foodKinds, servingFor } from './food-kinds'
import type { Food, FoodServing, ID, Nutrients, Portion } from './models'

/** The quantity kept equal when a food replaces another. */
export type SubstitutionBasis = 'kcal' | 'protein' | 'carbs' | 'fat'
export const substitutionBases: { id: SubstitutionBasis; label: string }[] = [
  { id: 'kcal', label: 'Stesse kcal' }, { id: 'protein', label: 'Stesse proteine' }, { id: 'carbs', label: 'Stessi carboidrati' }, { id: 'fat', label: 'Stessi grassi' },
]
export interface SubstitutionOptions { basis?: SubstitutionBasis; /** "kind" is the same type of food, "role" the same place in a meal. */ scope?: 'kind' | 'role'; excludedFoodIds?: ID[] }
export interface Substitute {
  food: Food; grams: number
  /** New portion minus the current one, after rounding to a practical quantity. */
  difference: Pick<Nutrients, 'kcal' | 'protein' | 'carbs' | 'fat'>
  serving?: FoodServing; /** Outside the practical portion of the food. */ unusual: boolean
}
export interface Substitutes { items: Substitute[]; /** Comparable foods hidden because the patient excludes them. */ excluded: number; matchedBy: 'kind' | 'role' | 'category' }

const defaultStep = 5
const maxGrams = 10000

/**
 * Foods that can take the place of a portion, with the grams that keep the chosen quantity equal.
 * A mathematical comparison of energy and macros only: suitability stays with the professional.
 * Usual portions come first, then the foods that move the least energy between macros.
 */
export function foodSubstitutes(portion: Portion, foods: Food[], { basis = 'kcal', scope = 'kind', excludedFoodIds = [] }: SubstitutionOptions = {}): Substitutes {
  const kind = foods.find(food => food.id === portion.foodId)?.kind
  const usableKind = kind && kind !== 'none' ? kind : undefined
  const role = usableKind && foodKinds[usableKind].role
  const matchedBy = !usableKind ? 'category' : scope === 'role' && role ? 'role' : 'kind'
  const comparable = foods.filter(food => food.id !== portion.foodId && (matchedBy === 'category' ? food.category === portion.foodSnapshot.category
    : matchedBy === 'kind' ? food.kind === usableKind : !!food.kind && foodKinds[food.kind].role === role))
  const current = { ...emptyNutrients(), ...nutrientsForPortion(portion) }
  const target = current[basis]
  const hidden = new Set(excludedFoodIds)
  const items = !(target > 0) ? [] : comparable.filter(food => !hidden.has(food.id) && food.per100g[basis] > 0).map((food): Substitute => {
    const serving = servingFor(food)
    const step = serving?.step ?? defaultStep
    const grams = Math.max(step, Math.round(target / food.per100g[basis] * 100 / step) * step)
    const change = (key: SubstitutionBasis) => food.per100g[key] * grams / 100 - current[key]
    return { food, grams, serving, difference: { kcal: change('kcal'), protein: change('protein'), carbs: change('carbs'), fat: change('fat') }, unusual: !!serving && (grams < serving.min || grams > serving.max) }
  }).filter(item => item.grams <= maxGrams)
  const energyMoved = ({ difference }: Substitute) => Math.abs(difference.protein) * 4 + Math.abs(difference.carbs) * 4 + Math.abs(difference.fat) * 9
  items.sort((a, b) => Number(a.unusual) - Number(b.unusual) || energyMoved(a) - energyMoved(b) || a.food.name.localeCompare(b.food.name, 'it'))
  return { items, excluded: comparable.filter(food => hidden.has(food.id)).length, matchedBy }
}

/** Same place in the meal, new food with the values of the catalog. The other alternatives stay as the professional wrote them. */
export function replaceFood(portion: Portion, food: Food, grams: number): Portion {
  const alternatives = portion.alternatives?.filter(alternative => alternative.foodId !== food.id)
  return { ...createPortion(food, grams), id: portion.id, ...(alternatives?.length ? { alternatives } : {}) }
}
