# CampusCare

Secure and confidential student safety reporting platform for Team Veda.

## Services

- `apps/web`: React, Tailwind CSS, Lucide React
- `apps/api`: Node.js, Express.js
- `apps/ai-service`: Python, FastAPI
- `supabase`: PostgreSQL schema and RLS migrations

## Local setup

1. Copy `.env.example` values into service-specific `.env` files. Do not add server keys to the frontend.
2. Run `npm install` at the repository root.
3. Run `npm run dev:web` and `npm run dev:api` in separate terminals.
4. For AI: create a virtual environment inside `apps/ai-service`, install `requirements.txt`, then run `uvicorn app.main:app --reload --port 8000`.

## Supabase setup

1. Run [the initial migration](supabase/migrations/202612020001_initial_schema.sql) in the Supabase SQL editor or with the Supabase CLI.
2. The supplied project URL and publishable key are already in local ignored `.env` files. They are safe browser configuration values, not server secrets.
3. Add `SUPABASE_SERVICE_ROLE_KEY` to the root `.env` locally before using complaint creation/evidence routes. Never place it in `apps/web/.env`.
4. After a committee member signs up, authorize them with the template in [seed_officials.sql](supabase/seed_officials.sql).

The phase-one health checks are `GET http://localhost:4000/api/health` and `GET http://localhost:8000/health`.
