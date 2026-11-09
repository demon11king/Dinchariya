# Secure AI Quiz — setup

The existing public static quiz is intentionally not replaced until the backend is configured and tested.

## Vercel environment variables

Set these for Production and Preview:
- `SUPABASE_URL`: Supabase project URL.
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase service-role key (server-side only; never expose to browser).
- `OPENAI_API_KEY`: OpenAI API key (server-side only).
- `OPENAI_MODEL`: Optional; defaults to `gpt-4.1-mini`.
- `ADMIN_PASSWORD`: Long random owner-only password.

Do not commit these values or put them in frontend JavaScript.

## Database

Run `supabase/schema.sql` in the Supabase SQL Editor. It creates the private tables and seeds the 15 canonical questions if the question table is empty. Use `/admin.html` with the `ADMIN_PASSWORD` to edit questions and review submissions.

## API

- `GET /api/quiz`: public questions only (never answers).
- `POST /api/start`: create a guest attempt and return a one-time attempt token.
- `POST /api/submit`: server validates the attempt token and question IDs, asks OpenAI to grade semantic meaning, validates every score, and persists the result.
- `GET /api/leaderboard`: shared public leaderboard.
- `GET/POST /api/admin`: protected question management.

The service-role key and OpenAI key are used only in Vercel server functions. Supabase tables have RLS enabled and no anonymous/authenticated table access. The browser never computes or submits a score.

## Deployment gate

Do not merge this branch to production until:
1. Supabase project is connected and schema applied.
2. Environment variables are configured in Vercel.
3. Seed questions are installed.
4. Two separate browsers can complete attempts and see the same leaderboard.
5. Invalid tokens, duplicate submissions, manipulated scores, and failed AI calls are rejected safely.
