import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, Check, Clock3, ExternalLink, Info, MapPin, Phone, Plus, Shield, ShieldAlert, ShieldCheck, Trash2, Users, X } from 'lucide-react'
import { Shell, Modal } from './components/Shell'
import { Dashboard } from './components/Dashboard'
import { EmergencyToolkit } from './components/EmergencyToolkit'
import { SmartAssistant } from './components/SmartAssistant'
import { formatDate, getCheckIn, getChecklist, getContacts, getEmergencyNumbers, getEvents, getPersonalInfo, isValidLocation, mapsUrl, saveCheckIn, saveChecklist, saveContacts, saveEmergencyNumbers, saveEvents, savePersonalInfo } from './utils/storage'
import type { ChecklistItem, Contact, EmergencyEvent, EmergencyNumber, Location, Page, PersonalEmergencyInfo, SafetyCheckIn } from './types'

function uid() { return globalThis.crypto?.randomUUID?.() ?? `kavach-${Date.now()}-${Math.random().toString(36).slice(2, 9)}` }
function Heading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: React.ReactNode }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>
}
function Empty({ icon: Icon, title, description }: { icon: typeof Users; title: string; description: string }) { return <div className="empty-state"><span className="empty-icon"><Icon size={23} /></span><strong>{title}</strong><p>{description}</p></div> }
function LocationLabel({ location }: { location: Location | null }) {
  if (!location || !Number.isFinite(location.latitude) || !Number.isFinite(location.longitude) || Math.abs(location.latitude) > 90 || Math.abs(location.longitude) > 180) return <span className="muted-location"><MapPin size={14} /> Location unavailable</span>
  return <a className="map-link" href={mapsUrl(location)} target="_blank" rel="noreferrer"><MapPin size={14} /> {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)} <ExternalLink size={12} /></a>
}
export default function App() {
  const [page, setPage] = useState<Page>('home')
  const [contacts, setContacts] = useState<Contact[]>(getContacts)
  const [events, setEvents] = useState<EmergencyEvent[]>(getEvents)
  const [checkIn, setCheckIn] = useState<SafetyCheckIn | null>(getCheckIn)
  const [emergencyNumbers, setEmergencyNumbers] = useState<EmergencyNumber[]>(getEmergencyNumbers)
  const [personalInfo, setPersonalInfo] = useState<PersonalEmergencyInfo>(getPersonalInfo)
  const [checklist, setChecklist] = useState<ChecklistItem[]>(getChecklist)
  const [clockNow, setClockNow] = useState(Date.now())
  const [location, setLocation] = useState<Location | null>(null)
  const [locationStatus, setLocationStatus] = useState<'not-requested' | 'available' | 'denied' | 'unavailable'>('not-requested')
  const [locationMessage, setLocationMessage] = useState('Location has not been requested yet.')
  const [locating, setLocating] = useState(false)
  const [sosOpen, setSosOpen] = useState(false)
  const [clearOpen, setClearOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Contact | null>(null)
  const [sosSubmitting, setSosSubmitting] = useState(false)
  const sosGuard = useRef(false)
  const [countdownEnabled, setCountdownEnabled] = useState(false)
  const [countdownDeadline, setCountdownDeadline] = useState<number | null>(null)
  const [countdownSeconds, setCountdownSeconds] = useState(5)
  const countdownTimer = useRef<number | null>(null)
  const saveAlertRef = useRef<() => void>(() => undefined)
  const noticeTimer = useRef<number | null>(null)
  const [callTarget, setCallTarget] = useState<EmergencyNumber | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [storageError, setStorageError] = useState('')

  function showNotice(message: string, duration = 5000) {
    if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current)
    setNotice(message); noticeTimer.current = window.setTimeout(() => { setNotice(''); noticeTimer.current = null }, duration)
  }

  function persistEvents(next: EmergencyEvent[]) { try { saveEvents(next); setEvents(next); setStorageError(''); return true } catch { setStorageError('Your browser could not save this change. Check available storage and try again.'); return false } }
  function persistContacts(next: Contact[]) { try { saveContacts(next); setContacts(next); setStorageError(''); return true } catch { setStorageError('Your browser could not save this change. Check available storage and try again.'); return false } }
  function persistCheckIn(next: SafetyCheckIn | null) { try { saveCheckIn(next); setCheckIn(next); setStorageError(''); return true } catch { setStorageError('Your browser could not save this change. Check available storage and try again.'); return false } }
  function persistNumbers(next: EmergencyNumber[]) { try { saveEmergencyNumbers(next); setEmergencyNumbers(next); setStorageError(''); return true } catch { setStorageError('Your browser could not save this change. Check available storage and try again.'); return false } }
  function persistPersonalInfo(next: PersonalEmergencyInfo) { try { savePersonalInfo(next); setPersonalInfo(next); setStorageError(''); return true } catch { setStorageError('Your browser could not save this change. Check available storage and try again.'); return false } }
  function persistChecklist(next: ChecklistItem[]) { try { saveChecklist(next); setChecklist(next); setStorageError(''); return true } catch { setStorageError('Your browser could not save this change. Check available storage and try again.'); return false } }
  function requestLocation() {
    if (!navigator.geolocation) { setLocationStatus('unavailable'); setLocationMessage('Geolocation is not available in this browser.'); return }
    setLocating(true); setLocationMessage('Requesting your current location…')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { const next = { latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy, acquiredAt: new Date().toISOString() }; if (!isValidLocation(next)) { setLocation(null); setLocationStatus('unavailable'); setLocationMessage('The browser returned an invalid position. Please try again.'); setLocating(false); return } setLocation(next); setLocationStatus('available'); setLocationMessage(`Location received${Number.isFinite(coords.accuracy) ? ` with ±${Math.round(coords.accuracy)} m accuracy` : ''}.`); setLocating(false) },
      (error) => { const denied = error.code === error.PERMISSION_DENIED; const message = denied ? 'Location permission was denied. Allow access in browser settings and try again.' : error.code === error.POSITION_UNAVAILABLE ? 'Your device could not determine a location. Try again somewhere with a clearer GPS signal.' : 'The location request timed out. Please try again.'; setLocation(null); setLocationStatus(denied ? 'denied' : 'unavailable'); setLocationMessage(message); setLocating(false) },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    )
  }
  function saveTestAlert() {
    if (sosGuard.current) return
    sosGuard.current = true; setSosSubmitting(true)
    const event: EmergencyEvent = { id: uid(), createdAt: new Date().toISOString(), location: isValidLocation(location) ? location : null, status: 'TEST ALERT — SIMULATED' }
    const saved = persistEvents([event, ...events])
    setSosSubmitting(false); sosGuard.current = false
    if (!saved) return
    setSosOpen(false); setCountdownDeadline(null); showNotice('Test alert recorded on this device. No one was notified.', 6000)
  }
  saveAlertRef.current = saveTestAlert
  function confirmSos() {
    if (sosGuard.current) return
    if (countdownEnabled) { sosGuard.current = true; setSosOpen(false); setCountdownSeconds(5); setCountdownDeadline(Date.now() + 5000); return }
    saveTestAlert()
  }
  function cancelCountdown() {
    if (countdownTimer.current !== null) window.clearInterval(countdownTimer.current)
    countdownTimer.current = null; sosGuard.current = false; setCountdownDeadline(null); setCountdownSeconds(5); showNotice('SOS countdown cancelled. No alert was recorded.', 4000)
  }
  function addContact(e: FormEvent) {
    e.preventDefault(); setFormError('')
    const cleanName = name.trim(), cleanPhone = phone.trim()
    if (!cleanName || !cleanPhone) { setFormError('Please enter both a name and phone number.'); return }
    if (!/^\+?[\d\s().-]{7,20}$/.test(cleanPhone) || cleanPhone.replace(/\D/g, '').length < 7 || cleanPhone.replace(/\D/g, '').length > 15) { setFormError('Enter a valid phone number (7–15 digits, optional + and separators).'); return }
    if (!persistContacts([{ id: uid(), name: cleanName, phone: cleanPhone, createdAt: new Date().toISOString() }, ...contacts])) return
    setName(''); setPhone(''); showNotice('Trusted contact saved.', 4000)
  }
  function deleteContact(id: string) { if (persistContacts(contacts.filter((contact) => contact.id !== id))) setDeleteTarget(null) }
  function clearHistory() { if (persistEvents([])) setClearOpen(false) }

  useEffect(() => {
    if (countdownDeadline === null) return
    const update = () => {
      const remaining = Math.ceil((countdownDeadline - Date.now()) / 1000)
      if (remaining <= 0) { if (countdownTimer.current !== null) window.clearInterval(countdownTimer.current); countdownTimer.current = null; setCountdownSeconds(0); setCountdownDeadline(null); sosGuard.current = false; saveAlertRef.current(); return }
      setCountdownSeconds(remaining)
    }
    update()
    countdownTimer.current = window.setInterval(update, 150)
    return () => { if (countdownTimer.current !== null) window.clearInterval(countdownTimer.current); countdownTimer.current = null }
  }, [countdownDeadline])

  useEffect(() => {
    if (!checkIn || checkIn.status !== 'active') return
    const interval = window.setInterval(() => {
      const currentTime = Date.now(); setClockNow(currentTime)
      if (checkIn.deadline <= currentTime) {
        const overdue: SafetyCheckIn = { ...checkIn, status: 'overdue', updatedAt: new Date().toISOString() }
        setCheckIn(overdue)
        try { saveCheckIn(overdue) } catch { setStorageError('The timer is overdue, but the updated status could not be saved to this browser.') }
      }
    }, 1000)
    return () => window.clearInterval(interval)
  }, [checkIn])

  useEffect(() => { if (checkIn?.status === 'active') setClockNow(Date.now()) }, [checkIn])
  useEffect(() => () => { if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current) }, [])

  return <Shell page={page} setPage={setPage}>
    {storageError && <div className="toast error-toast" role="alert"><Info size={17} />{storageError}</div>}
    {notice && <div className="toast" role="status"><Check size={17} />{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification"><X size={15} /></button></div>}
    {page === 'home' && <Dashboard contacts={contacts} events={events} location={location} locationStatus={locationStatus} locationMessage={locationMessage} locating={locating} checkIn={checkIn} now={clockNow} onSos={() => setSosOpen(true)} onLocation={requestLocation} onNavigate={setPage} />}
    {page === 'contacts' && <>
      <Heading eyebrow="YOUR SUPPORT CIRCLE" title="Trusted contacts" description="Keep the people you trust close at hand." />
      <div className="content-grid"><section className="panel contact-form-panel"><div className="panel-title"><span className="panel-icon purple"><Plus size={19} /></span><div><h2>Add a contact</h2><p>Contact details are saved only on this device.</p></div></div><form onSubmit={addContact} noValidate><label htmlFor="contact-name">Full name</label><input id="contact-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Alex Morgan" autoComplete="name" required aria-invalid={!!formError} aria-describedby={formError ? 'contact-form-error' : undefined} /><label htmlFor="contact-phone">Phone number</label><input id="contact-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="e.g. +1 555 123 4567" type="tel" autoComplete="tel" required aria-invalid={!!formError} aria-describedby={formError ? 'contact-form-error' : 'phone-hint'} /><p id="phone-hint" className="field-hint">Include country code if useful. 7–15 digits.</p>{formError && <p id="contact-form-error" className="form-error" role="alert">{formError}</p>}<button type="submit" className="button button-primary full-button"><Plus size={17} /> Save trusted contact</button></form></section><section className="panel contacts-list-panel"><div className="list-heading"><div><h2>Your people</h2><p>{contacts.length} {contacts.length === 1 ? 'trusted contact' : 'trusted contacts'}</p></div><span className="count-badge">{contacts.length}</span></div>{contacts.length === 0 ? <Empty icon={Users} title="Your circle starts here" description="Add a trusted person and their details will appear here." /> : <div className="contact-list">{contacts.map((contact) => <article className="contact-row" key={contact.id}><span className="avatar">{contact.name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('')}</span><div className="contact-info"><strong>{contact.name}</strong><a href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}>{contact.phone}</a></div><button className="icon-button delete-button" onClick={() => setDeleteTarget(contact)} aria-label={`Delete ${contact.name}`}><Trash2 size={17} /></button></article>)}</div>}</section></div>
      <div className="info-banner"><Info size={17} /><p><strong>Just so you know:</strong> Saving a contact here doesn’t send them an alert. This app stores contact details locally in your browser.</p></div>
    </>}
    {page === 'history' && <>
      <Heading eyebrow="YOUR RECORDED ACTIVITY" title="Alert history" description="A private record of simulated test alerts on this device." action={events.length > 0 ? <button className="button button-outline clear-button" onClick={() => setClearOpen(true)}><Trash2 size={16} /> Clear history</button> : undefined} />
      {events.length === 0 ? <section className="panel history-empty-panel"><Empty icon={Clock3} title="No alerts recorded" description="When you confirm a test SOS alert, you’ll find the record here." /><button className="button button-primary" onClick={() => setPage('home')}>Back to home <ArrowRight size={16} /></button></section> : <div className="history-list">{events.map((event, index) => <article className="history-card" key={event.id}><div className="history-marker"><span><ShieldAlert size={18} /></span>{index < events.length - 1 && <i />}</div><div className="history-content"><div className="history-top"><span className="status-tag"><span />{event.status}</span><time>{formatDate(event.createdAt)}</time></div><h2>Simulated SOS alert</h2><p>This test event was recorded in this browser. No one was notified.</p><div className="history-location"><LocationLabel location={event.location} /></div></div></article>)}</div>}
      <div className="notice-banner"><ShieldCheck size={18} /><p><strong>Private by design.</strong> Your alert history is saved in this browser’s local storage. Clearing browser data will remove it.</p></div>
    </>}
    {page === 'toolkit' && <>
      <Heading eyebrow="YOUR PERSONAL PREPAREDNESS" title="Emergency toolkit" description="Set a self check-in reminder, review your preparations, and keep personal notes on this device." />
      <EmergencyToolkit checkIn={checkIn} now={clockNow} onSaveCheckIn={persistCheckIn} numbers={emergencyNumbers} onSaveNumbers={persistNumbers} personalInfo={personalInfo} onSavePersonalInfo={persistPersonalInfo} checklist={checklist} onSaveChecklist={persistChecklist} onCall={setCallTarget} />
    </>}
    {page === 'assistant' && <>
      <Heading eyebrow="RULE-BASED REFLECTION TOOL" title="Safety assistant" description="A short check-in that offers practical options based only on your answers." />
      <SmartAssistant onNavigate={setPage} />
    </>}
    {page === 'about' && <>
      <Heading eyebrow="ABOUT THIS PROTOTYPE" title="Safety, thoughtfully." description="KAVACH brings self check-ins, preparedness tools, and clear, user-controlled safety guidance into one private browser app." />
      <section className="about-hero"><span className="about-shield"><Shield size={30} /></span><div><span className="eyebrow">A TOOL FOR PREPAREDNESS</span><h2>Your safety tools, in one place.</h2><p>Manage the people you trust, request your current location, and keep a private record of test alerts — all from your browser.</p></div></section>
      <div className="about-grid"><article className="about-card"><span className="overview-icon red"><ShieldAlert size={19} /></span><h3>Test alerts only</h3><p>SOS creates a clearly labelled simulated event. Its optional countdown can be cancelled. It does not contact anyone or dispatch assistance.</p></article><article className="about-card"><span className="overview-icon purple"><MapPin size={19} /></span><h3>Real location, by request</h3><p>Your browser provides GPS coordinates only after you request location and grant permission. Coordinates are never guessed or sent to a service by KAVACH.</p></article><article className="about-card"><span className="overview-icon green"><ShieldCheck size={19} /></span><h3>Local storage &amp; privacy</h3><p>Contacts and events keep the existing kavach.contacts.v1 and kavach.events.v1 keys. New toolkit data also stays in localStorage, which is not encrypted or uploaded.</p></article><article className="about-card"><span className="overview-icon violet"><Info size={19} /></span><h3>Built with</h3><p>React, TypeScript, Vite, plain CSS, localStorage, and the browser Geolocation API. The assistant is transparent rule-based TypeScript, not machine learning. No backend or Firebase is configured.</p></article><article className="about-card"><span className="overview-icon green"><Clock3 size={19} /></span><h3>Check-in limits</h3><p>The deadline survives refresh, but the reminder runs only while this app is open. It cannot send background notifications or notify another person.</p></article></div>
      <div className="important-note"><Info size={20} /><div><strong>Please remember</strong><p>KAVACH is a prototype and is not an emergency service. In a real emergency, contact your local emergency services directly.</p></div></div>
    </>}
    {sosOpen && <Modal title="Start a test alert?" onClose={() => !sosSubmitting && setSosOpen(false)} actions={<><button className="button button-outline" onClick={() => setSosOpen(false)} disabled={sosSubmitting}>Cancel</button><button className="button button-danger" onClick={confirmSos} disabled={sosSubmitting}><ShieldAlert size={16} /> {sosSubmitting ? 'Recording…' : 'Continue'}</button></>}><div className="confirm-icon"><ShieldAlert size={25} /></div><p className="confirm-lead">This will save a simulated SOS event to your alert history.</p><p className="confirm-copy">It will not send a message, call your contacts, or notify emergency services.{location ? ' Your currently available location will be included with the record.' : ' No location is currently available; you can request it from the dashboard.'}</p><label className="countdown-option"><input type="checkbox" checked={countdownEnabled} onChange={(event) => setCountdownEnabled(event.target.checked)} /><span>Wait 5 seconds before recording so I can cancel</span></label><div className="simulation-label"><span /> TEST / SIMULATION ONLY</div></Modal>}
    {countdownDeadline !== null && <Modal title="SOS test alert countdown" onClose={cancelCountdown} actions={<button className="button button-outline" onClick={cancelCountdown}>Cancel countdown</button>}><div className="countdown-display" role="timer" aria-live="assertive">{countdownSeconds}</div><p className="confirm-lead">Test alert will be recorded when the countdown completes.</p><p className="confirm-copy">Cancel now to stop without adding an event. No one will be contacted.</p><div className="countdown-track"><span style={{ width: `${Math.max(0, (countdownSeconds / 5) * 100)}%` }} /></div></Modal>}
    {callTarget && <Modal title="Open your phone app?" onClose={() => setCallTarget(null)} actions={<><button className="button button-outline" onClick={() => setCallTarget(null)}>Cancel</button><button className="button button-danger" onClick={() => { const target = callTarget; setCallTarget(null); window.location.href = `tel:${target.phone.replace(/[^\d+]/g, '')}` }}><Phone size={16} /> Open dialer</button></>}><div className="confirm-icon"><Phone size={23} /></div><p className="confirm-lead">KAVACH is about to open the phone app for {callTarget.label} ({callTarget.country}).</p><p className="confirm-copy">Number: {callTarget.phone}. Verify this country-specific number yourself. KAVACH will not place the call automatically; your phone app may ask you to confirm it.</p></Modal>}
    {deleteTarget && <Modal title="Remove trusted contact?" onClose={() => setDeleteTarget(null)} actions={<><button className="button button-outline" onClick={() => setDeleteTarget(null)}>Keep contact</button><button className="button button-danger" onClick={() => deleteContact(deleteTarget.id)}><Trash2 size={16} /> Remove contact</button></>}><p className="confirm-lead">Remove {deleteTarget.name} from your trusted contacts?</p><p className="confirm-copy">This only removes the saved contact details from this browser.</p></Modal>}
    {clearOpen && <Modal title="Clear alert history?" onClose={() => setClearOpen(false)} actions={<><button className="button button-outline" onClick={() => setClearOpen(false)}>Keep history</button><button className="button button-danger" onClick={clearHistory}><Trash2 size={16} /> Clear all</button></>}><p className="confirm-lead">This will permanently remove {events.length} {events.length === 1 ? 'alert record' : 'alert records'} from this browser.</p><p className="confirm-copy">Your trusted contacts will not be affected.</p></Modal>}
  </Shell>
}
