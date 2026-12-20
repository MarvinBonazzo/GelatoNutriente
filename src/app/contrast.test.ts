import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8')

const channel = (value: number) => value <= .03928 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4
const luminance = (hex: string) => { const full = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, '$&$&') : hex; const [r, g, b] = [1, 3, 5].map(i => channel(parseInt(full.slice(i, i + 2), 16) / 255)); return .2126 * r + .7152 * g + .0722 * b }
/** WCAG 2 contrast ratio between two colours. */
const contrast = (a: string, b: string) => { const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (light + .05) / (dark + .05) }

/** The pale green of highlighted boxes: text readable here is readable on every lighter background of the app. */
const palestBackground = '#edf4ed'
/** Text on dark green, and decorations that carry no information. */
const exceptions = new Set(['#fff', '#c0d5c7', '#e4a26c', '#a3b597'])

describe('leggibilità dei testi', () => {
  it('ogni colore di testo ha un contrasto di almeno 4,5 (WCAG 2, livello AA)', () => {
    const colours = new Set([...css.matchAll(/(?<![-\w])color:\s*(#[0-9a-f]{3,6})/gi), ...css.matchAll(/--muted:\s*(#[0-9a-f]{6})/gi)].map(match => match[1].toLowerCase()).filter(colour => !exceptions.has(colour)))
    expect(colours.size).toBeGreaterThan(10)
    expect([...colours].filter(colour => contrast(colour, palestBackground) < 4.5)).toEqual([])
  })
  it('il calcolo del contrasto dà i valori di riferimento', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21)
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2)
  })
})
