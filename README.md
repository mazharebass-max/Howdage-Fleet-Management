# Howdage HFMS — Phase 1
Initial foundation for Howdage Fleet & Operations Management System.

## Stack
- Next.js 15 / React 19 / TypeScript
- PostgreSQL + Prisma ORM
- bcrypt password hashing and signed HTTP-only sessions
- Roles: SUPER_ADMIN, ADMIN, OPERATIONS, DISPATCHER, FINANCE, VIEWER

## Local setup
1. Install Node.js 20.9+ and PostgreSQL.
2. Copy .env.example to .env; set DATABASE_URL and a strong AUTH_SECRET.
3. Run npm install.
4. Run npx prisma migrate dev --name init.
5. Create the first administrator securely; never commit credentials.
6. Run npm run dev.

## Render
Create a PostgreSQL database and Node web service in Frankfurt (or nearest suitable region).
Build: npm install && npx prisma generate && npx prisma migrate deploy && npm run build
Start: npm start
Set DATABASE_URL from Render's internal database URL and a strong AUTH_SECRET.

## Phase 1 sequence
Foundation/authentication, database migrations, dashboard, customer/vehicle/driver masters, booking, dispatch, conflict validation, costing and reports.

Production hardening still required: route-level authorization, rate limiting, CSRF/origin checks, password recovery, audit events and automated tests.
