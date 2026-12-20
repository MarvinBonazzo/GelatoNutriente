import type { FoodGroup, VarietyRules } from './models'

/**
 * Weekly frequencies of the IEO Smartfood table (SINU, LARN V revision 2024; CREA guidelines 2018), read on 2026-12-20:
 * fish 3–4, legumes and soy 3–4 or more, white meat 1–2, red meat 0–1, 2–4 eggs (one or two courses of two eggs),
 * cheese 2–3, potatoes 1–2, processed meat to be avoided. Plant alternatives share the 1–2 portions of meat.
 * The limit on repeating the same main food is an operational choice of this app.
 */
export const defaultVarietyRules: VarietyRules = {
  maxSameMain: 2,
  groups: {
    fish: { min: 3, max: 4 }, legumes: { min: 3, max: 14 }, 'white-meat': { min: 1, max: 2 }, 'red-meat': { min: 0, max: 1 }, eggs: { min: 1, max: 2 },
    cheese: { min: 2, max: 3 }, 'plant-alternative': { min: 0, max: 2 }, 'processed-meat': { min: 0, max: 0 }, tubers: { min: 1, max: 2 },
  },
}
export const groupLabels: Record<FoodGroup, string> = {
  fish: 'Pesce', legumes: 'Legumi e soia', 'white-meat': 'Carne bianca', 'red-meat': 'Carne rossa', eggs: 'Uova', cheese: 'Formaggi',
  'plant-alternative': 'Alternative vegetali alla carne', 'processed-meat': 'Salumi e carni lavorate', tubers: 'Patate e tuberi (a cena)',
}
export const mainGroups = (Object.keys(groupLabels) as FoodGroup[]).filter(group => group !== 'tubers')

export function validateVarietyRules(rules: VarietyRules) {
  const ranges = Object.values(rules.groups)
  if (!Number.isInteger(rules.maxSameMain) || rules.maxSameMain < 1 || ranges.some(({ min, max }) => !Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max > 14 || min > max)) throw new Error('Controlla le regole di varietà: numeri interi da 0 a 14, con il minimo non superiore al massimo.')
  if (mainGroups.reduce((sum, group) => sum + rules.groups[group].min, 0) > 14) throw new Error('La somma dei minimi settimanali supera i 14 pasti principali: abbassa almeno un minimo.')
}
