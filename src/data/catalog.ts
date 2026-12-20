import type { Food } from '../domain/models'
import { extraFoods } from './extra-foods'
import seedFoods from './foods.json'

export const defaultFoods: Food[] = [...seedFoods as Food[], ...extraFoods]
const defaultsById = new Map(defaultFoods.map(food => [food.id, food]))

/** Adds only the descriptive fields that older archives lack. Names, values and existing choices are never replaced. */
export function completeFromCatalog(food: Food): Food {
  const original = food.isCustom ? undefined : defaultsById.get(food.id)
  if (!original) return food
  const completed = { ...food }
  for (const key of ['kind', 'serving', 'allergens', 'allergensToCheck', 'fallback', 'sourceDate', 'status'] as const) {
    if (completed[key] === undefined && original[key] !== undefined) Object.assign(completed, { [key]: structuredClone(original[key]) })
  }
  return completed
}
