import Dexie from 'dexie'
import { expect, it } from 'vitest'
import { defaultFoods } from '../data/catalog'
import { id, now, sampleDiet } from '../domain/diet'
import type { Food } from '../domain/models'
import { createIndexedDbRepositories, LocalDatabase } from './indexed-db'

/** Foods exactly as version 0.7 stored them: no kind, allergens, source date or status. */
const oldFormat = (food: Food): Food => ({ id: food.id, createdAt: food.createdAt, updatedAt: food.updatedAt, name: food.name, category: food.category, per100g: food.per100g, preparation: food.preparation, source: food.source, isCustom: food.isCustom })
const mine: Food = { id: 'alimento-mio', createdAt: now(), updatedAt: now(), name: 'Pane di casa', category: 'Cereali', preparation: 'cotto', source: 'Ricetta', isCustom: true, per100g: { kcal: 250, protein: 8, carbs: 50, fat: 2 } }

it('aggiorna il catalogo v2 conservando valori, alimenti personali, pazienti e piani', async () => {
  const name = `catalogo-${id()}`
  const old = new Dexie(name)
  old.version(1).stores({ patients: 'id, name, updatedAt', diets: 'id, patientId, status, updatedAt', foods: 'id, name, category', measurements: 'id, patientId, [patientId+date]', appointments: 'id, patientId, startsAt, status', shoppingLists: 'id, dietId, patientId', meta: 'key' })
  old.version(2).stores({ studio: 'id' })
  const cod = { ...oldFormat(defaultFoods.find(food => food.name === 'Merluzzo')!), name: 'Merluzzo del mercato', per100g: { kcal: 80, protein: 17, carbs: 0, fat: 1 } }
  const diet = sampleDiet(defaultFoods.map(oldFormat))
  const patient = { id: 'p', createdAt: now(), updatedAt: now(), name: 'Prova', goals: '', notes: '' }
  await old.table('foods').bulkPut([cod, mine]); await old.table('diets').put(diet); await old.table('patients').put(patient); old.close()
  const upgraded = new LocalDatabase(name)
  try {
    expect(await upgraded.foods.get(cod.id)).toEqual({ ...cod, kind: 'fish', allergens: ['fish'], sourceDate: '2026-09-08', status: 'indicative' })
    expect(await upgraded.foods.get(mine.id)).toEqual(mine)
    expect(await upgraded.diets.get(diet.id)).toEqual(diet)
    expect(await upgraded.patients.get('p')).toEqual(patient)
  } finally { await upgraded.delete() }
})
it('completa il catalogo ripristinando un vecchio backup e conserva i nuovi campi in quelli nuovi', async () => {
  const db = new LocalDatabase(`backup-${id()}`); const repo = createIndexedDbRepositories(db); await repo.initialize()
  try {
    const backup = await repo.exportBackup()
    await repo.restoreBackup({ ...backup, foods: [...defaultFoods.map(oldFormat), mine] })
    expect((await repo.foods.get('food-020'))?.kind).toBe('fish')
    expect(await repo.foods.get(mine.id)).toEqual(mine)
    const detailed: Food = { ...mine, kind: 'bread', serving: { typical: 60, min: 30, max: 90, step: 10 }, allergens: ['gluten'], allergensToCheck: true, sourceDate: '2026-12-20', status: 'verified', per100g: { ...mine.per100g, fiber: 4, sugars: 2, saturatedFat: .4, sodiumMg: 400 } }
    await repo.restoreBackup(JSON.parse(JSON.stringify({ ...backup, foods: [detailed] })))
    expect(await repo.foods.get(mine.id)).toEqual(detailed)
  } finally { await db.delete() }
})
it('rifiuta porzioni incoerenti e valori “verificati” senza fonte e data', async () => {
  const db = new LocalDatabase(`valida-${id()}`); const repo = createIndexedDbRepositories(db)
  try {
    await expect(repo.foods.save({ ...mine, kind: 'bread', serving: { typical: 60, min: 80, max: 90, step: 10 } })).rejects.toThrow('porzion')
    await expect(repo.foods.save({ ...mine, status: 'verified' })).rejects.toThrow('fonte')
    await expect(repo.foods.save({ ...mine, status: 'verified', sourceDate: '2026-12-01' })).resolves.toBeDefined()
  } finally { await db.delete() }
})
