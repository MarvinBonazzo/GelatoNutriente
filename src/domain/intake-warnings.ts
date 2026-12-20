import { adultReferenceEligibility } from './anthropometry'
import { estimateEnergyNeeds, latestWeightKg } from './clinical'
import { today, variantNutrients, weekdays } from './diet'
import { format } from './format'
import { macroGramTargets, type MacroTargets } from './macros'
import type { Diet, Measurement, Nutrients, Patient } from './models'
import { averageMenuNutrients } from './plan-check'
import { references, type Reference } from './references'

/**
 * Signals for the professional, never blocks or diagnoses. Thresholds, read on their sources on 2026-12-20:
 * - below 800 kcal/day "very low calorie diet", 800–1200 "low calorie diet" (Regulation (EU) 2017/1798, art. 5);
 * - protein 0.83 g/kg/day, carbohydrates 45–60% and fats 20–35% of energy for adults (EFSA 2017).
 */
export const intakeThresholds = { veryLowKcal: 800, lowKcal: 1200, proteinPerKg: .83, carbsPercent: [45, 60], fatPercent: [20, 35] } as const

export interface IntakeWarning { id: 'very-low-energy' | 'low-energy' | 'below-resting' | 'protein' | 'carbs' | 'fat'; title: string; detail: string; source?: Reference }
export interface WarningPerson { weightKg?: number; restingKcal?: number; /** False when adult reference values do not describe the person. */ adultReferences: boolean }

export function personForWarnings(patient: Patient | undefined, measurements: Measurement[], date = today()): WarningPerson {
  if (!patient) return { adultReferences: true }
  const weightKg = latestWeightKg(patient, measurements, date)
  // A missing birth date is not a reason to hide the signals: every message names the adult reference.
  const adultReferences = !patient.birthDate ? (patient.anthropometryContext ?? 'standard') === 'standard' : !adultReferenceEligibility(patient, date)
  let restingKcal: number | undefined
  try { restingKcal = estimateEnergyNeeds(patient, measurements, date).restingKcal } catch { /* Not enough data: the comparison is skipped. */ }
  return { weightKg, restingKcal, adultReferences }
}

const energyWarning = (kcal: number, where = ''): IntakeWarning | undefined => {
  const value = Math.round(kcal)
  if (value < intakeThresholds.veryLowKcal) return { id: 'very-low-energy', title: `Energia sotto ${intakeThresholds.veryLowKcal} kcal`, detail: `${where || `${format(value)} kcal al giorno.`} Sotto ${intakeThresholds.veryLowKcal} kcal la norma europea parla di dieta a bassissimo contenuto calorico, che richiede un controllo sanitario specifico.`, source: references.lowEnergyDiets }
  if (value <= intakeThresholds.lowKcal) return { id: 'low-energy', title: `Energia fra ${intakeThresholds.veryLowKcal} e ${format(intakeThresholds.lowKcal)} kcal`, detail: `${where || `${format(value)} kcal al giorno.`} È l’intervallo che la norma europea chiama dieta a basso contenuto calorico.`, source: references.lowEnergyDiets }
}

/** Missing macros are skipped, so that a target can be checked before choosing its split. */
export function intakeWarnings(intake: { kcal: number } & Partial<Nutrients>, person: WarningPerson, withEnergy = true): IntakeWarning[] {
  const { kcal, protein, carbs, fat } = intake
  if (!Number.isFinite(kcal) || kcal <= 0) return []
  const warnings: (IntakeWarning | undefined)[] = [withEnergy ? energyWarning(kcal) : undefined]
  if (person.restingKcal !== undefined && Math.round(kcal) < Math.round(person.restingKcal)) warnings.push({ id: 'below-resting', title: 'Energia sotto il dispendio a riposo', detail: `${format(kcal)} kcal contro circa ${format(person.restingKcal)} kcal stimate a riposo. È un confronto operativo dell’app, non una soglia di linea guida.` })
  if (person.adultReferences) {
    if (protein !== undefined && person.weightKg) {
      const perKg = Math.round(protein / person.weightKg * 100) / 100
      if (perKg < intakeThresholds.proteinPerKg) warnings.push({ id: 'protein', title: `Proteine sotto ${format(intakeThresholds.proteinPerKg, 2)} g per kg`, detail: `${format(protein)} g al giorno sono ${format(perKg, 2)} g per kg, con un peso di ${format(person.weightKg, 1)} kg. Il riferimento EFSA per adulti sani è ${format(intakeThresholds.proteinPerKg, 2)}; con un peso molto alto il confronto va interpretato.`, source: references.efsa })
    }
    if (carbs !== undefined && fat !== undefined && protein !== undefined) {
      const energy = carbs * 4 + protein * 4 + fat * 9
      const range = (id: 'carbs' | 'fat', name: string, value: number, [min, max]: readonly [number, number]) => {
        const percent = Math.round(value / energy * 100)
        if (percent < min || percent > max) warnings.push({ id, title: `${name} ${percent < min ? 'sotto' : 'sopra'} l’intervallo di riferimento`, detail: `${percent}% dell’energia. L’intervallo EFSA per adulti è ${min}–${max}%: una scelta diversa può essere voluta, ma va motivata.`, source: references.efsa })
      }
      if (energy > 0) { range('carbs', 'Carboidrati', carbs * 4, intakeThresholds.carbsPercent); range('fat', 'Grassi', fat * 9, intakeThresholds.fatPercent) }
    }
  }
  return warnings.filter(warning => warning !== undefined)
}

export function targetWarnings(targetKcal: number, macros: MacroTargets | undefined, person: WarningPerson) {
  let grams: Partial<Nutrients> = {}
  try { if (macros) grams = macroGramTargets(targetKcal, macros) } catch { /* The form already explains an invalid split. */ }
  return intakeWarnings({ ...grams, kcal: targetKcal }, person)
}

/** Energy is checked menu by menu; the other references describe usual intake, so they use the average of the compiled menus. */
export function planWarnings(diet: Pick<Diet, 'days'>, person: WarningPerson): IntakeWarning[] {
  const menus = diet.days.flatMap(day => day.variants.map(variant => ({ day, variant, kcal: variantNutrients(variant).kcal })).filter(menu => menu.kcal > 0))
  if (!menus.length) return []
  const energy = (['very-low-energy', 'low-energy'] as const).flatMap(id => {
    const found = menus.filter(menu => energyWarning(menu.kcal)?.id === id)
    if (!found.length) return []
    const where = found.map(({ day, variant, kcal }) => `${weekdays[day.weekday]}${day.variants.length > 1 ? ` (${variant.name})` : ''} ${format(kcal)} kcal`).join(', ')
    return [energyWarning(found[0].kcal, `${where}.`)!]
  })
  const compiled = { ...diet, days: diet.days.map(day => ({ ...day, variants: day.variants.filter(variant => menus.some(menu => menu.variant === variant)) })) }
  return [...energy, ...intakeWarnings(averageMenuNutrients(compiled), person, false).map(warning => ({ ...warning, detail: `Media dei menu compilati: ${warning.detail}` }))]
}
