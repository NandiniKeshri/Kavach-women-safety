import { useEffect, useRef, type ReactNode } from 'react'
import { CircleHelp, Clock3, Compass, House, Shield, ShieldCheck, Users, Wrench, X } from 'lucide-react'
import type { Page } from '../types'

const nav: { id: Page; label: string; icon: typeof House }[] = [
  { id: 'home', label: 'Home', icon: House }, { id: 'contacts', label: 'Trusted contacts', icon: Users },
  { id: 'history', label: 'Alert history', icon: Clock3 }, { id: 'toolkit', label: 'Emergency toolkit', icon: Wrench },
  { id: 'assistant', label: 'Safety assistant', icon: Compass }, { id: 'about', label: 'About KAVACH', icon: CircleHelp },
]
export function Shell({ page, setPage, children }: { page: Page; setPage: (page: Page) => void; children: ReactNode }) {
  const pageTitle = nav.find((item) => item.id === page)?.label ?? 'Home'
  return <div className="app-shell">
    <aside className="sidebar">
      <button className="brand" onClick={() => setPage('home')} aria-label="KAVACH home"><span className="brand-mark"><Shield size={21} /></span><span>KAVACH<small>YOUR SAFETY, YOUR POWER</small></span></button>
      <div className="side-label">YOUR SPACE</div>
      <nav aria-label="Main navigation">{nav.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-item ${page === id ? 'active' : ''}`} onClick={() => setPage(id)}><Icon size={18} /><span>{label}</span>{page === id && <span className="nav-current" />}</button>)}</nav>
      <div className="sidebar-bottom"><div className="privacy-card"><ShieldCheck size={18} /><div><strong>A local-first prototype</strong><p>Your information stays in this browser.</p></div></div><span className="version">KAVACH · VERSION 1.0</span></div>
    </aside>
    <main className="main-area"><header className="topbar"><div className="topbar-brand"><Shield size={20} /> KAVACH</div><div className="topbar-page-title">{pageTitle}</div><div className="topbar-right"><span className="secure-dot" /> Prototype · local browser storage</div></header><div className="page-content">{children}</div><footer className="mobile-nav" aria-label="Mobile navigation">{nav.map(({ id, label, icon: Icon }) => <button key={id} className={page === id ? 'selected' : ''} onClick={() => setPage(id)} aria-current={page === id ? 'page' : undefined} aria-label={label}><Icon size={19} /><span>{label === 'Trusted contacts' ? 'Contacts' : label === 'Alert history' ? 'History' : label === 'Emergency toolkit' ? 'Toolkit' : label === 'Safety assistant' ? 'Assistant' : label === 'About KAVACH' ? 'About' : label}</span></button>)}</footer></main>
  </div>
}

export function Modal({ title, children, onClose, actions }: { title: string; children: ReactNode; onClose: () => void; actions: ReactNode }) {
  const dialogRef = useRef<HTMLElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialogRef.current?.querySelector<HTMLElement>('button:not(:disabled)')?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { onCloseRef.current(); return }
      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),[tabindex]:not([tabindex="-1"])')]
        if (!focusable.length) return
        const first = focusable[0], last = focusable[focusable.length - 1]
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => { window.removeEventListener('keydown', onKeyDown); previous?.focus() }
  }, [])
  return <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabIndex={-1}><div className="modal-head"><h2 id="modal-title">{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={20} /></button></div><div className="modal-body">{children}</div><div className="modal-actions">{actions}</div></section></div>
}
