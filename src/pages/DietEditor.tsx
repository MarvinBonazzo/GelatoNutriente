import { lazy, memo, Suspense, useCallback, useEffect, useEffectEvent, useMemo, useState } from 'react'
import { ArrowDown, Check, CheckCheck, Columns2, Copy, CopyPlus, Eye, FilePlus2, Plus, Save, Sparkles, Trash2, UserPlus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { isSaveShortcut } from '../app/keyboard'
import { cloneVariant, createDiet, createPortion, id, sampleDiet, variantNutrients, weekdays } from '../domain/diet'
import type { DayVariant, Diet, DietDay, Food, Meal } from '../domain/models'
import { useAppStore } from '../store/app-store'
import { DayCard } from '../components/DayCard'
import { FoodCatalog } from '../components/FoodCatalog'
import { NutrientSummary } from '../components/NutrientSummary'
import { format } from '../domain/format'
import { Modal } from '../components/Modal'
import { LoadBoundary } from '../components/LoadBoundary'
import { DietActions } from '../components/DietActions'
import { DietGenerator } from '../components/DietGenerator'
import { DuplicateDialog } from '../components/DuplicateDialog'
import { VariantsDialog } from '../components/VariantsDialog'
import { estimateEnergyNeeds, resolveEnergyTarget } from '../domain/clinical'
import { explainTarget } from '../domain/explain'
import { personForWarnings, planWarnings } from '../domain/intake-warnings'
import { IntakeWarnings } from '../components/IntakeWarnings'

const PatientForm = lazy(() => import('../components/PatientForm').then(module => ({ default: module.PatientForm })))

const DayTab = memo(function DayTab({ day, selected, onSelect }: { day: DietDay; selected: boolean; onSelect: (weekday: number) => void }) {
  const kcal = variantNutrients(day.variants.find(v => v.id === day.defaultVariantId)!).kcal
  return <button role="tab" aria-selected={selected} className={selected ? 'active' : ''} onClick={() => onSelect(day.weekday)}><span>{weekdays[day.weekday]}</span><small>{kcal ? `${format(kcal)} kcal` : 'Da compilare'}</small></button>
})

export function DietEditor() {
  const { draft, dirty, diets, patients, foods, measurements, editDraft, setDraft, saveDraft } = useAppStore()
  const [weekday, setWeekday] = useState(0)
  const [variantId, setVariantId] = useState('')
  const [mealId, setMealId] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [modal, setModal] = useState<'patient' | 'meal' | 'duplicate' | 'variants' | null>(null)
  const [mealName, setMealName] = useState('')
  const day = draft.days.find(d => d.weekday === weekday)!
  const variant = day.variants.find(v => v.id === variantId) ?? day.variants.find(v => v.id === day.defaultVariantId) ?? day.variants[0]
  const activeMeal = variant.meals.find(m => m.id === mealId) ?? variant.meals[0]
  const activePatient = patients.find(p => p.id === draft.patientId)
  // "editDraft" keeps unchanged days, variants and meals as they were, so each figure below is computed only when its own data change.
  const activeTargetKcal = useMemo(() => {
    try { return activePatient && resolveEnergyTarget(activePatient, measurements).targetKcal } catch { /* Missing inputs are explained in the patient form. */ }
  }, [activePatient, measurements])
  const explainActiveTarget = useCallback(() => {
    try { return explainTarget(estimateEnergyNeeds(activePatient!, measurements)) } catch { return explainTarget({ targetKcal: activeTargetKcal! }) }
  }, [activePatient, measurements, activeTargetKcal])
  const person = useMemo(() => personForWarnings(activePatient, measurements), [activePatient, measurements])
  const warnings = useMemo(() => planWarnings({ days: draft.days }, person), [draft.days, person])
  const nutrients = useMemo(() => variantNutrients(variant), [variant])
  const filledDays = draft.days.filter(day => day.variants.some(v => v.meals.some(m => m.portions.length))).length
  const updateVariant = useCallback((change: (variant: DayVariant) => void) => {
    editDraft(d => change(d.days.find(d => d.id === day.id)!.variants.find(v => v.id === variant.id)!))
  }, [editDraft, day.id, variant.id])
  const changeMeal = useCallback((meal: Meal) => updateVariant(v => { // The explanation describes the generated portions: it would be wrong after an edit.
    const { reason: _reason, ...edited } = meal; v.meals = v.meals.map(m => m.id === meal.id ? edited : m) }), [updateVariant])
  const selectMeal = useCallback((id: string) => {
    setMealId(id)
    if (window.matchMedia('(max-width: 1100px)').matches) document.getElementById('food-catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])
  const removeMeal = useCallback((meal: Meal) => {
    if (meal.portions.length && !window.confirm(`Eliminare ${meal.name} e i suoi alimenti?`)) return
    updateVariant(v => { v.meals = v.meals.filter(m => m.id !== meal.id) })
  }, [updateVariant])
  const selectDay = useCallback((weekday: number) => { setWeekday(weekday); setVariantId(''); setMealId('') }, [])
  function openDraft(next: Diet, changed = false) { setDraft(next, changed); setVariantId(''); setWeekday(0); setMealId(''); setError('') }
  function replaceDraft(next: Diet, changed = false) {
    if (dirty && !window.confirm('Le modifiche del piano non sono salvate. Vuoi scartarle e aprire un altro piano?')) return
    openDraft(next, changed)
  }
  async function save(assign = false) {
    setError(''); setSaving(true)
    try { await saveDraft(assign ? 'assigned' : undefined) }
    catch (error) { setError(error instanceof Error ? error.message : 'Non è stato possibile salvare. Riprova.') }
    finally { setSaving(false) }
  }
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (!isSaveShortcut(event)) return
    event.preventDefault() // The browser would offer to save the web page.
    if (!event.repeat && !saving && !document.querySelector('dialog[open]')) void save()
  })
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])
  const activeMealId = activeMeal?.id
  const addFood = useCallback((food: Food) => {
    if (!activeMealId) return
    updateVariant(v => { const meal = v.meals.find(m => m.id === activeMealId)!; delete meal.reason; meal.portions.push(createPortion(food)) })
  }, [activeMealId, updateVariant])
  function duplicateVariant() {
    const copy = cloneVariant(variant, `Opzione ${day.variants.length + 1}`)
    editDraft(d => { d.days.find(d => d.id === day.id)!.variants.push(copy) })
    setVariantId(copy.id); setMealId('')
  }
  function copyDay(targetWeekday: number) {
    const destination = draft.days.find(d => d.weekday === targetWeekday)!
    if (destination.variants.some(v => v.meals.some(m => m.portions.length)) && !window.confirm(`Sostituire i pasti e le varianti di ${weekdays[targetWeekday]} con quelli di ${weekdays[weekday]}?`)) return
    editDraft(d => {
      const target = d.days.find(d => d.id === destination.id)!
      const defaultIndex = day.variants.findIndex(v => v.id === day.defaultVariantId)
      target.variants = day.variants.map(v => cloneVariant(v, v.name))
      target.defaultVariantId = target.variants[defaultIndex].id
    })
    useAppStore.getState().notify(`Giornata copiata in ${weekdays[targetWeekday]}. Salva il piano per conservarla.`)
  }
  return <>
    <div className="page-heading"><div><p className="eyebrow">IL TUO SPAZIO DI LAVORO</p><h1>Piani alimentari<span className="heading-dot">.</span></h1><p>Organizza pasti, porzioni e alternative per ogni giorno.</p></div><button className="button secondary" onClick={() => replaceDraft(createDiet())}><FilePlus2 size={17} />Nuovo piano</button></div>
    <div className="plan-toolbar"><label className="plan-picker"><span>Piano aperto</span><select aria-label="Apri piano salvato" value={diets.some(d => d.id === draft.id) ? draft.id : ''} onChange={e => { const diet = diets.find(d => d.id === e.target.value); if (diet) replaceDraft(diet) }}><option value="" disabled>Nuovo piano · non salvato</option>{diets.map(diet => <option key={diet.id} value={diet.id}>{diet.name}</option>)}</select></label><span className={`save-status ${dirty ? 'unsaved' : ''}`}><i />{dirty ? 'Modifiche da salvare' : draft.revision ? 'Salvato nel browser' : 'Bozza da compilare'}</span><Link className="text-link preview-link" to="/anteprima"><Eye size={17} />Anteprima paziente</Link></div>
    <div className="editor-extra-actions"><DietActions diet={draft} /><button className="button secondary" disabled={!filledDays} title={!filledDays ? 'Aggiungi prima qualche alimento' : undefined} onClick={() => setModal('duplicate')}><CopyPlus size={17} />Duplica piano</button><DietGenerator /></div><section className="plan-details panel" aria-label="Informazioni del piano">
      <div className="plan-name-row"><input className="plan-name" aria-label="Nome del piano" maxLength={120} value={draft.name} onChange={e => editDraft(d => { d.name = e.target.value })} /><span className={`badge ${draft.status === 'assigned' ? 'green' : ''}`}>{draft.status === 'assigned' ? 'Assegnato' : 'Bozza'}</span></div>
      <div className="plan-fields"><label>Paziente<div className="patient-picker"><select aria-label="Paziente del piano" value={draft.patientId ?? ''} onChange={e => editDraft(d => { d.patientId = e.target.value || undefined; d.status = 'draft' })}><option value="">Seleziona un paziente</option>{patients.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select><button className="icon-button" title="Nuovo paziente" aria-label="Nuovo paziente" onClick={() => setModal('patient')}><UserPlus size={19} /></button></div></label><label>Data di inizio<input type="date" aria-label="Data di inizio" value={draft.startsOn} onChange={e => editDraft(d => { d.startsOn = e.target.value })} /></label><label>Data di fine <small>facoltativa</small><input type="date" aria-label="Data di fine" min={draft.startsOn} value={draft.endsOn ?? ''} onChange={e => editDraft(d => { d.endsOn = e.target.value || undefined })} /></label></div>
    </section>
    {!diets.length && <div className="example-strip"><span><Sparkles size={17} />Il primo piano? Puoi compilarlo da zero o esplorare un esempio.</span><button onClick={() => replaceDraft(sampleDiet(foods), true)}>Carica esempio <span aria-hidden>↗</span></button></div>}
    <div className="week-caption"><h2>La settimana</h2><span>{filledDays} di 7 giorni compilati</span></div>
    <div className="week-tabs" role="tablist" aria-label="Giorni della settimana">{draft.days.map(d => <DayTab key={d.id} day={d} selected={d.weekday === weekday} onSelect={selectDay} />)}</div>
    <div className="editor-layout"><div className="editor-main">
      <div className="day-heading"><div><h2>{weekdays[weekday]}</h2><span>{variant.meals.length} pasti · {day.variants.length} {day.variants.length === 1 ? 'variante' : 'varianti'}</span></div><label className="copy-day"><Copy size={15} /><select aria-label="Copia giornata in" value="" onChange={e => copyDay(Number(e.target.value))}><option value="" disabled>Copia giornata in…</option>{weekdays.map((name, i) => i !== weekday && <option value={i} key={name}>{name}</option>)}</select></label></div>
      <div className="variant-bar"><div className="variant-tabs" aria-label="Varianti del giorno">{day.variants.map(v => <button key={v.id} aria-pressed={variant.id === v.id} className={variant.id === v.id ? 'active' : ''} onClick={() => { setVariantId(v.id); setMealId('') }}>{v.id === day.defaultVariantId && <Check size={13} />}{v.name}</button>)}<button className="variant-add" onClick={duplicateVariant}><Plus size={15} />Variante</button>{day.variants.length > 1 && <button className="variant-add" onClick={() => setModal('variants')}><Columns2 size={15} />Confronta</button>}</div></div>
      <div className="variant-meta"><label><span className="sr-only">Nome variante</span><input aria-label="Nome variante" maxLength={60} value={variant.name} onChange={e => updateVariant(v => { v.name = e.target.value })} /></label>{variant.id !== day.defaultVariantId ? <button className="text-link" onClick={() => editDraft(d => { d.days.find(d => d.id === day.id)!.defaultVariantId = variant.id })}>Usa come principale</button> : <span><CheckCheck size={14} />Principale</span>}{day.variants.length > 1 && <button className="icon-button" aria-label="Elimina variante" onClick={() => { if (!window.confirm(`Eliminare la variante “${variant.name}” e i suoi pasti?`)) return; editDraft(d => { const current = d.days.find(d => d.id === day.id)!; current.variants = current.variants.filter(v => v.id !== variant.id); if (current.defaultVariantId === variant.id) current.defaultVariantId = current.variants[0].id }); setVariantId(''); setMealId('') }}><Trash2 size={15} /></button>}</div>
      <NutrientSummary nutrients={nutrients} targetKcal={activeTargetKcal} macroTargets={activePatient?.energyProfile?.macroTargets} explainTarget={explainActiveTarget} />
      <IntakeWarnings title="Da valutare nel piano" warnings={warnings} />
      <DayCard day={day} variantId={variant.id} activeMealId={activeMealId} onChangeMeal={changeMeal} onSelectMeal={selectMeal} onRemoveMeal={removeMeal} />
      <button className="add-meal" onClick={() => { setMealName(''); setModal('meal') }}><Plus size={17} />Aggiungi un pasto</button>
      <label className="plan-notes">Note per il paziente<textarea rows={3} maxLength={5000} value={draft.notes} placeholder="Indicazioni, sostituzioni e consigli da accompagnare al piano…" onChange={e => editDraft(d => { d.notes = e.target.value })} /></label>
    </div><aside className="editor-sidebar"><FoodCatalog onAdd={addFood} mealName={activeMeal?.name} /><div className="helper-note"><span className="helper-icon"><ArrowDown size={16} /></span><div><strong>Ogni porzione conta</strong><p>Aggiungi un alimento, poi modifica i grammi nel pasto. I totali si aggiornano subito.</p><p>Da tastiera: <kbd>Invio</kbd> nella ricerca aggiunge il primo alimento, <kbd>Ctrl+S</kbd> o <kbd>⌘S</kbd> salva il piano.</p></div></div></aside></div>
    {error && <p className="error" role="alert">{error}</p>}
    <footer className="save-bar"><div><span className="save-bar-title">{draft.name || 'Piano senza nome'}</span><span>{filledDays}/7 giorni · {draft.patientId ? patients.find(p => p.id === draft.patientId)?.name : 'Nessun paziente selezionato'}</span></div><div className="save-actions"><button className="button secondary" disabled={saving} aria-keyshortcuts="Control+S Meta+S" title="Ctrl+S oppure ⌘S" onClick={() => save()}><Save size={17} />{saving ? 'Salvataggio…' : 'Salva piano'}</button><button className="button" disabled={saving || !draft.patientId} title={!draft.patientId ? 'Seleziona prima un paziente' : undefined} onClick={() => save(true)}><Check size={18} />Assegna piano</button></div></footer>
    {modal === 'patient' && <Modal title="Nuovo paziente" onClose={() => setModal(null)}><LoadBoundary inline><Suspense fallback={<p role="status">Caricamento…</p>}><PatientForm onSaved={patient => { editDraft(d => { d.patientId = patient.id; d.status = 'draft' }); setModal(null) }} onCancel={() => setModal(null)} /></Suspense></LoadBoundary></Modal>}
    {modal === 'duplicate' && <DuplicateDialog onClose={() => setModal(null)} onCopy={copy => {
      openDraft(copy, true); setModal(null)
      useAppStore.getState().notify(`Ora stai lavorando sulla copia “${copy.name}”. Salva il piano per conservarla.`)
    }} />}
    {modal === 'variants' && <VariantsDialog day={day} openId={variant.id} targetKcal={activeTargetKcal} onClose={() => setModal(null)} onOpen={id => { setVariantId(id); setMealId(''); setModal(null) }} />}
    {modal === 'meal' && <Modal title="Aggiungi un pasto" onClose={() => setModal(null)}><form className="form-stack" onSubmit={e => { e.preventDefault(); if (!mealName.trim()) return; const meal = { id: id(), name: mealName.trim(), portions: [] }; updateVariant(v => { v.meals.push(meal) }); setMealId(meal.id); setModal(null) }}><label>Nome del pasto<input autoFocus required maxLength={60} value={mealName} onChange={e => setMealName(e.target.value)} placeholder="Es. Spuntino serale" /></label><button className="button">Aggiungi pasto</button></form></Modal>}
  </>
}
