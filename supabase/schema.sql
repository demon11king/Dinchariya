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
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists quiz_attempts_leaderboard_idx
  on public.quiz_attempts (status, score desc, percent desc, completed_at asc);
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
