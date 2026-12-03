import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, Check, Clock3, ExternalLink, Info, MapPin, Phone, Plus, Shield, ShieldAlert, ShieldCheck, Trash2, Users, X } from 'lucide-react'
import { Shell, Modal } from './components/Shell'
import { Dashboard } from './components/Dashboard'
import { EmergencyToolkit } from './components/EmergencyToolkit'
import { SmartAssistant } from './components/SmartAssistant'
import { formatDate, getCheckIn, getChecklist, getContacts, getEmergencyNumbers, getEvents, getPersonalInfo, isValidLocation, mapsUrl, saveCheckIn, saveChecklist, saveContacts, saveEmergencyNumbers, saveEvents, savePersonalInfo } from './utils/storage'
import type { ChecklistItem, Contact, EmergencyEvent, EmergencyNumber, Location, Page, PersonalEmergencyInfo, SafetyCheckIn } from './types'

function uid() { return globalThis.crypto?.randomUUID?.() ?? `kavach-${Date.now()}-${Math.random().toString(36).slice(2, 9)}` }
const SOS_API_URL = (import.meta.env.VITE_SOS_API_URL as string | undefined)?.replace(/\/$/, '') ?? ''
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
  const [sosApiKey, setSosApiKey] = useState(() => { try { return sessionStorage.getItem('kavach.sos-api-key') ?? '' } catch { return '' } })
  const sosGuard = useRef(false)
  const [countdownEnabled, setCountdownEnabled] = useState(false)
  const [countdownDeadline, setCountdownDeadline] = useState<number | null>(null)
  const [countdownSeconds, setCountdownSeconds] = useState(5)
  const countdownTimer = useRef<number | null>(null)
  const saveAlertRef = useRef<() => Promise<void>>(async () => undefined)
  const noticeTimer = useRef<number | null>(null)
  const [callTarget, setCallTarget] = useState<EmergencyNumber | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [contactSmsConsent, setContactSmsConsent] = useState(false)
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
  async function saveSosAlert() {
    if (sosGuard.current) return
    sosGuard.current = true; setSosSubmitting(true)
    try {
      if (!SOS_API_URL) throw new Error('The SMS backend URL is not configured for this deployment.')
      if (!sosApiKey.trim()) throw new Error('Enter the SOS access key from the Render API service settings.')
      const optedInContacts = contacts.filter((contact) => contact.smsOptIn === true)
      if (!optedInContacts.length) throw new Error('Enable SMS only for trusted contacts who agreed to receive SOS messages.')
      const response = await fetch(`${SOS_API_URL}/api/sos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sosApiKey.trim()}` },
        body: JSON.stringify({ contacts: optedInContacts.map(({ name: contactName, phone: contactPhone }) => ({ name: contactName, phone: contactPhone.replace(/[\s().-]/g, '') })), location: isValidLocation(location) ? location : null }),
      })
      const result = await response.json().catch(() => ({})) as { accepted?: number; total?: number; error?: string }
      if (!response.ok) throw new Error(result.error || 'The SMS service could not accept this alert.')
      const event: EmergencyEvent = { id: uid(), createdAt: new Date().toISOString(), location: isValidLocation(location) ? location : null, status: 'SOS SMS ACCEPTED', acceptedRecipients: result.accepted, totalRecipients: result.total }
      persistEvents([event, ...events])
      setSosOpen(false); setCountdownDeadline(null)
      showNotice(`SMS provider accepted the alert for ${result.accepted ?? 0} of ${result.total ?? result.accepted ?? 0} contact(s). Delivery is not confirmed.`, 9000)
    } catch (error) {
      showNotice(error instanceof Error ? error.message : 'The SOS could not be sent. No notification is confirmed.', 9000)
    } finally {
      setSosSubmitting(false); sosGuard.current = false
    }
  }
  saveAlertRef.current = saveSosAlert
  function confirmSos() {
    if (sosGuard.current) return
    if (!SOS_API_URL) { showNotice('The SMS backend URL is not configured for this deployment.'); return }
    if (!sosApiKey.trim()) { showNotice('Enter the SOS access key from the Render API service settings.'); return }
    if (!contacts.some((contact) => contact.smsOptIn === true)) { showNotice('Enable SMS only for trusted contacts who agreed to receive SOS messages.'); return }
    if (countdownEnabled) { sosGuard.current = true; setSosOpen(false); setCountdownSeconds(5); setCountdownDeadline(Date.now() + 5000); return }
    void saveSosAlert()
  }
  function cancelCountdown() {
    if (countdownTimer.current !== null) window.clearInterval(countdownTimer.current)
    countdownTimer.current = null; sosGuard.current = false; setCountdownDeadline(null); setCountdownSeconds(5); showNotice('SOS countdown cancelled. No alert was recorded.', 4000)
  }
  function addContact(e: FormEvent) {
    e.preventDefault(); setFormError('')
    const cleanName = name.trim(), cleanPhone = phone.trim()
    if (!cleanName || !cleanPhone) { setFormError('Please enter both a name and phone number.'); return }
    if (!/^\+[1-9][\d\s().-]{7,19}$/.test(cleanPhone) || cleanPhone.replace(/\D/g, '').length < 8 || cleanPhone.replace(/\D/g, '').length > 15) { setFormError('Use an international phone number with country code, such as +1 415 555 2671.'); return }
    if (!persistContacts([{ id: uid(), name: cleanName, phone: cleanPhone, createdAt: new Date().toISOString(), smsOptIn: contactSmsConsent }, ...contacts])) return
    setName(''); setPhone(''); setContactSmsConsent(false); showNotice('Trusted contact saved.', 4000)
  }
  function deleteContact(id: string) { if (persistContacts(contacts.filter((contact) => contact.id !== id))) setDeleteTarget(null) }
  function setContactSmsOptIn(id: string, smsOptIn: boolean) { persistContacts(contacts.map((contact) => contact.id === id ? { ...contact, smsOptIn } : contact)) }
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
      <div className="content-grid"><section className="panel contact-form-panel"><div className="panel-title"><span className="panel-icon purple"><Plus size={19} /></span><div><h2>Add a contact</h2><p>Contact details are saved only on this device.</p></div></div><form onSubmit={addContact} noValidate><label htmlFor="contact-name">Full name</label><input id="contact-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Alex Morgan" autoComplete="name" required aria-invalid={!!formError} aria-describedby={formError ? 'contact-form-error' : undefined} /><label htmlFor="contact-phone">Phone number</label><input id="contact-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="e.g. +1 555 123 4567" type="tel" autoComplete="tel" required aria-invalid={!!formError} aria-describedby={formError ? 'contact-form-error' : 'phone-hint'} /><p id="phone-hint" className="field-hint">Use international format with country code, e.g. +1 555 123 4567.</p><label className="sms-consent-field"><input type="checkbox" checked={contactSmsConsent} onChange={(event) => setContactSmsConsent(event.target.checked)} /><span>This contact agreed to receive SOS text messages.</span></label>{formError && <p id="contact-form-error" className="form-error" role="alert">{formError}</p>}<button type="submit" className="button button-primary full-button"><Plus size={17} /> Save trusted contact</button></form></section><section className="panel contacts-list-panel"><div className="list-heading"><div><h2>Your people</h2><p>{contacts.length} {contacts.length === 1 ? 'trusted contact' : 'trusted contacts'}</p></div><span className="count-badge">{contacts.length}</span></div>{contacts.length === 0 ? <Empty icon={Users} title="Your circle starts here" description="Add a trusted person and their details will appear here." /> : <div className="contact-list">{contacts.map((contact) => <article className="contact-row" key={contact.id}><span className="avatar">{contact.name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('')}</span><div className="contact-info"><strong>{contact.name}</strong><a href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}>{contact.phone}</a></div><label className="sms-consent-field contact-sms-consent"><input type="checkbox" checked={contact.smsOptIn === true} onChange={(event) => setContactSmsOptIn(contact.id, event.target.checked)} aria-label={`Allow ${contact.name} to receive SOS SMS`} /><span>SMS</span></label><button className="icon-button delete-button" onClick={() => setDeleteTarget(contact)} aria-label={`Delete ${contact.name}`}><Trash2 size={17} /></button></article>)}</div>}</section></div>
      <div className="info-banner"><Info size={17} /><p><strong>Just so you know:</strong> Saving a contact here doesn’t send them an alert. This app stores contact details locally in your browser.</p></div>
    </>}
    {page === 'history' && <>
      <Heading eyebrow="YOUR RECORDED ACTIVITY" title="Alert history" description="A private record of SOS message requests saved on this device." action={events.length > 0 ? <button className="button button-outline clear-button" onClick={() => setClearOpen(true)}><Trash2 size={16} /> Clear history</button> : undefined} />
      {events.length === 0 ? <section className="panel history-empty-panel"><Empty icon={Clock3} title="No alerts recorded" description="When an SMS request is accepted by the provider, its record appears here." /><button className="button button-primary" onClick={() => setPage('home')}>Back to home <ArrowRight size={16} /></button></section> : <div className="history-list">{events.map((event, index) => <article className="history-card" key={event.id}><div className="history-marker"><span><ShieldAlert size={18} /></span>{index < events.length - 1 && <i />}</div><div className="history-content"><div className="history-top"><span className="status-tag"><span />{event.status}</span><time>{formatDate(event.createdAt)}</time></div><h2>{event.status === 'SOS SMS ACCEPTED' ? 'SOS SMS request' : 'Simulated SOS alert'}</h2><p>{event.status === 'SOS SMS ACCEPTED' ? `Provider accepted ${event.acceptedRecipients ?? 0} of ${event.totalRecipients ?? event.acceptedRecipients ?? 0} message(s); delivery is not confirmed.` : 'This test event was recorded in this browser. No one was notified.'}</p><div className="history-location"><LocationLabel location={event.location} /></div></div></article>)}</div>}
      <div className="notice-banner"><ShieldCheck size={18} /><p><strong>Private by design.</strong> Alert history stays in this browser's local storage. Clearing browser data will remove it.</p></div>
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
      <section className="about-hero"><span className="about-shield"><Shield size={30} /></span><div><span className="eyebrow">A TOOL FOR PREPAREDNESS</span><h2>Your safety tools, in one place.</h2><p>Manage the people you trust, request your current location, and keep preparedness tools and contact-controlled SOS messages — all from your browser.</p></div></section>
      <div className="about-grid"><article className="about-card"><span className="overview-icon red"><ShieldAlert size={19} /></span><h3>SMS alerts</h3><p>After confirmation, SOS can request SMS messages to opted-in, server-allowlisted contacts. Provider acceptance does not guarantee delivery, and no emergency service is contacted.</p></article><article className="about-card"><span className="overview-icon purple"><MapPin size={19} /></span><h3>Real location, by request</h3><p>Your browser provides GPS coordinates only after you request location and grant permission. Coordinates are never guessed. If available, they are sent to the SMS backend only when you confirm SOS.</p></article><article className="about-card"><span className="overview-icon green"><ShieldCheck size={19} /></span><h3>Local storage &amp; privacy</h3><p>Contacts and event history stay in localStorage. When SOS is confirmed, opted-in contact numbers and your available location are sent to the configured SMS backend and Twilio.</p></article><article className="about-card"><span className="overview-icon violet"><Info size={19} /></span><h3>Built with</h3><p>React, TypeScript, Vite, plain CSS, localStorage, and the browser Geolocation API. The assistant is transparent rule-based TypeScript, not machine learning. A small Node.js SMS API can connect to Twilio when the owner configures its secrets. No emergency dispatch is configured.</p></article><article className="about-card"><span className="overview-icon green"><Clock3 size={19} /></span><h3>Check-in limits</h3><p>The deadline survives refresh, but the reminder runs only while this app is open. The check-in timer cannot send background notifications or notify another person.</p></article></div>
      <div className="important-note"><Info size={20} /><div><strong>Please remember</strong><p>KAVACH is a prototype and is not an emergency service. In a real emergency, contact your local emergency services directly.</p></div></div>
    </>}
    {sosOpen && <Modal title="Send an SOS message?" onClose={() => !sosSubmitting && setSosOpen(false)} actions={<><button className="button button-outline" onClick={() => setSosOpen(false)} disabled={sosSubmitting}>Cancel</button><button className="button button-danger" onClick={confirmSos} disabled={sosSubmitting}><ShieldAlert size={16} /> {sosSubmitting ? 'Sending…' : 'Send SOS'}</button></>}><div className="confirm-icon"><ShieldAlert size={25} /></div><p className="confirm-lead">This sends an SMS to opted-in trusted contacts that are allowlisted on the server.</p><p className="confirm-copy">Only contacts with international-format numbers (for example, +14155552671) that match the server allowlist will receive a message. If available, your current location will be included. SMS delivery is not guaranteed, and this does not contact emergency services.</p><label className="contact-form-panel" style={{ display: 'block', padding: 0, background: 'transparent', border: 0, boxShadow: 'none', marginTop: 14 }} htmlFor="sos-api-key"><span style={{ display: 'block', marginBottom: 6 }}>SOS access key (from the Render API service)</span><input id="sos-api-key" type="password" autoComplete="off" value={sosApiKey} onChange={(event) => { const value = event.target.value; setSosApiKey(value); try { if (value) sessionStorage.setItem('kavach.sos-api-key', value); else sessionStorage.removeItem('kavach.sos-api-key') } catch { /* session-only convenience */ } }} placeholder="Paste the server key" /></label><label className="countdown-option"><input type="checkbox" checked={countdownEnabled} onChange={(event) => setCountdownEnabled(event.target.checked)} /><span>Wait 5 seconds before sending so I can cancel</span></label></Modal>}
    {countdownDeadline !== null && <Modal title="SOS message countdown" onClose={cancelCountdown} actions={<button className="button button-outline" onClick={cancelCountdown}>Cancel countdown</button>}><div className="countdown-display" role="timer" aria-live="assertive">{countdownSeconds}</div><p className="confirm-lead">The SMS request will be sent when the countdown completes.</p><p className="confirm-copy">Cancel now to stop. No message will be sent.</p><div className="countdown-track"><span style={{ width: `${Math.max(0, (countdownSeconds / 5) * 100)}%` }} /></div></Modal>}
    {callTarget && <Modal title="Open your phone app?" onClose={() => setCallTarget(null)} actions={<><button className="button button-outline" onClick={() => setCallTarget(null)}>Cancel</button><button className="button button-danger" onClick={() => { const target = callTarget; setCallTarget(null); window.location.href = `tel:${target.phone.replace(/[^\d+]/g, '')}` }}><Phone size={16} /> Open dialer</button></>}><div className="confirm-icon"><Phone size={23} /></div><p className="confirm-lead">KAVACH is about to open the phone app for {callTarget.label} ({callTarget.country}).</p><p className="confirm-copy">Number: {callTarget.phone}. Verify this country-specific number yourself. KAVACH will not place the call automatically; your phone app may ask you to confirm it.</p></Modal>}
    {deleteTarget && <Modal title="Remove trusted contact?" onClose={() => setDeleteTarget(null)} actions={<><button className="button button-outline" onClick={() => setDeleteTarget(null)}>Keep contact</button><button className="button button-danger" onClick={() => deleteContact(deleteTarget.id)}><Trash2 size={16} /> Remove contact</button></>}><p className="confirm-lead">Remove {deleteTarget.name} from your trusted contacts?</p><p className="confirm-copy">This only removes the saved contact details from this browser.</p></Modal>}
    {clearOpen && <Modal title="Clear alert history?" onClose={() => setClearOpen(false)} actions={<><button className="button button-outline" onClick={() => setClearOpen(false)}>Keep history</button><button className="button button-danger" onClick={clearHistory}><Trash2 size={16} /> Clear all</button></>}><p className="confirm-lead">This will permanently remove {events.length} {events.length === 1 ? 'alert record' : 'alert records'} from this browser.</p><p className="confirm-copy">Your trusted contacts will not be affected.</p></Modal>}
  </Shell>
}
