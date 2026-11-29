# Ra3y — lab SaaS design (2026-11-29)

## Intent
A product the owner sells to multiple medical labs in Egypt. Each lab gets online booking with confirmation,
patient profiles that receive results (and share them via WhatsApp), a per-technician work queue,
daily/monthly/per-patient accounting, inventory shortages, and notifications for all of it. Professional UI and
a full control panel. The owner asked for "everything" and handed over the how.

## Goals / non-goals
- Goals: multi-tenant isolation; one codebase for web + mobile (installable PWA with push); Arabic RTL.
- Non-goals (v1): native store apps, SMS OTP, automated WhatsApp Business API sending, multi-branch labs,
  online card payments, instrument (LIS/HL7) integration.
- Anti-goals: a patient ever seeing another patient's or another lab's data; results reaching patients before
  a lab admin approves them.

## Approaches considered
1. **Next.js full-stack + Postgres, PWA for mobile** (chosen): one codebase, server actions keep auth/tenant checks
   on the server, PWA gives install + push; can be wrapped with Capacitor later.
2. React Native app + separate API + web admin: real store apps, but ~3 codebases; too slow for v1.
3. Extend the existing TechX JSON-file server: no real DB or transactions; unsuitable for medical/financial data.

## Key decisions (builder's calls)
- Tenant = `Lab`; every lab-owned row has `labId`; every query/action derives `labId` from the session.
- Roles: SUPER_ADMIN, LAB_ADMIN, RECEPTION, TECHNICIAN, ACCOUNTANT, PATIENT. Patients are per-lab users.
- Booking flow: PENDING → CONFIRMED → SAMPLE_COLLECTED → IN_PROGRESS → READY (admin release) → DELIVERED.
- Result flags computed from test reference ranges; results visible to patients only after release.
- Share links use unguessable tokens; WhatsApp via `wa.me` deep links.
- Without OTP, self sign-up can't claim an existing patient file; reception activates such accounts.
- Visual identity: specimen-tube cap colours double as the status palette; IBM Plex Sans Arabic.
