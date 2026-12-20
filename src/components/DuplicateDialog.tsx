import { useState } from 'react'
import { today } from '../domain/diet'
import { copyDates, duplicateDiet, foodsToReview } from '../domain/duplicate-diet'
import type { Diet } from '../domain/models'
import { useAppStore } from '../store/app-store'
import { Modal } from './Modal'

export function DuplicateDialog({ onCopy, onClose }: { onCopy: (copy: Diet) => void; onClose: () => void }) {
  const diet = useAppStore(s => s.draft); const dirty = useAppStore(s => s.dirty); const patients = useAppStore(s => s.patients)
  const [name, setName] = useState(() => `${diet.name.trim().slice(0, 112) || 'Piano'} · copia`)
  const [patientId, setPatientId] = useState(diet.patientId ?? '')
  const [dates, setDates] = useState(() => copyDates(diet, today()))
  const [keepNotes, setKeepNotes] = useState(true)
  const patient = patients.find(item => item.id === patientId)
  const toReview = foodsToReview(diet, patient?.intake?.excludedFoodIds)
  return <Modal title="Duplica piano" onClose={onClose}><form className="form-stack" onSubmit={event => {
    event.preventDefault(); if (!name.trim()) return
    onCopy(duplicateDiet(diet, { name, patientId: patientId || undefined, ...dates, keepNotes }))
  }}>
    <p>Crea una bozza con gli stessi pasti, porzioni e varianti. Il piano di partenza non cambia{diet.status === 'assigned' && (patientId === diet.patientId ? ' e resta assegnato finché non assegni la copia' : ' e resta assegnato al suo paziente')}.</p>
    {dirty && <p className="shopping-warning">Il piano aperto ha modifiche non salvate: saranno nella copia, mentre l’originale resterà all’ultima versione salvata. Per averle in entrambi, chiudi e salva prima il piano.</p>}
    <label>Nome della copia<input autoFocus required maxLength={120} value={name} onChange={event => setName(event.target.value)} /></label>
    <label>Paziente<select value={patientId} onChange={event => { setPatientId(event.target.value); setKeepNotes(event.target.value === (diet.patientId ?? '')) }}><option value="">Nessun paziente</option>{patients.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    <div className="form-grid"><label>Data di inizio<input required type="date" value={dates.startsOn} onChange={event => setDates({ ...dates, startsOn: event.target.value })} /></label><label>Data di fine (facoltativa)<input type="date" min={dates.startsOn} value={dates.endsOn ?? ''} onChange={event => setDates({ ...dates, endsOn: event.target.value || undefined })} /></label></div>
    {!!diet.notes.trim() && <label className="inline-check"><input type="checkbox" checked={keepNotes} onChange={event => setKeepNotes(event.target.checked)} />Copia anche le note per il paziente</label>}
    {!!toReview.length && <p className="shopping-warning" role="status">{patient?.name} esclude {toReview.length === 1 ? 'un alimento presente' : `${toReview.length} alimenti presenti`} nel piano: {toReview.join(', ')}. {toReview.length === 1 ? 'Viene copiato' : 'Vengono copiati'} comunque: {toReview.length === 1 ? 'sostituiscilo' : 'sostituiscili'} prima di assegnare il piano.</p>}
    {patientId !== (diet.patientId ?? '') && <p className="field-hint">Cambi paziente: kcal, porzioni e scelte erano pensate per un’altra persona. Rivedi tutta la bozza.</p>}
    <button className="button">Crea la copia</button>
  </form></Modal>
}
