import { describe, expect, it } from 'vitest'
import { isSaveShortcut, nextTab } from './keyboard'

const press = (key: string, keys: Partial<Record<'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey', boolean>> = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...keys })

describe('scorciatoia per salvare', () => {
  it('riconosce Ctrl+S e Cmd+S, anche con il blocco maiuscole', () => {
    expect(isSaveShortcut(press('s', { ctrlKey: true }))).toBe(true)
    expect(isSaveShortcut(press('s', { metaKey: true }))).toBe(true)
    expect(isSaveShortcut(press('S', { ctrlKey: true }))).toBe(true)
  })
  it('non scatta scrivendo una “s” o con altre combinazioni', () => {
    expect(isSaveShortcut(press('s'))).toBe(false)
    expect(isSaveShortcut(press('a', { ctrlKey: true }))).toBe(false)
    expect(isSaveShortcut(press('s', { ctrlKey: true, altKey: true }))).toBe(false)
    expect(isSaveShortcut(press('S', { ctrlKey: true, shiftKey: true }))).toBe(false)
  })
})

describe('spostamento fra i giorni con la tastiera', () => {
  it('usa le frecce, anche dall’ultimo al primo giorno, Inizio e Fine', () => {
    expect(nextTab('ArrowRight', 0, 7)).toBe(1)
    expect(nextTab('ArrowLeft', 1, 7)).toBe(0)
    expect(nextTab('ArrowRight', 6, 7)).toBe(0)
    expect(nextTab('ArrowLeft', 0, 7)).toBe(6)
    expect(nextTab('Home', 4, 7)).toBe(0)
    expect(nextTab('End', 4, 7)).toBe(6)
  })
  it('lascia al browser tutti gli altri tasti', () => {
    for (const key of ['Tab', 'Enter', ' ', 'ArrowDown', 'ArrowUp', 'a']) expect(nextTab(key, 2, 7)).toBeUndefined()
  })
})
