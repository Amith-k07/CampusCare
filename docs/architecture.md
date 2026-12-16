# CampusCare architecture

CampusCare is organized as a workspace with three deployable services: `apps/web` (React), `apps/api` (Express), and `apps/ai-service` (FastAPI). Browser code talks to Supabase Auth directly and uses the Express API for every privileged workflow. The API verifies tokens and performs authorization before issuing any Storage signed URL or invoking AI analysis.

Supabase is the system of record. Row Level Security is the primary access boundary; API checks complement—not replace—database policies. The AI service is advisory only and receives only the minimum redacted data necessary for analysis.
