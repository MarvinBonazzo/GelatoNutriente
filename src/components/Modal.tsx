import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  // A layout effect closes the dialog while it is still in the page: only then does the browser return the focus to the button that opened it.
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    // The browser would start from "Chiudi": forms start from their first field. Not on touch screens, where it would open the keyboard over the dialog.
    if (window.matchMedia('(hover: hover)').matches) dialog?.querySelector<HTMLElement>('form :is(input, select, textarea):not([type=hidden], [type=checkbox], [type=radio], :disabled)')?.focus({ preventScroll: true })
    return () => dialog?.close()
  }, [])
  return <dialog ref={ref} className="modal" onCancel={onClose} aria-labelledby={titleId} onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className="modal-inner"><header><h2 id={titleId}>{title}</h2><button type="button" className="icon-button" onClick={onClose} aria-label="Chiudi"><X size={20} /></button></header>{children}</div>
  </dialog>
}
