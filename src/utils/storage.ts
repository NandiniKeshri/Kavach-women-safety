import type { ChecklistItem, Contact, EmergencyEvent, EmergencyNumber, Location, PersonalEmergencyInfo, SafetyCheckIn } from '../types'

const CONTACTS_KEY = 'kavach.contacts.v1'
const EVENTS_KEY = 'kavach.events.v1'
const CHECK_IN_KEY = 'kavach.checkin.v1'
const NUMBERS_KEY = 'kavach.emergency-numbers.v1'
const PERSONAL_INFO_KEY = 'kavach.personal-info.v1'
const CHECKLIST_KEY = 'kavach.checklist.v1'

function read<T>(key: string, fallback: T): T {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    return value === null ? fallback : value as T
  } catch { return fallback }
}

export const getContacts = (): Contact[] => {
  const values = read<unknown>(CONTACTS_KEY, [])
  if (!Array.isArray(values)) return []
  return values.filter((value): value is Contact => {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<Contact>
  return typeof item.id === 'string' && typeof item.name === 'string' && typeof item.phone === 'string'
  }).map((item) => ({ ...item, name: item.name.trim(), phone: item.phone.trim(), createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date(0).toISOString(), smsOptIn: item.smsOptIn === true }))
}
export const saveContacts = (value: Contact[]) => localStorage.setItem(CONTACTS_KEY, JSON.stringify(value))
export const getEvents = (): EmergencyEvent[] => {
  const values = read<unknown>(EVENTS_KEY, [])
  if (!Array.isArray(values)) return []
  return values.filter((value): value is EmergencyEvent => {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<EmergencyEvent>
  return typeof item.id === 'string' && typeof item.createdAt === 'string' && (!item.location || (typeof item.location === 'object' && Number.isFinite(item.location.latitude) && Number.isFinite(item.location.longitude)))
  }).map((item) => ({
    id: item.id,
    createdAt: item.createdAt,
    location: isValidLocation(item.location) ? item.location : null,
    status: item.status === 'SOS SMS ACCEPTED' ? 'SOS SMS ACCEPTED' : 'TEST ALERT — SIMULATED',
    acceptedRecipients: Number.isInteger(item.acceptedRecipients) ? item.acceptedRecipients : undefined,
    totalRecipients: Number.isInteger(item.totalRecipients) ? item.totalRecipients : undefined,
  }))
}
export const saveEvents = (value: EmergencyEvent[]) => localStorage.setItem(EVENTS_KEY, JSON.stringify(value))
export const getCheckIn = (): SafetyCheckIn | null => {
  const item = read<unknown>(CHECK_IN_KEY, null)
  if (!item || typeof item !== 'object') return null
  const data = item as Partial<SafetyCheckIn>
  if (typeof data.id !== 'string' || typeof data.deadline !== 'number' || !Number.isFinite(data.deadline) || typeof data.durationMinutes !== 'number' || !['active', 'safe', 'cancelled', 'overdue'].includes(data.status ?? '')) return null
  return { id: data.id, deadline: data.deadline, durationMinutes: data.durationMinutes, status: data.status as SafetyCheckIn['status'], updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date(0).toISOString() }
}
export const saveCheckIn = (value: SafetyCheckIn | null) => value ? localStorage.setItem(CHECK_IN_KEY, JSON.stringify(value)) : localStorage.removeItem(CHECK_IN_KEY)
export const getEmergencyNumbers = (): EmergencyNumber[] => {
  const values = read<unknown>(NUMBERS_KEY, [])
  if (!Array.isArray(values)) return []
  return values.filter((value): value is EmergencyNumber => {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<EmergencyNumber>
  return typeof item.id === 'string' && typeof item.country === 'string' && typeof item.label === 'string' && typeof item.phone === 'string'
  })
}
export const saveEmergencyNumbers = (value: EmergencyNumber[]) => localStorage.setItem(NUMBERS_KEY, JSON.stringify(value))
export const emptyPersonalInfo: PersonalEmergencyInfo = { name: '', bloodType: '', allergies: '', medications: '', medicalNotes: '', emergencyAddress: '', additionalNotes: '' }
export const getPersonalInfo = (): PersonalEmergencyInfo => {
  const item = read<unknown>(PERSONAL_INFO_KEY, {})
  if (!item || typeof item !== 'object') return emptyPersonalInfo
  const data = item as Partial<PersonalEmergencyInfo>
  return Object.fromEntries(Object.keys(emptyPersonalInfo).map((key) => [key, typeof data[key as keyof PersonalEmergencyInfo] === 'string' ? data[key as keyof PersonalEmergencyInfo] : ''])) as unknown as PersonalEmergencyInfo
}
export const savePersonalInfo = (value: PersonalEmergencyInfo) => localStorage.setItem(PERSONAL_INFO_KEY, JSON.stringify(value))
export const defaultChecklist: ChecklistItem[] = [
  { id: 'charged-phone', label: 'Keep my phone charged and accessible', checked: false },
  { id: 'trusted-people', label: 'Know how to reach someone I trust', checked: false },
  { id: 'route-plan', label: 'Review my route and transport options', checked: false },
  { id: 'essentials', label: 'Keep essential items and keys with me', checked: false },
]
export const getChecklist = (): ChecklistItem[] => {
  const stored = read<unknown>(CHECKLIST_KEY, null)
  if (!Array.isArray(stored)) return defaultChecklist
  return defaultChecklist.map((item) => {
    const saved = stored.find((entry: unknown) => !!entry && typeof entry === 'object' && (entry as Partial<ChecklistItem>).id === item.id) as Partial<ChecklistItem> | undefined
    return { ...item, checked: typeof saved?.checked === 'boolean' ? saved.checked : false }
  })
}
export const saveChecklist = (value: ChecklistItem[]) => localStorage.setItem(CHECKLIST_KEY, JSON.stringify(value))
export function isValidLocation(location: Location | null | undefined): location is Location {
  return !!location && Number.isFinite(location.latitude) && Number.isFinite(location.longitude) && Math.abs(location.latitude) <= 90 && Math.abs(location.longitude) <= 180
}
export const mapsUrl = (location: { latitude: number; longitude: number }) => `https://www.google.com/maps?q=${encodeURIComponent(`${location.latitude},${location.longitude}`)}`
export const formatDate = (date: string) => { const parsed = new Date(date); return Number.isNaN(parsed.getTime()) ? 'Unknown date' : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(parsed) }
