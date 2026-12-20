import { allergenLabels, foodKinds } from './food-kinds'
import type { AllergenId, Food, FoodCategory, FoodGroup, ID } from './models'

export const foodCategories: FoodCategory[] = ['Cereali', 'Proteine', 'Latticini', 'Legumi', 'Verdura', 'Frutta', 'Grassi e frutta secca', 'Altro']

const normalized = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('it')
/** 0: the name starts with the text; 1: every word starts a word of the name; 2: some word is only inside another one ("pollo" in "Cipollotto"). */
function relevance(name: string, words: string[]) {
  if (name.startsWith(words.join(' '))) return 0
  const parts = name.split(/[^a-z0-9]+/)
  return words.every(word => parts.some(part => part.startsWith(word))) ? 1 : 2
}
/** Every word must appear in the name, in any order; accents and capitals do not matter. The closest names come first, otherwise the given order is kept. */
export function searchFoods(foods: Food[], query: string, category: FoodCategory | '' = '') {
  const words = normalized(query).split(/\s+/).filter(Boolean)
  const inCategory = foods.filter(food => !category || food.category === category)
  if (!words.length) return inCategory
  return inCategory.map(food => ({ food, name: normalized(food.name) })).filter(({ name }) => words.every(word => name.includes(word)))
    .map(({ food, name }) => ({ food, rank: relevance(name, words) })).sort((a, b) => a.rank - b.rank).map(({ food }) => food)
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
