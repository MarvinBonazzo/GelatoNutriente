import { emptyNutrients, macroEnergyPercentages, variantNutrients } from './diet'
import { macroGramTargets, type MacroTargets } from './macros'
import type { Diet, ID, Nutrients, Patient, Weekday } from './models'

/**
 * Operational threshold of this app, chosen on 2026-12-20: it is NOT taken from a guideline
 * and has no clinical meaning. The 5-point macro limit matches the one used by the generator tests.
 */
export const targetTolerance = { kcalPercent: 5, macroPoints: 5 }

export type MacroDeviation = { nutrient: 'carbs' | 'protein' | 'fat'; actualPercent: number; targetPercent: number; actualGrams: number; targetGrams: number }
export type TargetDeviation = {
  weekday: Weekday
  variantId: ID
  variantName: string
  energy?: { actual: number; target: number; percent: number }
  macros: MacroDeviation[]
}

/** The preview shows the open plan, so its targets must belong to that plan's patient and to nobody else. */
export function patientForPlanView(patients: Patient[], view: { preview: boolean; planPatientId?: ID; selectedPatientId: ID }): Patient | undefined {
  if (view.preview) return patients.find(patient => patient.id === view.planPatientId)
  return patients.find(patient => patient.id === view.selectedPatientId) ?? patients[0]
}

/** Lists every menu whose energy or macro split is further from the targets than the tolerance. */
export function findTargetDeviations(diet: Diet, targetKcal: number, targets: MacroTargets): TargetDeviation[] {
  const targetGrams = macroGramTargets(targetKcal, targets)
  const targetPercents = { carbs: targets.carbsPercent, protein: targets.proteinPercent, fat: targets.fatPercent }
  return diet.days.flatMap(day => day.variants.flatMap(variant => {
    const nutrients = variantNutrients(variant)
    const percent = (nutrients.kcal - targetKcal) / targetKcal * 100
    const percentages = macroEnergyPercentages(nutrients)
    const macros = nutrients.kcal > 0 ? (['carbs', 'protein', 'fat'] as const)
      .filter(nutrient => Math.abs(percentages[nutrient] - targetPercents[nutrient]) > targetTolerance.macroPoints)
      .map(nutrient => ({ nutrient, actualPercent: percentages[nutrient], targetPercent: targetPercents[nutrient], actualGrams: nutrients[nutrient], targetGrams: targetGrams[nutrient] })) : []
    const energy = Math.abs(percent) > targetTolerance.kcalPercent ? { actual: nutrients.kcal, target: targetKcal, percent } : undefined
    return energy || macros.length ? [{ weekday: day.weekday, variantId: variant.id, variantName: variant.name, energy, macros }] : []
  }))
}

/** Mean of all the menus: a single day would hide what happens in the rest of the week. */
export function averageMenuNutrients(diet: Pick<Diet, 'days'>): Nutrients {
  const menus = diet.days.flatMap(day => day.variants.map(variantNutrients))
  const sum = menus.reduce((total, menu) => ({ kcal: total.kcal + menu.kcal, protein: total.protein + menu.protein, carbs: total.carbs + menu.carbs, fat: total.fat + menu.fat }), emptyNutrients())
  const count = Math.max(menus.length, 1)
  return { kcal: sum.kcal / count, protein: sum.protein / count, carbs: sum.carbs / count, fat: sum.fat / count }
}
