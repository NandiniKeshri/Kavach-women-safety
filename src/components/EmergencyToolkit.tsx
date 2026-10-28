import { useState, type FormEvent } from 'react'
import { AlertTriangle, Check, Clock3, HeartPulse, Info, Phone, Plus, ShieldCheck, Trash2 } from 'lucide-react'
import type { ChecklistItem, EmergencyNumber, PersonalEmergencyInfo, SafetyCheckIn } from '../types'
import { formatDate } from '../utils/storage'

type Props = {
  checkIn: SafetyCheckIn | null; now: number; onSaveCheckIn: (value: SafetyCheckIn | null) => boolean
  numbers: EmergencyNumber[]; onSaveNumbers: (value: EmergencyNumber[]) => boolean
  personalInfo: PersonalEmergencyInfo; onSavePersonalInfo: (value: PersonalEmergencyInfo) => boolean
  checklist: ChecklistItem[]; onSaveChecklist: (value: ChecklistItem[]) => boolean
  onCall: (number: EmergencyNumber) => void
}
const minutes = [5, 10, 15, 30, 60]
const personalFields: { key: keyof PersonalEmergencyInfo; label: string; multiline?: boolean }[] = [
  { key: 'name', label: 'Name' }, { key: 'bloodType', label: 'Blood type (if known)' }, { key: 'allergies', label: 'Allergies', multiline: true },
  { key: 'medications', label: 'Medications', multiline: true }, { key: 'medicalNotes', label: 'Other medical notes', multiline: true },
  { key: 'emergencyAddress', label: 'Important address or meeting point', multiline: true }, { key: 'additionalNotes', label: 'Additional notes', multiline: true },
]
function remainingLabel(deadline: number, now: number) { const left = Math.max(0, Math.ceil((deadline - now) / 1000)); return `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}` }

export function EmergencyToolkit({ checkIn, now, onSaveCheckIn, numbers, onSaveNumbers, personalInfo, onSavePersonalInfo, checklist, onSaveChecklist, onCall }: Props) {
  const [duration, setDuration] = useState(15)
  const [country, setCountry] = useState('')
  const [numberLabel, setNumberLabel] = useState('')
  const [phone, setPhone] = useState('')
  const [numberError, setNumberError] = useState('')
  const [infoDraft, setInfoDraft] = useState(personalInfo)
  const [infoSaved, setInfoSaved] = useState(false)
  function startCheckIn() { onSaveCheckIn({ id: globalThis.crypto?.randomUUID?.() ?? `checkin-${Date.now()}`, durationMinutes: duration, deadline: Date.now() + duration * 60_000, status: 'active', updatedAt: new Date().toISOString() }) }
  function updateNumber(e: FormEvent) {
    e.preventDefault(); setNumberError('')
    const cleanCountry = country.trim(), cleanLabel = numberLabel.trim(), cleanPhone = phone.trim()
    const digits = cleanPhone.replace(/\D/g, '')
    if (!cleanCountry || !cleanLabel || !cleanPhone) { setNumberError('Country or region, label, and number are required.'); return }
    if (!/^\+?[\d\s().-]+$/.test(cleanPhone) || digits.length < 2 || digits.length > 15) { setNumberError('Enter a phone number with 2–15 digits.'); return }
    if (onSaveNumbers([{ id: globalThis.crypto?.randomUUID?.() ?? `number-${Date.now()}`, country: cleanCountry, label: cleanLabel, phone: cleanPhone }, ...numbers])) { setCountry(''); setNumberLabel(''); setPhone('') }
  }
  function removeNumber(id: string) { onSaveNumbers(numbers.filter((number) => number.id !== id)) }
  function saveInfo(e: FormEvent) { e.preventDefault(); if (onSavePersonalInfo(infoDraft)) setInfoSaved(true) }
  function toggleChecklist(id: string) { onSaveChecklist(checklist.map((item) => item.id === id ? { ...item, checked: !item.checked } : item)) }
  const active = checkIn?.status === 'active'
  const overdue = checkIn?.status === 'overdue'
  return <>
    <section className={`checkin-panel ${overdue ? 'overdue' : ''}`}>
      <div className="panel-title"><span className={`panel-icon ${overdue ? 'red' : 'purple'}`}><Clock3 size={19} /></span><div><h2>Safety check-in timer</h2><p>Set a reminder for yourself. It cannot alert anyone in the background.</p></div></div>
      {overdue && <div className="overdue-banner" role="alert"><AlertTriangle size={18} /><div><strong>Your check-in timer is overdue</strong><p>This reminder is only shown while KAVACH is open. It has not notified anyone.</p></div></div>}
      {active && checkIn && <div className="checkin-active" aria-live="polite"><span className="checkin-clock">{remainingLabel(checkIn.deadline, now)}</span><div><strong>Check-in due {formatDate(new Date(checkIn.deadline).toISOString())}</strong><p>{checkIn.durationMinutes}-minute reminder · saved on this device</p></div></div>}
      {!active && !overdue && <>{checkIn?.status === 'safe' && <p className="checkin-feedback success"><Check size={15} /> You marked your last check-in safe at {formatDate(checkIn.updatedAt)}.</p>}{checkIn?.status === 'cancelled' && <p className="checkin-feedback">Your previous check-in was cancelled.</p>}<div className="checkin-start-row"><label htmlFor="checkin-duration">Remind me in</label><select id="checkin-duration" value={duration} onChange={(event) => setDuration(Number(event.target.value))}>{minutes.map((minute) => <option key={minute} value={minute}>{minute} minutes</option>)}</select><button className="button button-primary" onClick={startCheckIn}><Clock3 size={16} /> Start check-in</button></div></>}
      {(active || overdue) && <div className="checkin-actions"><button className="button button-primary" onClick={() => onSaveCheckIn(checkIn ? { ...checkIn, status: 'safe', updatedAt: new Date().toISOString() } : null)}><Check size={16} /> I’m safe</button><button className="button button-outline" onClick={() => onSaveCheckIn(checkIn ? { ...checkIn, status: 'cancelled', updatedAt: new Date().toISOString() } : null)}>Cancel timer</button></div>}
      <p className="toolkit-footnote"><Info size={14} /> This is an in-app reminder. A closed browser, device sleep, or disabled tab can delay it. KAVACH does not use background notification services.</p>
    </section>
    <div className="toolkit-columns">
      <section className="panel emergency-numbers-panel"><div className="panel-title"><span className="panel-icon red"><Phone size={19} /></span><div><h2>Emergency numbers</h2><p>Country-specific numbers you add and verify.</p></div></div><div className="country-warning"><Info size={16} /><p>Numbers vary by location. Add numbers for your country and verify them with an official government or emergency-services source. KAVACH does not provide default numbers.</p></div>
        <form className="number-form" onSubmit={updateNumber} noValidate><label htmlFor="number-country">Country or region</label><input id="number-country" value={country} onChange={(e) => setCountry(e.target.value)} placeholder="e.g. your country" required /><label htmlFor="number-label">Service label</label><input id="number-label" value={numberLabel} onChange={(e) => setNumberLabel(e.target.value)} placeholder="e.g. Emergency services" required /><label htmlFor="number-phone">Phone number</label><input id="number-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Use a verified number" required />{numberError && <p className="form-error" role="alert">{numberError}</p>}<button className="button button-primary" type="submit"><Plus size={16} /> Add number</button></form>
        {numbers.length === 0 ? <p className="toolkit-empty">No numbers added yet. Verify a local number before saving it here.</p> : <div className="emergency-number-list">{numbers.map((item) => <article className="emergency-number" key={item.id}><div><strong>{item.label}</strong><span>{item.country} · {item.phone}</span><small>Configured by you; independently verify before use.</small></div><button className="button button-light" onClick={() => onCall(item)}><Phone size={15} /> Call…</button><button className="icon-button delete-button" onClick={() => removeNumber(item.id)} aria-label={`Remove ${item.label}`}><Trash2 size={16} /></button></article>)}</div>}
      </section>
      <section className="panel preparedness-panel"><div className="panel-title"><span className="panel-icon green"><ShieldCheck size={19} /></span><div><h2>Preparedness checklist</h2><p>Your checklist stays in this browser.</p></div></div><div className="checklist-items">{checklist.map((item) => <label className="checklist-item" key={item.id}><input type="checkbox" checked={item.checked} onChange={() => toggleChecklist(item.id)} /><span>{item.label}</span></label>)}</div><div className="checklist-progress">{checklist.filter((item) => item.checked).length} of {checklist.length} items checked</div></section>
      <section className="panel personal-info-panel"><div className="panel-title"><span className="panel-icon violet"><HeartPulse size={19} /></span><div><h2>Personal emergency information</h2><p>Optional notes for your own reference; never shared by KAVACH.</p></div></div><div className="privacy-warning"><Info size={16} /><p>This may include sensitive health information. It is stored unencrypted in this browser’s local storage. Use a device you trust and clear browser data when appropriate.</p></div><form className="personal-info-form" onSubmit={saveInfo}>{personalFields.map(({ key, label, multiline }) => <label key={key} htmlFor={`personal-${key}`}>{label}{multiline ? <textarea id={`personal-${key}`} value={infoDraft[key]} rows={2} onChange={(e) => setInfoDraft({ ...infoDraft, [key]: e.target.value })} maxLength={500} /> : <input id={`personal-${key}`} value={infoDraft[key]} onChange={(e) => setInfoDraft({ ...infoDraft, [key]: e.target.value })} maxLength={120} />}</label>)}<button className="button button-primary" type="submit"><Check size={16} /> Save personal notes</button>{infoSaved && <span className="saved-label" role="status"><Check size={14} /> Saved on this device</span>}</form></section>
    </div>
  </>
}
