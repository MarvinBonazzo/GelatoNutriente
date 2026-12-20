import { cloneVariant, id, isLocalDate, now } from './diet'
import type { Diet, ID, LocalDate } from './models'

export interface CopyOptions { name: string; patientId?: ID; startsOn: LocalDate; endsOn?: LocalDate; keepNotes: boolean }

/** An independent draft with the same meals. Nothing of the original's history (assignment, revision) is carried over. */
export function duplicateDiet(diet: Diet, { name, patientId, startsOn, endsOn, keepNotes }: CopyOptions): Diet {
  return {
    id: id(), createdAt: now(), updatedAt: now(), schemaVersion: 1, revision: 0, status: 'draft', name: name.trim(), startsOn, notes: keepNotes ? diet.notes : '',
    ...(patientId ? { patientId } : {}), ...(endsOn ? { endsOn } : {}),
    days: diet.days.map(day => {
      const variants = day.variants.map(variant => cloneVariant(variant, variant.name))
      return { id: id(), weekday: day.weekday, variants, defaultVariantId: variants[day.variants.findIndex(variant => variant.id === day.defaultVariantId)].id }
    }),
  }
}

// UTC midnights: a local day can last 23 or 25 hours when the clocks change.
const dayMs = 86400000
const addDays = (date: LocalDate, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * dayMs).toISOString().slice(0, 10)

/** The day after the end of the original, or today when that is later, for as many days as the original lasted. */
export function copyDates({ startsOn, endsOn }: Pick<Diet, 'startsOn' | 'endsOn'>, today: LocalDate): { startsOn: LocalDate; endsOn?: LocalDate } {
  if (!endsOn || !isLocalDate(startsOn) || !isLocalDate(endsOn) || endsOn < startsOn) return { startsOn: today, endsOn: undefined }
  const next = addDays(endsOn, 1)
  const start = next > today ? next : today
  return { startsOn: start, endsOn: addDays(start, Math.round((Date.parse(endsOn) - Date.parse(startsOn)) / dayMs)) }
}

/** Names of the foods in the plan, alternatives included, that a patient excludes. They are reported, never removed. */
export function foodsToReview(diet: Pick<Diet, 'days'>, excludedFoodIds: ID[] = []): string[] {
  const excluded = new Set(excludedFoodIds)
  const portions = diet.days.flatMap(day => day.variants.flatMap(variant => variant.meals.flatMap(meal => meal.portions.flatMap(portion => [portion, ...(portion.alternatives ?? [])]))))
  return [...new Set(portions.filter(portion => excluded.has(portion.foodId)).map(portion => portion.foodSnapshot.name))].sort((a, b) => a.localeCompare(b, 'it'))
}
