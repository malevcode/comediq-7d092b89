import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

/** A panel that slides up from the bottom. Native <dialog>, so Escape and focus just work. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="fz-sheet">
        <div className="fz-sheet-head">
          <h2>{title}</h2>
          <button type="button" className="fz-icon" aria-label="Close" onClick={onClose}><X size={20} /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
