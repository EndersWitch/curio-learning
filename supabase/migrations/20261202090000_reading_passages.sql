-- Reading passages the admin pastes in (name, author, source) for use when
-- building comprehension tests and papers. Admin-only; not exposed to learners.
create table if not exists public.reading_passages (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  author text not null,
  source text not null,
  grade_min int check (grade_min between 4 and 12),
  grade_max int check (grade_max between 4 and 12),
  body text not null,
  word_count int generated always as (coalesce(array_length(regexp_split_to_array(trim(body), '\s+'), 1), 0)) stored,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint reading_passages_grade_order check (grade_min is null or grade_max is null or grade_min <= grade_max)
);

alter table public.reading_passages enable row level security;

create policy "reading_passages: admin only" on public.reading_passages for all to authenticated
  using (internal.is_admin((select auth.uid()))) with check (internal.is_admin((select auth.uid())));
