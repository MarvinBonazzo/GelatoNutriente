import { lazy, Suspense, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { LoadBoundary } from './LoadBoundary'

const GeneratorDialog = lazy(() => import('./GeneratorDialog').then(module => ({ default: module.GeneratorDialog })))

export function DietGenerator() {
  const [open, setOpen] = useState(false)
  return <>
    <button className="button secondary" onClick={() => setOpen(true)}><Sparkles size={17} />Compila settimana</button>
    {open && <LoadBoundary inline><Suspense fallback={<span className="sr-only" role="status">Apertura del generatore…</span>}><GeneratorDialog onClose={() => setOpen(false)} /></Suspense></LoadBoundary>}
  </>
}
