import { beforeEach, describe, expect, it } from 'vitest'
import { createDiet, createPortion } from '../domain/diet'
import type { Food } from '../domain/models'
import { useAppStore } from './app-store'

const food: Food = { id: 'f', createdAt: '', updatedAt: '', name: 'Riso', category: 'Cereali', per100g: { kcal: 350, protein: 7, carbs: 78, fat: 1 }, preparation: 'crudo', source: 'Test', isCustom: true }

describe('modifiche al piano aperto', () => {
  beforeEach(() => {
    const diet = createDiet()
    diet.days.forEach(day => day.variants[0].meals.forEach(meal => meal.portions.push(createPortion(food))))
    useAppStore.getState().setDraft(diet)
  })

  it('una porzione modificata lascia intatti gli altri pasti e giorni, così non vengono ricalcolati', () => {
    const before = useAppStore.getState().draft
    useAppStore.getState().editDraft(draft => { draft.days[0].variants[0].meals[0].portions[0].grams = 80 })
    const after = useAppStore.getState().draft
    expect(after.days[0].variants[0].meals[0].portions[0].grams).toBe(80)
    expect(after.days[0].variants[0].meals[0]).not.toBe(before.days[0].variants[0].meals[0])
    expect(after.days[0].variants[0].meals[1]).toBe(before.days[0].variants[0].meals[1])
    expect(after.days[1]).toBe(before.days[1])
  })

  it('il nome del piano non tocca i giorni', () => {
    const before = useAppStore.getState().draft
    useAppStore.getState().editDraft(draft => { draft.name = 'Nuovo nome' })
    expect(useAppStore.getState().draft.name).toBe('Nuovo nome')
    expect(useAppStore.getState().draft.days).toBe(before.days)
  })

  it('una modifica non altera mai la versione precedente del piano', () => {
    const before = useAppStore.getState().draft
    const copy = structuredClone(before)
    useAppStore.getState().editDraft(draft => { draft.days[2].variants[0].meals.pop(); draft.days[3].variants[0].meals[0].portions[0].foodSnapshot.per100g.kcal = 1 })
    useAppStore.getState().editDraft(draft => { draft.days[3].variants[0].meals[1].name = 'Altro' })
    expect(before).toEqual(copy)
    expect(useAppStore.getState().dirty).toBe(true)
  })
})
