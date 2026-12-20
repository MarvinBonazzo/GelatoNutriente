import { describe, expect, it } from 'vitest'
import { defaultFoods as foods } from '../data/catalog'
import { createDiet, createPortion, now } from './diet'
import { generateDietDraft } from './generator'
import { intakeWarnings, personForWarnings, planWarnings, targetWarnings } from './intake-warnings'
import { macroProfiles } from './macros'
import type { Patient } from './models'

const at = '2026-12-20'
const patient = (changes: Partial<Patient> = {}): Patient => ({ id: 'p', createdAt: now(), updatedAt: now(), name: 'Prova', goals: '', notes: '', birthDate: '1986-01-15', heightCm: 165, sexForFormula: 'female', initialAssessment: { date: '2026-09-01', weightKg: 70, heightCm: 165 }, energyProfile: { activityLevel: 'moderate' }, ...changes })
const person = personForWarnings(patient(), [], at)
const ids = (kcal: number, carbs: number, protein: number, fat: number, who = person) => intakeWarnings({ kcal, carbs: kcal * carbs / 400, protein: kcal * protein / 400, fat: kcal * fat / 900 }, who).map(warning => warning.id)
const targets = (id: string) => macroProfiles.find(profile => profile.id === id)!.targets

describe('segnalazioni sugli intervalli di riferimento', () => {
  it('non segnala un obiettivo comune', () => { expect(ids(2000, 50, 20, 30)).toEqual([]) })
  it('distingue le diete sotto 800 kcal e quelle fino a 1200', () => {
    expect(ids(799, 45, 35, 20)).toEqual(['very-low-energy', 'below-resting'])
    expect(ids(800, 45, 35, 20)).toEqual(['low-energy', 'below-resting'])
    expect(ids(1200, 50, 20, 30)).toContain('low-energy')
    expect(ids(1380, 50, 20, 30)).toEqual([])
  })
  it('segnala le proteine sotto 0,83 g per kg, usando l’ultimo peso', () => {
    // 70 kg × 0,83 = 58,1 g
    expect(intakeWarnings({ kcal: 2000, protein: 58.1 }, person)).toEqual([])
    const [warning] = intakeWarnings({ kcal: 2000, protein: 50 }, person)
    expect(warning).toMatchObject({ id: 'protein', source: { checked: at } })
    expect(warning.detail).toMatch(/50 g.*0,71.*70 kg/)
    const heavier = personForWarnings(patient(), [{ id: 'm', patientId: 'p', createdAt: now(), updatedAt: now(), date: '2026-12-01', weightKg: 90, circumferencesCm: {}, notes: '', enteredBy: 'nutritionist' }], at)
    expect(intakeWarnings({ kcal: 2000, protein: 60 }, heavier).map(item => item.id)).toEqual(['protein'])
  })
  it('segnala carboidrati e grassi fuori dagli intervalli EFSA, estremi compresi nel normale', () => {
    expect(ids(2000, 45, 20, 35)).toEqual([]); expect(ids(2000, 60, 20, 20)).toEqual([])
    expect(ids(2000, 35, 25, 40)).toEqual(['carbs', 'fat'])
    expect(ids(2000, 65, 20, 15)).toEqual(['carbs', 'fat'])
  })
  it('controlla anche l’obiettivo scritto a mano, finora mai confrontato con il dispendio a riposo', () => {
    const manual = patient({ energyProfile: { activityLevel: 'moderate', targetKcal: 1300, macroTargets: targets('general') } })
    expect(targetWarnings(1300, manual.energyProfile!.macroTargets, personForWarnings(manual, [], at)).map(item => item.id)).toEqual(['below-resting'])
  })
  it('non applica i riferimenti per adulti a minori, gravidanza e contesti particolari, ma segnala le kcal', () => {
    for (const changes of [{ birthDate: '2012-01-01' }, { anthropometryContext: 'pregnancy' }, { anthropometryContext: 'altered-composition' }] as Partial<Patient>[]) {
      expect(ids(700, 35, 5, 60, personForWarnings(patient(changes), [], at))).toEqual(['very-low-energy'])
    }
  })
  it('indica i giorni del piano sotto soglia, valuta i macro sulla media e ignora i giorni vuoti', () => {
    const diet = createDiet()
    expect(planWarnings(diet, person)).toEqual([])
    diet.days[2].variants[0].meals[0].portions = [createPortion(foods.find(food => food.name === 'Mela')!, 200)]
    const [energy, ...others] = planWarnings(diet, person)
    expect(energy).toMatchObject({ id: 'very-low-energy' }); expect(energy.detail).toContain('Mercoledì'); expect(energy.detail).not.toContain('Lunedì')
    expect(others.map(item => item.id)).toEqual(expect.arrayContaining(['protein', 'carbs', 'fat']))
    expect(planWarnings(generateDietDraft(createDiet(), foods, patient(), 2000, 'multiple', targets('general')), person)).toEqual([])
  })
  it('ogni segnalazione dice da dove viene e non parla di diagnosi', () => {
    for (const warning of intakeWarnings({ kcal: 700, carbs: 20, protein: 20, fat: 60 }, person)) {
      expect(warning.source?.url ?? warning.detail).toMatch(/^https:|operativ/)
      expect(`${warning.title} ${warning.detail}`).not.toMatch(/diagnos|patolog|malnutri/i)
    }
  })
})
