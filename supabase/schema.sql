-- Run this script in the Supabase SQL Editor for the quiz project.
create extension if not exists pgcrypto;

create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  position integer not null unique,
  question text not null check (char_length(question) between 1 and 240),
  answer text not null check (char_length(answer) between 1 and 160),
  aliases jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  player_name text not null check (char_length(player_name) between 1 and 24),
  status text not null check (status in ('in_progress','grading','completed','abandoned')),
  token_hash text not null,
  question_snapshot jsonb not null,
  answers jsonb,
  score integer,
  max_score integer,
  percent integer,
  needs_review boolean not null default false,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists quiz_attempts_leaderboard_idx
  on public.quiz_attempts (status, score desc, percent desc, completed_at asc);
alter table public.quiz_attempts add column if not exists needs_review boolean not null default false;
alter table public.quiz_attempts add column if not exists reviewed_at timestamptz;

create index if not exists quiz_attempts_review_idx on public.quiz_attempts (status, needs_review, created_at desc);
create index if not exists quiz_attempts_created_idx
  on public.quiz_attempts (created_at desc);

alter table public.quiz_questions enable row level security;
alter table public.quiz_attempts enable row level security;
revoke all on public.quiz_questions from anon, authenticated;
revoke all on public.quiz_attempts from anon, authenticated;
grant all on public.quiz_questions to service_role;
grant all on public.quiz_attempts to service_role;

create or replace function public.replace_quiz_questions(payload jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if jsonb_typeof(payload) <> 'array' or jsonb_array_length(payload) < 1 or jsonb_array_length(payload) > 50 then
    raise exception 'Invalid question payload';
  end if;
  delete from public.quiz_questions;
  insert into public.quiz_questions (id, position, question, answer, aliases, active, updated_at)
  select
    (item->>'id')::uuid,
    (item->>'position')::integer,
    item->>'question',
    item->>'answer',
    coalesce(item->'aliases', '[]'::jsonb),
    coalesce((item->>'active')::boolean, true),
    now()
  from jsonb_array_elements(payload) as item;
end;
$$;

revoke all on function public.replace_quiz_questions(jsonb) from public, anon, authenticated;
grant execute on function public.replace_quiz_questions(jsonb) to service_role;

-- Seed the canonical 15 questions only when the table is empty.
insert into public.quiz_questions (id, position, question, answer, aliases, active)
select seed.id, seed.position, seed.question, seed.answer, seed.aliases, true
from (values
  ('00000000-0000-4000-8000-000000000001', 1, 'What''s Abhay''s favourite colour?', 'Blue', '["blue","navy blue","light blue","dark blue"]'::jsonb, true),
  ('00000000-0000-4000-8000-000000000002', 2, 'What''s Abhay''s favourite anime?', 'Attack on Titan', '["attack on titan","aot","shingeki no kyojin"]'::jsonb, true),
  ('00000000-0000-4000-8000-000000000003', 3, 'Who is Abhay''s favourite anime character?', 'Mikasa Ackerman', '["mikasa","mikasa ackerman","mikasa ackermann"]'::jsonb, true),
  ('00000000-0000-4000-8000-000000000004', 4, 'What''s Abhay''s favourite game?', 'MiSide', '["miside","mi side"]'::jsonb, true),
  ('00000000-0000-4000-8000-000000000005', 5, 'What''s Abhay''s dream career?', 'Entrepreneur', '["entrepreneur","business owner","founder","starting my own business","businessman","businesswoman"]'::jsonb, true),
  ('00000000-0000-4000-8000-000000000006', 6, 'What''s Abhay''s biggest ambition?', 'Happiness', '["happiness","to be happy","living a happy life","a happy life"]'::jsonb, true),
  ('00000000-0000-4000-8000-000000000007', 7, 'What''s Abhay''s favourite food?', 'Chicken tandoori', '["chicken tandoori","tandoori chicken","chicken tandori"]'::jsonb, true),
  ('00000000-0000-4000-8000-000000000008', 8, 'Is Abhay more introverted or extroverted?', 'Ambivert', '["ambivert","a mix of introvert and extrovert","both introvert and extrovert","in between"]'::jsonb, true),
  ('00000000-0000-4000-8000-000000000009', 9, 'What annoys Abhay the most?', 'People who destroy his peace', '["people who destroy my peace","people who disturb my peace","people who ruin my peace","people disturbing his peace","people who take away his peace","people who disturb his peace"]'::jsonb, true),
  ('00000000-0000-4000-8000-000000000010', 10, 'What''s Abhay''s biggest fear?', 'Losing someone', '["losing someone","losing loved ones","loss of loved ones","losing the people he loves","losing someone close"]'::jsonb, true),
  ('00000000-0000-4000-8000-000000000011', 11, 'What matters most to Abhay in a friendship?', 'Understanding', '["understanding","being understood","mutual understanding","someone who understands me","understand"]'::jsonb, true),
  ('00000000-0000-4000-8000-000000000012', 12, 'Which music genres does Abhay enjoy most?', 'Rock and heavy metal', '["rock and metal","rock, hard metal","hard rock and heavy metal","rock plus heavy metal","rock & heavy metal"]'::jsonb, true),
  ('00000000-0000-4000-8000-000000000013', 13, 'Where would Abhay ideally like to live?', 'Near a beach', '["near the beach","by the beach","near a beach","beachside","beside the sea","near the sea","coastal area"]'::jsonb, true),
  ('00000000-0000-4000-8000-000000000014', 14, 'What''s one thing Abhay says he cannot live without?', 'Food', '["food","eating","something to eat"]'::jsonb, true),
  ('00000000-0000-4000-8000-000000000015', 15, 'What''s something most people don''t know about Abhay?', 'He loves you all', '["i love you all","i love ya all","he loves you all","loves you all","he cares about everyone","love you all"]'::jsonb, true)
) as seed(id, position, question, answer, aliases)
where not exists (select 1 from public.quiz_questions);
