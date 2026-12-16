# CampusCare

Secure and confidential student safety reporting platform for Team Veda.

## Services

- `apps/web`: React, Tailwind CSS, Lucide React
- `apps/api`: Node.js, Express.js
- `apps/ai-service`: Python, FastAPI
- `supabase`: PostgreSQL schema and RLS migrations

## Local setup

1. Create a Supabase project and apply the [initial migration](supabase/migrations/202612020001_initial_schema.sql).
2. Create `apps/web/.env` with only the `VITE_*` values from `.env.example`, using your Supabase project URL and publishable key.
3. Create `apps/api/.env` with the server-only values from `.env.example`. Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` from your Supabase project. Never put the service-role key in `apps/web/.env`.
4. Install Node.js 20 or newer, then run `npm install` at the repository root.
5. Run `npm run dev:web` and `npm run dev:api` in separate terminals.
6. Optional AI advisory service: create a virtual environment inside `apps/ai-service`, install `requirements.txt`, then run `uvicorn app.main:app --reload --port 8000`.

## Supabase setup

Each developer needs access to a Supabase project and must configure their own local environment files. The publishable key is intended for browser use; keep the service-role key server-side. After a committee member signs up, authorize them with the template in [seed_officials.sql](supabase/seed_officials.sql).

The phase-one health checks are `GET http://localhost:4000/api/health` and `GET http://localhost:8000/health`.
