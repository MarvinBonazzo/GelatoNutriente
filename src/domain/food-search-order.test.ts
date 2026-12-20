import { describe, expect, it } from 'vitest'
import { defaultFoods } from '../data/catalog'
import { searchFoods } from './food-choices'

/** Alphabetical, as the archive hands them to the app. */
const foods = [...defaultFoods].sort((a, b) => a.name.localeCompare(b.name, 'it'))
const names = (query: string) => searchFoods(foods, query).map(food => food.name)

describe('ordine dei risultati della ricerca', () => {
  it('mette prima chi contiene la parola e poi chi la contiene in mezzo a un’altra', () => {
    expect(names('pollo')[0]).toMatch(/pollo/i)
    expect(names('pollo')[0]).not.toBe('Cipollotto')
    expect(names('pollo')).toContain('Cipollotto')
  })
  it('mette prima i nomi che cominciano con il testo scritto', () => {
    for (const query of ['riso', 'uovo', 'latte', 'pane']) expect(names(query)[0].toLowerCase().startsWith(query), `${query}: ${names(query)[0]}`).toBe(true)
  })
  it('a parità di rilevanza lascia l’ordine del catalogo e non perde risultati', () => {
    expect(searchFoods(foods, '')).toEqual(foods)
    expect(new Set(names('latte')).size).toBe(names('latte').length)
    const starting = names('pasta').filter(name => name.startsWith('Pasta'))
    expect(starting).toEqual(foods.filter(food => food.name.startsWith('Pasta')).map(food => food.name))
  })
})
