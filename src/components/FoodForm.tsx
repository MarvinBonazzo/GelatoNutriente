import { useState, type FormEvent } from 'react'
import { id, now, nutrientDetailKeys, today } from '../domain/diet'
import { allergenLabels, allergenSource, foodKinds, servingSource } from '../domain/food-kinds'
import type { AllergenId, Food, FoodCategory, FoodKind, FoodServing, Nutrients } from '../domain/models'
import { useAppStore } from '../store/app-store'

export const categories: FoodCategory[] = ['Cereali', 'Proteine', 'Latticini', 'Legumi', 'Verdura', 'Frutta', 'Grassi e frutta secca', 'Altro']
const macroFields = [['kcal', 'Energia (kcal)'], ['protein', 'Proteine (g)'], ['carbs', 'Carboidrati (g)'], ['fat', 'Grassi (g)']] as const
const detailFields = { fiber: 'Fibre (g)', sugars: 'Zuccheri totali (g)', saturatedFat: 'Grassi saturi (g)', sodiumMg: 'Sodio (mg)' }
const servingFields = [['typical', 'Abituale (g)'], ['min', 'Minima (g)'], ['max', 'Massima (g)'], ['step', 'A passi di (g)']] as const
const allergenIds = Object.keys(allergenLabels) as AllergenId[]

export function FoodForm({ food, onSaved, onCancel }: { food?: Food; onSaved: () => void; onCancel: () => void }) {
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [kind, setKind] = useState<FoodKind | ''>(food?.kind ?? '')
  const saveFood = useAppStore(s => s.saveFood)
  const standard = kind ? foodKinds[kind].serving : undefined
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setSaving(true)
    const data = new FormData(event.currentTarget)
    const text = (key: string) => String(data.get(key) ?? '').trim()
    try {
      const portion = servingFields.map(([key]) => [key, text(`serving-${key}`)] as const)
      const filled = portion.filter(([, value]) => value).length
      if (filled && filled < portion.length) throw new Error('Compila tutti e quattro i valori della porzione, oppure lasciali vuoti per usare quella standard.')
      const allergens = allergenIds.filter(allergen => data.has(`allergen-${allergen}`))
      if (allergens.length && data.has('allergens-none')) throw new Error('Hai indicato “nessuno” insieme ad altri allergeni: correggi la scelta.')
      const verified = data.has('verified')
      await saveFood({
        ...food, id: food?.id ?? id(), createdAt: food?.createdAt ?? now(), updatedAt: now(), isCustom: food?.isCustom ?? true,
        name: text('name'), category: text('category') as FoodCategory, preparation: text('preparation'), source: text('source') || (verified ? '' : 'Inserimento manuale'),
        per100g: Object.fromEntries([...macroFields.map(([key]) => [key, Number(text(key))]), ...nutrientDetailKeys.filter(key => text(key)).map(key => [key, Number(text(key))])]) as unknown as Nutrients,
        kind: kind || undefined, fallback: data.has('fallback') || undefined,
        serving: filled ? Object.fromEntries(portion.map(([key, value]) => [key, Number(value)])) as unknown as FoodServing : undefined,
        allergens: allergens.length || data.has('allergens-none') ? allergens : undefined,
        allergensToCheck: data.has('allergens-to-check') || undefined,
        sourceDate: text('sourceDate') || undefined, status: verified ? 'verified' : 'indicative',
      })
      onSaved()
    }
    catch (error) { setError(error instanceof Error ? error.message : 'Salvataggio non riuscito.') }
    finally { setSaving(false) }
  }
  return <form className="form-stack" onSubmit={submit}>
    <label>Nome alimento<input autoFocus name="name" required maxLength={120} defaultValue={food?.name} placeholder="Es. Yogurt bianco" /></label>
    <div className="form-grid"><label>Categoria<select name="category" defaultValue={food?.category}>{categories.map(c => <option key={c}>{c}</option>)}</select></label><label>Stato / preparazione<input name="preparation" required maxLength={150} defaultValue={food?.preparation} placeholder="Es. crudo, senza buccia" /></label></div>
    <fieldset><legend>Valori per 100 g</legend><div className="form-grid">{macroFields.map(([key, label]) => <label key={key}>{label}<input name={key} type="number" required min="0" max={key === 'kcal' ? 1000 : 100} step="any" defaultValue={food?.per100g[key]} placeholder="0" /></label>)}</div></fieldset>
    <fieldset><legend>Altri valori per 100 g, se li conosci</legend><div className="form-grid">{nutrientDetailKeys.map(key => <label key={key}>{detailFields[key]}<input name={key} type="number" min="0" max={key === 'sodiumMg' ? 40000 : 100} step="any" defaultValue={food?.per100g[key]} placeholder="Non noto" /></label>)}</div><p className="field-hint">Lascia vuoto ciò che non conosci: un campo vuoto viene mostrato come “non noto”, mai come zero.</p></fieldset>
    <fieldset><legend>Uso nel generatore</legend><label>Che cos’è questo alimento?<select required value={kind} onChange={event => setKind(event.target.value as FoodKind)}><option value="" disabled>Scegli…</option>{Object.entries(foodKinds).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}</select></label>
      {standard && <><p className="field-hint">Porzione standard: {standard.typical} g, da {standard.min} a {standard.max} g. Compila i campi solo se vuoi cambiarla. <a href={servingSource.url} target="_blank" rel="noreferrer">Fonte della porzione</a>; minimo e massimo sono limiti operativi dell’app.</p>
        <div className="form-grid" key={kind}>{servingFields.map(([key, label]) => <label key={key}>{label}<input name={`serving-${key}`} type="number" min="1" max="10000" step="1" defaultValue={kind === food?.kind ? food?.serving?.[key] : undefined} placeholder={String(standard[key])} /></label>)}</div>
        <label className="inline-check"><input type="checkbox" name="fallback" defaultChecked={food?.fallback} />Seconda scelta: proponilo solo se è tra i preferiti o se mancano gli altri</label></>}</fieldset>
    <details className="form-section" open={!!food?.allergens?.length}><summary>Allergeni</summary><div className="form-stack">
      <p className="field-hint">Sono i 14 gruppi del <a href={allergenSource.url} target="_blank" rel="noreferrer">{allergenSource.label}</a>. Se non selezioni nulla l’alimento risulta “allergeni non indicati”.</p>
      <div className="allergen-grid">{allergenIds.map(allergen => <label className="inline-check" key={allergen}><input type="checkbox" name={`allergen-${allergen}`} defaultChecked={food?.allergens?.includes(allergen)} />{allergenLabels[allergen]}</label>)}</div>
      <label className="inline-check"><input type="checkbox" name="allergens-none" defaultChecked={food?.allergens?.length === 0} />Nessuno dei 14: ho controllato la composizione</label>
      <label className="inline-check"><input type="checkbox" name="allergens-to-check" defaultChecked={food?.allergensToCheck} />La ricetta cambia da un prodotto all’altro: ricordami di leggere l’etichetta</label>
    </div></details>
    <div className="form-grid"><label>Fonte<input name="source" maxLength={300} defaultValue={food?.source} placeholder="Es. etichetta del prodotto, marca" /></label><label>Data del dato<input name="sourceDate" type="date" max={today()} defaultValue={food?.sourceDate} /></label></div>
    <label className="inline-check"><input type="checkbox" name="verified" defaultChecked={food?.status === 'verified'} />Ho confrontato i valori con la fonte indicata: segnali come verificati</label>
    {food && <p className="field-hint">I piani già creati conservano i valori di quando l’alimento è stato inserito.</p>}
    {error && <p className="error" role="alert">{error}</p>}
    <footer className="form-actions"><button type="button" className="button secondary" onClick={onCancel}>Annulla</button><button className="button" disabled={saving}>{saving ? 'Salvataggio…' : food ? 'Salva modifiche' : 'Aggiungi alimento'}</button></footer>
  </form>
}
