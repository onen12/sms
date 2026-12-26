# SMIS (Next.js, Supabase, Render)

## Deploy
1. Create a new, empty Supabase project. Click Connect and copy the **Session pooler** string (port 5432).
2. Push this folder to a private GitHub repository.
3. In Render choose New > Blueprint, pick the repository, and enter DATABASE_URL, SCHOOL_NAME, ADMIN_EMAIL, ADMIN_PASSWORD (12+ characters).
4. Sign in, choose the school type, then change your password.
Optional: DATABASE_CA (Supabase's database certificate) makes the connection verify the server.

## Local
`cp .env.example .env`, then `npm ci && npm run setup && npm test && npm run dev`.

## Access
See `lib/access.mjs` for every role. Teachers: attendance and marks for their own courses. Marks reach parents only after a Director of Studies, Headteacher or administrator publishes them.
Parents: view own children; the only entry they make is a fees payment report, which the Bursar confirms. They can also change their password.

## Not yet
Online payment collection, timetables, requirements, printed report cards with grading, library, transport, boarding, stores, payroll, curriculum screens, password reset.
