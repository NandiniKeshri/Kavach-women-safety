# KAVACH — Personal Safety Dashboard

A responsive, browser-based safety dashboard prototype built with React, Vite, TypeScript, and plain CSS. KAVACH helps you keep trusted contact details at hand, request your current location, and record clearly labelled simulated SOS events.

## Features

- Home dashboard with emergency test-alert access, contact and history summaries, and location controls.
- Confirmation before recording an SOS. Each event receives a unique ID and timestamp, saves locally, and includes location only if it was actually available. Valid coordinates link to Google Maps.
- Optional five-second SOS countdown with a live countdown display and cancellation. Only a completed countdown records the simulated event.
- Trusted contacts with name and phone validation, `tel:` links, deletion, and local persistence.
- Browser Geolocation API with permission, progress, denial, timeout, unsupported-device, timestamp, accuracy, and unavailable-location messages.
- Emergency history with timestamps and location links, empty state, and confirmed clearing.
- Emergency toolkit with a persisted safety check-in deadline, overdue in-app reminder, locally configured country-specific phone numbers, optional personal emergency notes, and a saved preparation checklist.
- Rule-based safety assistant questionnaire. Its recommendations explain their reasons and do not detect danger, predict events, contact anyone, or share answers.
- Responsive navigation, accessible labels, keyboard focus styles, and error messages.
- About page with clear prototype limitations.

## Technology

- React 18 and TypeScript
- Vite
- Plain CSS
- Browser `localStorage` for contacts, simulated alert history, check-in, configured numbers, personal notes, and checklist
- Browser Geolocation API for current coordinates

## Setup

Install [Node.js](https://nodejs.org/) (which includes npm), open PowerShell in this folder, and run:

```powershell
npm install
npm run dev
```

Open the local URL printed by Vite, usually **http://localhost:5173/**. To create and preview a production build:

```powershell
npm run build
npm run preview
```

## Privacy and limitations

KAVACH is a prototype, not an emergency service. SOS actions are simulated records saved in the current browser only. The optional five-second countdown delays that local record and can be cancelled; it does not queue or deliver an alert.

The safety check-in timer stores a deadline and status locally. It shows an overdue reminder only while the app is open; background tabs, a closed browser, or device sleep can delay the reminder. It cannot notify a contact or emergency service.

Location is requested only after a user action and requires browser permission. It is kept in memory for the current session and may be included with a test event if available when the event is recorded. Coordinates are not silently transmitted. A Google Maps link opens only for valid coordinates.

Emergency phone numbers are supplied and verified by the user for their country or region. KAVACH has no default emergency numbers and never places a call automatically; choosing Call opens the device’s dialer only after a confirmation step. Local phone apps may show their own confirmation.

Personal emergency information may contain sensitive health or address details. Contacts, personal notes, configured numbers, check-in state, and checklist data are stored in browser `localStorage`, which is not encrypted and may be visible to someone with access to the device or browser profile. Data can be lost if browser storage is cleared. Nothing is uploaded to a server by this prototype.

The Safety Assistant uses transparent TypeScript rules based on the answers selected in its questionnaire. It is not AI/ML, verified danger detection, a prediction, or a guarantee of safety. It does not save answers, automatically escalate, contact people, or share personal information. In an immediate emergency, contact local emergency services directly.

## Future improvements

- Add optional export/import for a user-managed backup.
- Provide stronger local privacy controls and a clear-data workflow.
- Add automated accessibility and cross-browser checks.
- If this evolves into a real alert product, design and thoroughly verify secure, consent-based notification and background reminder services before use.
