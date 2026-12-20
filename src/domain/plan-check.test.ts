import { describe, expect, it } from 'vitest'
import seedFoods from '../data/foods.json'
import { extraFoods } from '../data/extra-foods'
import { createDiet, createPortion, now } from './diet'
import { generateDietDraft } from './generator'
import { macroProfiles } from './macros'
import type { Food, Patient } from './models'
import { averageMenuNutrients, findTargetDeviations, patientForPlanView } from './plan-check'

// The app ships both lists: checking only the first one would hide real behaviour.
const foods = [...seedFoods as Food[], ...extraFoods]
const targetsOf = (id: string) => macroProfiles.find(profile => profile.id === id)!.targets
const person = (id: string, excludedFoodIds: string[] = []): Patient => ({ id, name: id, goals: '', notes: '', createdAt: now(), updatedAt: now(), intake: { preferences: '', exclusions: '', allergies: '', habits: '', preferredFoodIds: [], excludedFoodIds } })
const plantProteins = ['Tofu al naturale', 'Tofu affumicato', 'Tempeh', 'Seitan', 'Uovo intero', 'Albume', 'Uova di quaglia']
const meatAndFish = foods.filter(food => food.category === 'Proteine' && !plantProteins.includes(food.name)).map(food => food.id)

describe('paziente mostrato insieme al piano', () => {
  const alfa = person('alfa'); const beta = person('beta')
  it('nell’anteprima usa il paziente del piano, non il primo dell’elenco né quello selezionato altrove', () => {
    expect(patientForPlanView([alfa, beta], { preview: true, planPatientId: 'beta', selectedPatientId: '' })?.id).toBe('beta')
    expect(patientForPlanView([alfa, beta], { preview: true, planPatientId: 'beta', selectedPatientId: 'alfa' })?.id).toBe('beta')
  })
  it('nell’anteprima di un piano senza paziente non mostra gli obiettivi di nessuno', () => {
    expect(patientForPlanView([alfa, beta], { preview: true, planPatientId: undefined, selectedPatientId: 'alfa' })).toBeUndefined()
    expect(patientForPlanView([alfa, beta], { preview: true, planPatientId: 'eliminato', selectedPatientId: 'alfa' })).toBeUndefined()
  })
  it('nella vista paziente mantiene la selezione e il primo paziente come ripiego', () => {
    expect(patientForPlanView([alfa, beta], { preview: false, planPatientId: 'alfa', selectedPatientId: 'beta' })?.id).toBe('beta')
    expect(patientForPlanView([alfa, beta], { preview: false, selectedPatientId: '' })?.id).toBe('alfa')
    expect(patientForPlanView([], { preview: false, selectedPatientId: '' })).toBeUndefined()
  })
})

describe('giorni lontani dall’obiettivo', () => {
  it('non segnala una settimana che centra energia e macro', () => {
    const draft = generateDietDraft(createDiet(), foods, person('p'), 1800, 'fixed', targetsOf('general'))
    expect(findTargetDeviations(draft, 1800, targetsOf('general'))).toEqual([])
  })
  it.each([600, 3500])('segnala i giorni in cui %s kcal non sono raggiungibili', kcal => {
    const deviations = findTargetDeviations(generateDietDraft(createDiet(), foods, person('p'), kcal, 'fixed', targetsOf('general')), kcal, targetsOf('general'))
    expect(deviations.length).toBeGreaterThan(0)
    expect(deviations.some(item => item.energy)).toBe(true)
  })
  it('segnala le proteine mancanti anche quando le kcal sono esatte', () => {
    const targets = targetsOf('higher-protein')
    const deviations = findTargetDeviations(generateDietDraft(createDiet(), foods, person('p', meatAndFish), 1400, 'fixed', targets), 1400, targets)
    expect(deviations.length).toBeGreaterThan(0)
    const protein = deviations.flatMap(item => item.macros).filter(item => item.nutrient === 'protein')
    expect(protein.length).toBeGreaterThan(0)
    expect(protein.every(item => item.targetPercent === 30 && item.actualPercent < 25 && item.actualGrams < item.targetGrams)).toBe(true)
    expect(deviations.every(item => !item.energy)).toBe(true)
  })
  it('controlla ogni variante e tratta un giorno vuoto come scarto, senza numeri non validi', () => {
    const diet = createDiet()
    const deviations = findTargetDeviations(diet, 2000, targetsOf('general'))
    expect(deviations).toHaveLength(7)
    expect(deviations[0].energy).toEqual({ actual: 0, target: 2000, percent: -100 })
    const multiple = generateDietDraft(createDiet(), foods, person('p'), 3500, 'multiple', targetsOf('general'))
    expect(findTargetDeviations(multiple, 3500, targetsOf('general')).some(item => item.variantName === 'Opzione 2')).toBe(true)
  })
  it('riassume la media di tutta la settimana e non soltanto il lunedì', () => {
    const diet = createDiet()
    diet.days[0].variants[0].meals[0].portions = [createPortion(foods[0], 700)]
    expect(averageMenuNutrients(diet).kcal).toBeCloseTo(foods[0].per100g.kcal)
  })
  it('accetta lo scarto uguale alla tolleranza e segnala quello appena superiore', () => {
    const food: Food = { ...foods[0], per100g: { kcal: 100, carbs: 12.5, protein: 5, fat: 30 / 9 } }
    const withKcal = (kcal: number) => { const diet = createDiet(); for (const day of diet.days) day.variants[0].meals[0].portions = [createPortion(food, kcal)]; return diet }
    expect(findTargetDeviations(withKcal(1900), 2000, targetsOf('general'))).toEqual([])
    expect(findTargetDeviations(withKcal(1899), 2000, targetsOf('general'))).toHaveLength(7)
  })
})
