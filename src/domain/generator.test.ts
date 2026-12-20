import { describe, expect, it } from 'vitest'
import { defaultFoods as foods } from '../data/catalog'
import { cloneVariant, createDiet, now } from './diet'
import { foodKinds, servingFor } from './food-kinds'
import { generateWeek, type GeneratedWeek } from './generator'
import { macroProfiles } from './macros'
import type { Food, Patient, VarietyRules } from './models'
import { findTargetDeviations } from './plan-check'
import { sharedPlan } from './transfer'
import { defaultVarietyRules } from './variety'

const targets = (id: string) => macroProfiles.find(profile => profile.id === id)!.targets
const person = (id: string, choices: { excluded?: string[]; preferred?: string[]; rules?: VarietyRules } = {}): Patient => ({ id, name: id, goals: '', notes: '', createdAt: now(), updatedAt: now(), varietyRules: choices.rules, intake: { preferences: '', exclusions: '', allergies: '', habits: '', preferredFoodIds: choices.preferred ?? [], excludedFoodIds: choices.excluded ?? [] } })
const ids = (...names: string[]) => names.map(name => foods.find(food => food.name === name)!.id)
const where = (test: (food: Food) => boolean) => foods.filter(test).map(food => food.id)
const group = (food: Food) => food.kind && foodKinds[food.kind].group
const generate = (patient: Patient, kcal = 2000, profile = 'general', mode: 'fixed' | 'multiple' = 'fixed', catalog = foods) => generateWeek(createDiet(), catalog, patient, { targetKcal: kcal, mode, macroTargets: targets(profile) })
const menu = (week: GeneratedWeek, option = 0) => week.diet.days.map(day => day.variants[option].meals)
const portions = (week: GeneratedWeek, option = 0) => menu(week, option).flatMap(meals => meals.flatMap(meal => meal.portions))
const foodOf = (foodId: string, catalog = foods) => catalog.find(food => food.id === foodId)!
/** Main course of lunch and dinner for each day. */
const mains = (week: GeneratedWeek, option = 0, catalog = foods) => menu(week, option).map(meals => [meals[2], meals[4]].map(meal => foodOf(meal.portions.find(portion => foodKinds[foodOf(portion.foodId, catalog).kind!].role === 'main')!.foodId, catalog)))
const groupCount = (week: GeneratedWeek, name: string, option = 0) => mains(week, option).flat().filter(food => group(food) === name).length
const count = (values: string[]) => values.reduce((total, value) => total.set(value, (total.get(value) ?? 0) + 1), new Map<string, number>())
const patients = ['uno', 'due', 'tre', 'quattro', 'cinque']

describe('varietà della settimana', () => {
  it.each(patients)('rispetta le frequenze predefinite (paziente %s)', id => {
    const week = generate(person(id))
    for (const [name, rule] of Object.entries(defaultVarietyRules.groups)) {
      if (name === 'tubers') continue
      expect(groupCount(week, name), name).toBeGreaterThanOrEqual(rule.min)
      expect(groupCount(week, name), name).toBeLessThanOrEqual(rule.max)
    }
    expect(Math.max(...count(mains(week).flat().map(food => food.id)).values())).toBeLessThanOrEqual(2)
    expect(week.notes).toEqual([])
  })
  it('non ripete la cena nel pranzo del giorno dopo, né lo stesso secondo due volte al giorno', () => {
    for (const id of patients) {
      const week = mains(generate(person(id)))
      week.forEach(([lunch, dinner], day) => {
        expect(lunch.id).not.toBe(dinner.id)
        if (day) expect(week[day - 1][1].id).not.toBe(lunch.id)
      })
    }
  })
  it('propone nello stesso giorno due opzioni con secondi diversi, ciascuna entro le regole', () => {
    const week = generate(person('uno'), 2000, 'general', 'multiple')
    const [first, second] = [mains(week, 0), mains(week, 1)]
    first.forEach((day, index) => { for (const food of day) expect(second[index].map(item => item.id)).not.toContain(food.id) })
    for (const option of [0, 1]) { expect(groupCount(week, 'fish', option)).toBeGreaterThanOrEqual(3); expect(groupCount(week, 'red-meat', option)).toBeLessThanOrEqual(1) }
  })
  it('applica le regole scelte dal professionista per il paziente', () => {
    const rules: VarietyRules = { maxSameMain: 1, groups: { ...defaultVarietyRules.groups, fish: { min: 5, max: 5 }, 'red-meat': { min: 0, max: 0 } } }
    const week = generate(person('uno', { rules }))
    expect(groupCount(week, 'fish')).toBe(5)
    expect(groupCount(week, 'red-meat')).toBe(0)
    expect(Math.max(...count(mains(week).flat().map(food => food.id)).values())).toBe(1)
  })
  it('usa un catalogo molto più ampio dei 43 alimenti scritti a mano e cambia menu fra pazienti diversi', () => {
    const weeks = patients.map(id => generate(person(id)))
    expect(new Set(weeks.flatMap(week => portions(week).map(portion => portion.foodId))).size).toBeGreaterThan(80)
    expect(new Set(weeks.map(week => JSON.stringify(portions(week).map(portion => portion.foodId)))).size).toBe(patients.length)
  })
  it('dà sempre lo stesso risultato con gli stessi dati', () => {
    const simple = (week: GeneratedWeek) => portions(week).map(portion => [portion.foodId, portion.grams])
    expect(simple(generate(person('uno')))).toEqual(simple(generate(person('uno'))))
  })
})

describe('preferenze, esclusioni e alimenti personali', () => {
  const mine: Food = { id: 'mio-pesce', createdAt: now(), updatedAt: now(), name: 'Pesce del nonno', category: 'Proteine', preparation: 'crudo', source: 'etichetta', isCustom: true, kind: 'fish', serving: { typical: 120, min: 100, max: 140, step: 20 }, per100g: { kcal: 95, protein: 20, carbs: 0, fat: 1.5 } }
  it('usa un alimento personale preferito con la sua porzione, e lo ignora spiegandolo se non ha un uso', () => {
    const week = generate(person('uno', { preferred: [mine.id] }), 2000, 'general', 'fixed', [...foods, mine])
    const used = portions(week).filter(portion => portion.foodId === mine.id)
    expect(used.length).toBeGreaterThan(0)
    expect(used.every(portion => [100, 120, 140].includes(portion.grams))).toBe(true)
    const unused = generate(person('uno', { preferred: [mine.id] }), 2000, 'general', 'fixed', [...foods, { ...mine, kind: undefined }])
    expect(portions(unused).some(portion => portion.foodId === mine.id)).toBe(false)
    expect(unused.notes.join(' ')).toContain('Pesce del nonno')
  })
  it('usa i preferiti che prima erano ignorati, senza farli diventare l’unica scelta', () => {
    const preferred = ids('Branzino', 'Coscia di pollo', 'Pistacchi', 'Mela')
    const used = count(portions(generate(person('uno', { preferred }))).map(portion => portion.foodId))
    for (const id of preferred) expect(used.get(id) ?? 0, id).toBeGreaterThan(0)
    expect(used.get(preferred[3])!).toBeLessThanOrEqual(7)
  })
  it.each([
    ['senza latticini', where(food => food.category === 'Latticini')],
    ['vegano', where(food => food.category === 'Latticini' || ['fish', 'white-meat', 'red-meat', 'processed-meat', 'eggs'].includes(group(food) ?? ''))],
    ['senza glutine, avena compresa', where(food => !!food.allergens?.includes('gluten'))],
    ['senza frutta a guscio', where(food => !!food.allergens?.includes('nuts'))],
  ])('compila la settimana %s senza usare alimenti esclusi', (_, excluded) => {
    for (const id of patients) {
      const week = generate(person(id, { excluded }))
      expect(portions(week).some(portion => excluded.includes(portion.foodId))).toBe(false)
      expect(findTargetDeviations(week.diet, 2000, targets('general'))).toEqual([])
    }
  })
  it('dichiara la regola che le esclusioni rendono impossibile', () => {
    const week = generate(person('uno', { excluded: where(food => group(food) === 'fish') }))
    expect(groupCount(week, 'fish')).toBe(0)
    expect(week.notes).toContainEqual(expect.stringMatching(/Pesce.*0.*3.*esclus/))
  })
  it('si ferma con una spiegazione se i limiti massimi non bastano a coprire i pasti', () => {
    const groups = Object.fromEntries(Object.keys(defaultVarietyRules.groups).map(name => [name, { min: 0, max: 1 }])) as VarietyRules['groups']
    expect(() => generate(person('uno', { rules: { maxSameMain: 2, groups } }))).toThrow(/14 pasti/)
    expect(() => generate(person('uno', { excluded: where(food => food.kind === 'oil') }))).toThrow(/Nessun alimento.*esclus/)
  })
})

describe('porzioni e spiegazioni', () => {
  it.each([1400, 1800, 2000, 2200, 2800])('resta nei limiti pratici di ogni alimento e vicino agli obiettivi a %s kcal', kcal => {
    for (const profile of macroProfiles) for (const id of patients.slice(0, 2)) {
      const week = generate(person(id), kcal, profile.id)
      for (const portion of portions(week)) {
        const { min, max, step } = servingFor(foodOf(portion.foodId))!
        expect(portion.grams >= min && portion.grams <= max && portion.grams % step === 0, `${portion.foodSnapshot.name} ${portion.grams}`).toBe(true)
      }
      expect(findTargetDeviations(week.diet, kcal, profile.targets), `${profile.id} ${id}`).toEqual([])
    }
  })
  it('non supera le porzioni giornaliere della tabella: 3 di frutta, 3 di latte o yogurt, 1 di frutta secca', () => {
    for (const day of menu(generate(person('uno'), 3500))) {
      const grams = (role: string) => day.flatMap(meal => meal.portions).filter(portion => foodKinds[foodOf(portion.foodId).kind!].role === role).reduce((sum, portion) => sum + portion.grams, 0)
      expect(grams('fruit')).toBeLessThanOrEqual(450)
      expect(grams('milk')).toBeLessThanOrEqual(375)
      expect(grams('nuts')).toBeLessThanOrEqual(30)
    }
  })
  it('spiega ogni pasto con una riga, senza copiare testo clinico', () => {
    const patient = person('uno', { preferred: ids('Merluzzo') }); patient.intake!.allergies = 'TESTO PRIVATO'
    const week = generate(patient)
    const meals = menu(week).flat()
    expect(meals.every(meal => !!meal.reason && !meal.reason.includes('\n'))).toBe(true)
    expect(meals.map(meal => meal.reason).join(' ')).not.toContain('TESTO PRIVATO')
    expect(meals.find(meal => meal.portions.some(portion => portion.foodSnapshot.name === 'Merluzzo'))!.reason).toMatch(/Pesce.*preferit/)
  })
  it('aumenta le fibre e riduce i saturi quando i valori sono presenti', () => {
    // Synthetic figures used only to exercise the optimiser: they are not nutritional data.
    const detailed = (better: boolean) => foods.map(food => ({ ...food, per100g: { ...food.per100g, fiber: better && ['vegetable', 'grain', 'cooked-legumes'].includes(food.kind ?? '') ? food.per100g.carbs * .06 : food.per100g.carbs * .03, saturatedFat: food.per100g.fat * .2 } }))
    const plain = generate(person('uno')); const aware = generate(person('uno'), 2000, 'general', 'fixed', detailed(true))
    const fiber = (week: GeneratedWeek) => portions(week).reduce((sum, portion) => sum + foodOf(portion.foodId, detailed(true)).per100g.fiber! * portion.grams / 100, 0) / 7
    expect(fiber(aware)).toBeGreaterThan(fiber(plain))
    expect(findTargetDeviations(aware.diet, 2000, targets('general'))).toEqual([])
  })
  it('non premia gli alimenti a cui manca un valore: se i dati sono parziali lo dice e non li usa', () => {
    // Synthetic figures again. One food lacks the value: the menu must not change because of the missing data.
    const lacking = ids('Zucchine')[0]
    const partial = foods.map(food => food.id === lacking ? food : { ...food, per100g: { ...food.per100g, fiber: food.per100g.carbs * .03 } })
    const week = generate(person('uno'), 2000, 'general', 'fixed', partial)
    expect(portions(week).map(portion => [portion.foodId, portion.grams])).toEqual(portions(generate(person('uno'))).map(portion => [portion.foodId, portion.grams]))
    expect(week.notes).toContainEqual(expect.stringMatching(/Fibre.*Zucchine/))
    // One value alone is the normal state of the catalog: repeating the warning at every draft would hide the useful ones.
    const single = foods.map(food => food.id === lacking ? { ...food, per100g: { ...food.per100g, fiber: 1 } } : food)
    expect(generate(person('uno'), 2000, 'general', 'fixed', single).notes).toEqual([])
  })
  it('toglie la spiegazione dalle copie del giorno e dal file condiviso, dove non sarebbe più vera', () => {
    const { diet } = generate(person('uno'))
    expect(cloneVariant(diet.days[0].variants[0], 'Copia').meals.some(meal => 'reason' in meal)).toBe(false)
    expect(JSON.stringify(sharedPlan(diet))).not.toContain('"reason"')
    expect(diet.days[0].variants[0].meals[0].reason).toBeTruthy()
  })
})
