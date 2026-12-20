import { memo, type KeyboardEvent } from 'react'
import { nextTab } from '../app/keyboard'
import { variantNutrients, weekdays } from '../domain/diet'
import { format } from '../domain/format'
import type { DietDay } from '../domain/models'

export const dayTabId = (panelId: string, weekday: number) => `${panelId}-${weekday}`

const DayTab = memo(function DayTab({ weekday, day, panelId, selected, onSelect }: { weekday: number; day?: DietDay; panelId: string; selected: boolean; onSelect: (weekday: number) => void }) {
  const kcal = day && variantNutrients(day.variants.find(v => v.id === day.defaultVariantId)!).kcal
  return <button role="tab" id={dayTabId(panelId, weekday)} aria-controls={panelId} aria-selected={selected} tabIndex={selected ? 0 : -1} className={selected ? 'active' : ''} onClick={() => onSelect(weekday)}><span>{weekdays[weekday]}</span>{day && <small>{kcal ? `${format(kcal)} kcal` : 'Da compilare'}</small>}</button>
})

/** One stop for the Tab key, then arrows, Home and End move between the days. With "days" each tab also shows its energy. */
export function WeekTabs({ label, panelId, weekday, days, onSelect }: { label: string; panelId: string; weekday: number; days?: DietDay[]; onSelect: (weekday: number) => void }) {
  function move(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const next = nextTab(event.key, weekday, weekdays.length)
    if (next === undefined) return
    event.preventDefault(); onSelect(next); (event.currentTarget.children[next] as HTMLElement).focus()
  }
  return <div className="week-tabs" role="tablist" aria-label={label} onKeyDown={move}>{weekdays.map((name, index) => <DayTab key={name} weekday={index} day={days?.find(day => day.weekday === index)} panelId={panelId} selected={weekday === index} onSelect={onSelect} />)}</div>
}
