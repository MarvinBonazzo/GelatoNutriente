import { allergenLabels, foodKinds } from './food-kinds'
import type { AllergenId, Food, FoodCategory, FoodGroup, ID } from './models'

export const foodCategories: FoodCategory[] = ['Cereali', 'Proteine', 'Latticini', 'Legumi', 'Verdura', 'Frutta', 'Grassi e frutta secca', 'Altro']

const normalized = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('it')
/** Every word must appear in the name, in any order; accents and capitals do not matter. */
export function searchFoods(foods: Food[], query: string, category: FoodCategory | '' = '') {
  const words = normalized(query).split(/\s+/).filter(Boolean)
  return foods.filter(food => (!category || food.category === category) && (!words.length || (name => words.every(word => name.includes(word)))(normalized(food.name))))
}

export const changeChoice = (ids: ID[], id: ID, chosen: boolean) => chosen ? ids.includes(id) ? ids : [...ids, id] : ids.filter(item => item !== id)

export type BulkExclusionId = 'meat' | 'fish' | `allergen:${AllergenId}`
export const bulkExclusionOptions: { id: BulkExclusionId; label: string }[] = [
  { id: 'meat', label: 'Carne e salumi' }, { id: 'fish', label: 'Pesce, molluschi e crostacei (per tipo)' },
  ...(Object.keys(allergenLabels) as AllergenId[]).map(allergen => ({ id: `allergen:${allergen}` as const, label: `Allergene: ${allergenLabels[allergen].toLocaleLowerCase('it')}` })),
]
const meatGroups: (FoodGroup | undefined)[] = ['white-meat', 'red-meat', 'processed-meat']

/**
 * Foods for a block the professional chooses to exclude. "toCheck" are the foods the catalog cannot answer for:
 * they are never excluded nor considered safe on their own.
 */
export function bulkExclusion(foods: Food[], option: BulkExclusionId): { contains: ID[]; toCheck: ID[] } {
  const contains: ID[] = []; const toCheck: ID[] = []
  for (const food of foods) {
    let found: boolean; let unknown: boolean
    if (option === 'meat' || option === 'fish') {
      const group = food.kind && foodKinds[food.kind].group
      found = option === 'meat' ? meatGroups.includes(group) : group === 'fish'
      unknown = !food.kind
    } else {
      found = !!food.allergens?.includes(option.slice('allergen:'.length) as AllergenId)
      unknown = !food.allergens || !!food.allergensToCheck
    }
    if (found) contains.push(food.id)
    else if (unknown) toCheck.push(food.id)
  }
  return { contains, toCheck }
}
