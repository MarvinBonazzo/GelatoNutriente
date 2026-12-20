import { macroEnergyPercentages, mealNutrients, variantNutrients } from './diet'
import type { DayVariant, ID, Meal, Nutrients } from './models'

export interface ComparedMeal { kcal: number; foods: { name: string; grams: number }[] }
export interface VariantComparison {
  columns: { id: ID; name: string; nutrients: Nutrients; percentages: ReturnType<typeof macroEnergyPercentages> }[]
  /** One row per meal name; a missing meal is undefined, not an empty one. */
  meals: { name: string; cells: (ComparedMeal | undefined)[]; different: boolean }[]
}

const comparedMeal = (meal: Meal): ComparedMeal => ({ kcal: mealNutrients(meal).kcal, foods: meal.portions.map(({ foodSnapshot, grams }) => ({ name: foodSnapshot.name, grams })) })
/** Same foods and grams in any order give the same text. */
const signature = (meal?: ComparedMeal) => meal ? JSON.stringify(meal.foods.map(food => [food.name, food.grams]).sort((a, b) => String(a).localeCompare(String(b)))) : ''

/** Puts the variants of a day side by side. Meals are paired by name, and by order when a name is repeated. */
export function compareVariants(variants: DayVariant[]): VariantComparison {
  const rows = new Map<string, { name: string; cells: (ComparedMeal | undefined)[] }>()
  variants.forEach((variant, column) => {
    const seen = new Map<string, number>()
    for (const meal of variant.meals) {
      const name = meal.name.trim().toLocaleLowerCase('it'); const occurrence = (seen.get(name) ?? 0) + 1; seen.set(name, occurrence)
      const key = `${occurrence}:${name}`
      if (!rows.has(key)) rows.set(key, { name: meal.name.trim(), cells: variants.map(() => undefined) })
      rows.get(key)!.cells[column] = comparedMeal(meal)
    }
  })
  return {
    columns: variants.map(variant => { const nutrients = variantNutrients(variant); return { id: variant.id, name: variant.name, nutrients, percentages: macroEnergyPercentages(nutrients) } }),
    meals: [...rows.values()].map(row => ({ ...row, different: new Set(row.cells.map(signature)).size > 1 })),
  }
}
