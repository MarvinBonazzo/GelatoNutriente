import { describe, expect, it } from 'vitest'
import { defaultFoods as foods } from '../data/catalog'
import { cloneVariant, createPortion, sampleDiet, validateDiet } from './diet'
import { copyDates, duplicateDiet, foodsToReview } from './duplicate-diet'
import type { Diet } from './models'

const named = (name: string) => foods.find(food => food.name === name)!
function original(): Diet {
  const diet = { ...sampleDiet(foods), name: 'Piano di Anna', patientId: 'anna', status: 'assigned' as const, revision: 4, patientVisible: true, assignedAt: '2026-01-01T10:00:00.000Z', startsOn: '2026-11-01', endsOn: '2026-11-30', notes: 'Bere a pasto' }
  const day = diet.days[0]
  day.variants.push(cloneVariant(day.variants[0], 'Opzione 2')); day.defaultVariantId = day.variants[1].id
  day.variants[0].meals[0].reason = 'Spiegazione della settimana originale'
  day.variants[0].meals[0].portions[0].alternatives = [createPortion(named('Mela'), 90)]
  return diet
}
const options = { name: ' Piano di dicembre ', patientId: 'anna', startsOn: '2026-12-01', endsOn: '2026-12-30', keepNotes: true }
const identifiers = (diet: Diet) => [diet.id, ...diet.days.flatMap(day => [day.id, ...day.variants.flatMap(v => [v.id, ...v.meals.flatMap(m => [m.id, ...m.portions.flatMap(p => [p.id, ...(p.alternatives ?? []).map(a => a.id)])])])])]
const contents = (diet: Diet) => diet.days.map(day => day.variants.map(v => v.meals.map(m => [m.name, m.portions.map(p => [p.foodId, p.grams, p.foodSnapshot, p.alternatives?.map(a => [a.foodId, a.grams])])])))

describe('duplica piano', () => {
  it('copia pasti, varianti e alternative in una bozza indipendente', () => {
    const source = original(); const before = structuredClone(source)
    const copy = duplicateDiet(source, options)
    expect(contents(copy)).toEqual(contents(source))
    expect(identifiers(copy).filter(value => identifiers(source).includes(value))).toEqual([])
    expect(copy.days[0].variants.findIndex(v => v.id === copy.days[0].defaultVariantId)).toBe(1)
    copy.days[0].variants[0].meals[0].portions[0].grams = 1
    copy.days[0].variants[0].meals[0].portions[0].foodSnapshot.per100g.kcal = 1
    expect(source).toEqual(before)
    expect(() => validateDiet(copy)).not.toThrow()
  })

  it('riparte come bozza mai salvata, mai assegnata e non visibile al paziente', () => {
    const copy = duplicateDiet(original(), options)
    expect(copy).toMatchObject({ status: 'draft', revision: 0, name: 'Piano di dicembre', patientId: 'anna', startsOn: '2026-12-01', endsOn: '2026-12-30', notes: 'Bere a pasto' })
    expect(copy.assignedAt).toBeUndefined()
    expect(copy.patientVisible).toBeUndefined()
    expect(copy.days[0].variants[0].meals[0].reason).toBeUndefined()
  })

  it('può cambiare paziente, togliere la fine e lasciare fuori le note', () => {
    const copy = duplicateDiet(original(), { ...options, patientId: undefined, endsOn: undefined, keepNotes: false })
    expect(copy.patientId).toBeUndefined()
    expect(copy.endsOn).toBeUndefined()
    expect(copy.notes).toBe('')
  })
})

describe('date proposte per la copia', () => {
  it('parte dal giorno dopo la fine e mantiene la durata', () => {
    expect(copyDates({ startsOn: '2026-12-01', endsOn: '2026-12-28' }, '2026-12-20')).toEqual({ startsOn: '2026-12-29', endsOn: '2027-01-25' })
  })
  it('se il piano è già finito o senza scadenza parte da oggi', () => {
    expect(copyDates({ startsOn: '2026-11-01', endsOn: '2026-11-07' }, '2026-12-20')).toEqual({ startsOn: '2026-12-20', endsOn: '2026-12-26' })
    expect(copyDates({ startsOn: '2026-11-01' }, '2026-12-20')).toEqual({ startsOn: '2026-12-20', endsOn: undefined })
  })
  it('non perde un giorno al cambio dell’ora legale', () => {
    expect(copyDates({ startsOn: '2027-03-22', endsOn: '2027-03-28' }, '2027-03-01')).toEqual({ startsOn: '2027-03-29', endsOn: '2027-04-04' })
  })
  it('non propone date inventate se quelle del piano non sono valide', () => {
    expect(copyDates({ startsOn: '', endsOn: '2026-11-07' }, '2026-12-20')).toEqual({ startsOn: '2026-12-20', endsOn: undefined })
  })
})

describe('alimenti da rivedere per il paziente della copia', () => {
  it('elenca una volta sola gli alimenti esclusi, anche fra le alternative', () => {
    const excluded = [named('Mela').id, named('Pasta di semola').id, named('Salmone').id]
    expect(foodsToReview(original(), excluded)).toEqual(['Mela', 'Pasta di semola'])
    expect(foodsToReview(original(), [])).toEqual([])
    expect(foodsToReview(original(), undefined)).toEqual([])
  })
})
