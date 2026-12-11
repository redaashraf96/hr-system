# hr-system

نظام موارد بشرية لثلاث شركات (Dopamine · Golden Eagle · Bravo): ملفات الموظفين، الإجازات، الحضور (مكتب / من المنزل / QR)، الرواتب وملفات WPS، السلف، المهام، التقييمات، وتنبيهات انتهاء المستندات. الواجهة بالعربي والإنجليزي.

HR system for three companies: employee files, leave, attendance (office / WFH / QR kiosk), payroll with WPS files, loans, tasks, appraisals and document-expiry alerts. Arabic and English UI.

## Stack
- Front end: static HTML/CSS/JS (no build step), installable as a PWA (`manifest.json`, `sw.js`).
- Back end: [Supabase](https://supabase.com) — Postgres with Row Level Security, Auth (incl. 2FA), Storage bucket `hr-documents`, `pg_cron` jobs.
- CDN libraries (pinned): supabase-js, SheetJS (Excel import/export), Leaflet (maps), qrcode-generator / jsQR.

## Run locally
Any static server works, e.g. `npx serve .` then open the printed URL.
The Supabase URL and publishable key are in `core.js` (the publishable key is meant to be public; access is enforced by RLS and function grants).

## Database migrations
Run the `NNN_*.sql` files **in order** in the Supabase SQL editor. Each file is safe to run more than once.

> ⚠️ `001`, `002`, `003` and `005` (base schema) are not in this repository yet. Export them from Supabase
> (`supabase db dump --schema public`) and add them, otherwise the database cannot be rebuilt from this repo.

## Security rules for new SQL functions
Supabase grants `EXECUTE` on every new function in `public` to `anon` and `authenticated`.
For every `security definer` function:
- internal only (called by triggers/other functions) → `revoke execute ... from public, anon, authenticated;`
- called by the app → check the caller inside it (`is_super_admin()`, `is_hr_of_company()`, `can_view_person()`, …), then
  `revoke ... from public, anon; grant ... to authenticated;`

## Test accounts
- `+staff` login → demo employee (DEMO-015), `+admin` login → HR of the Demo Company only. See `020`/`022`.
