import { anthropometrySource, bodyMassIndex } from './anthropometry'
import type { EnergyCalculationMethod, estimateEnergyNeeds } from './clinical'
import { format, formatSigned } from './format'
import { macroGramTargets, type MacroTargets } from './macros'
import { references, type Reference } from './references'

/** One number of the app, opened up: formula, values entered, result and where the formula comes from. */
export interface Explanation { title: string; steps: { label: string; formula: string; values: string; result: string }[]; sources: Reference[]; cautions: string[] }
type Estimate = ReturnType<typeof estimateEnergyNeeds>

const kcal = (value: number) => `${format(value)} kcal`
/** Equations whose coefficients were compared with the publication (or its abstract) on 2026-12-20. */
const confirmedMethods: EnergyCalculationMethod[] = ['mifflin', 'owen', 'cunningham', 'katch-mcardle']
const enteredMethods: EnergyCalculationMethod[] = ['indirect-calorimetry', 'kcal-per-kg']

function restingSteps(estimate: Estimate) {
  if (estimate.restingKcal === undefined) return []
  if (estimate.method === 'indirect-calorimetry') return [{ label: 'Dispendio a riposo', formula: 'valore misurato con calorimetria', values: kcal(estimate.restingKcal), result: kcal(estimate.restingKcal) }]
  const values = estimate.formula.replace('massa magra', `${format(estimate.leanMassKg ?? 0, 1)} kg`).replace('peso', `${format(estimate.weightKg, 1)} kg`).replace('altezza', `${format(estimate.heightCm ?? 0, 1)} cm`).replace('età', `${estimate.age} anni`)
  return [{ label: 'Dispendio a riposo', formula: estimate.formula, values, result: kcal(estimate.restingKcal) }]
}

export function explainMaintenance(estimate: Estimate): Explanation {
  const cautions: string[] = []
  const entered = enteredMethods.includes(estimate.method)
  if (!entered && !confirmedMethods.includes(estimate.method)) cautions.push('I coefficienti di questo metodo sono quelli comunemente riportati, ma non è stato possibile rileggerli nella pubblicazione originale. Controllali prima dell’uso, oppure scegli Mifflin–St Jeor.')
  if (estimate.leanMassKg !== undefined) cautions.push(`Massa magra = peso meno la massa grassa misurata: ${format(estimate.leanMassKg, 1)} kg.`)
  if (estimate.olderThanOriginalSample) cautions.push('L’età supera quella del campione originario dell’equazione.')
  cautions.push('È una stima: il consumo reale di una persona può essere diverso. Qui i passaggi sono arrotondati, mentre l’app usa tutti i decimali: rifacendo i conti può mancare 1 kcal.')
  const daily = estimate.method === 'kcal-per-kg'
    ? { label: 'Mantenimento (TDEE)', formula: 'peso × coefficiente scelto dal professionista', values: estimate.formula, result: kcal(estimate.dailyKcal) }
    : { label: 'Mantenimento (TDEE)', formula: 'dispendio a riposo × livello di attività (PAL)', values: `${format(estimate.restingKcal!)} × ${format(estimate.activityFactor!, 1)}`, result: kcal(estimate.dailyKcal) }
  return {
    title: 'Mantenimento (TDEE)', steps: [...restingSteps(estimate), daily], cautions,
    sources: [{ label: estimate.methodLabel, url: estimate.source, checked: confirmedMethods.includes(estimate.method) ? '2026-12-20' : undefined }, ...(estimate.activityFactor ? [{ ...references.efsa, label: `Valori PAL: ${references.efsa.label}` }] : [])],
  }
}

/** Accepts a bare manual value too: the target can exist before the data needed by the formulas. */
export function explainTarget(target: Estimate | { targetKcal: number }): Explanation {
  const manual = { label: 'Valore scritto dal professionista', formula: 'ha la precedenza sul calcolo', values: kcal(target.targetKcal), result: kcal(target.targetKcal) }
  const title = 'Obiettivo energetico'
  if (!('method' in target)) return { title, steps: [manual], sources: [], cautions: ['Nella scheda del paziente mancano i dati per confrontarlo con una formula.'] }
  const maintenance = explainMaintenance(target)
  const steps = [...maintenance.steps]
  const sources = [...maintenance.sources]; const cautions = [...maintenance.cautions]
  if (target.goalAdjustmentKcal) {
    steps.push({ label: target.goalStrategyLabel, formula: 'mantenimento ± variazione per l’obiettivo', values: `${format(target.dailyKcal)} ${target.goalAdjustmentKcal < 0 ? '−' : '+'} ${format(Math.abs(target.goalAdjustmentKcal))} (${target.goalFormula})`, result: kcal(target.goalAdjustedKcal) })
    sources.push({ label: target.goalStrategyLabel, url: target.goalStrategySource, checked: target.goalStrategy === 'weekly-rate' ? '2026-12-20' : undefined })
    if (target.goalStrategy === 'weekly-rate') cautions.push('La regola delle 7.700 kcal per kg sovrastima la perdita reale nel tempo, perché il consumo cambia insieme al peso (Thomas 2013): non usarla per prevedere il peso.')
    else if (target.goalStrategy === 'percentage' || target.goalStrategy === 'fixed-kcal') cautions.push('La variazione proposta all’inizio è un punto di partenza dell’app, non un valore raccomandato: decidila tu.')
  }
  if (target.adjustmentKcal) steps.push({ label: 'Correzione del professionista', formula: 'risultato precedente ± correzione', values: `${format(target.goalAdjustedKcal)} ${target.adjustmentKcal < 0 ? '−' : '+'} ${format(Math.abs(target.adjustmentKcal))}`, result: kcal(target.calculatedTargetKcal) })
  if (target.manualOverride) { steps.push(manual); cautions.unshift(`Il calcolo darebbe ${kcal(target.calculatedTargetKcal)}: il piano usa il valore scritto a mano.`) }
  return { title, steps, sources, cautions }
}

export function explainMacroGrams(targetKcal: number, macros: MacroTargets): Explanation {
  const grams = macroGramTargets(targetKcal, macros)
  const step = (label: string, percent: number, factor: number, value: number) => ({ label, formula: `kcal × percentuale ÷ ${factor}`, values: `${format(targetKcal)} × ${format(percent, 1)}% ÷ ${factor}`, result: `${format(value, 1)} g` })
  return {
    title: 'Grammi dei macronutrienti', sources: [references.energyFactors],
    steps: [step('Carboidrati', macros.carbsPercent, 4, grams.carbs), step('Proteine', macros.proteinPercent, 4, grams.protein), step('Grassi', macros.fatPercent, 9, grams.fat)],
    cautions: ['Un grammo di carboidrati o di proteine vale 4 kcal, uno di grassi 9. La somma può differire di poco dalle kcal in etichetta, che contano anche fibre e arrotondamenti.'],
  }
}

export function explainBmi(weightKg: number, heightCm: number): Explanation {
  const metres = format(heightCm / 100, 3)
  return {
    title: 'BMI', sources: [{ label: 'NICE NG246 (riferimento della versione 0.7)', url: anthropometrySource, checked: '2026-09-09' }],
    steps: [{ label: 'BMI', formula: 'peso ÷ altezza in metri al quadrato', values: `${format(weightKg, 1)} kg ÷ (${metres} × ${metres}) m²`, result: `${format(bodyMassIndex(weightKg, heightCm), 2)} kg/m²` }],
    cautions: ['Non distingue massa grassa e massa magra: è un riferimento, non una diagnosi.'],
  }
}

export function explainDeviation(actualKcal: number, targetKcal: number): Explanation {
  return {
    title: 'Scarto dall’obiettivo', sources: [],
    steps: [
      { label: 'Scarto', formula: 'kcal della giornata − obiettivo', values: `${format(actualKcal)} − ${format(targetKcal)}`, result: `${formatSigned(actualKcal - targetKcal)} kcal` },
      { label: 'Percentuale raggiunta', formula: 'kcal della giornata ÷ obiettivo', values: `${format(actualKcal)} ÷ ${format(targetKcal)}`, result: `${format(actualKcal / targetKcal * 100)}%` },
    ],
    cautions: ['Le kcal della giornata sono la somma di ogni porzione: kcal per 100 g × grammi ÷ 100. Le alternative non vengono sommate.'],
  }
}
