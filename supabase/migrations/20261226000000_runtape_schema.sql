-- RUNTAPE schema. Every row belongs to one signed-in user and is protected by row level security.
-- `day` and `at` hold the user's own wall-clock date and time, so a record stays on the day it was
-- lived even if the user later travels to another time zone.

create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  name text not null default '' check (char_length(name) <= 80),
  reminders jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Goals are versioned by date, so changing a target never rewrites how past days were judged.
create table public.daily_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  effective_from date not null,
  water_ml int not null default 2500 check (water_ml between 0 and 20000),
  reading_pages int not null default 20 check (reading_pages between 0 and 2000),
  study_minutes int not null default 60 check (study_minutes between 0 and 1440),
  training_minutes int not null default 45 check (training_minutes between 0 and 1440),
  training_days smallint[] not null default '{1,2,3,4,5}' check (training_days <@ '{0,1,2,3,4,5,6}'::smallint[]),
  habits_percent int not null default 100 check (habits_percent between 0 and 100),
  created_at timestamptz not null default now(),
  unique (user_id, effective_from)
);

create table public.water_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null,
  at time not null,
  ml int not null check (ml between 1 and 10000),
  created_at timestamptz not null default now()
);

-- Completed books are books with status 'completed'.
-- Current page = start_page + pages of the book's reading sessions.
create table public.books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (char_length(title) between 1 and 300),
  author text not null default '' check (char_length(author) <= 200),
  total_pages int not null check (total_pages between 1 and 20000),
  start_page int not null default 0,
  status text not null default 'reading' check (status in ('reading','completed','paused')),
  cover text check (cover is null or char_length(cover) <= 400000),
  tone smallint not null default 0 check (tone between 0 and 5),
  started_on date,
  finish_by date,
  completed_on date,
  rating smallint check (rating between 1 and 5),
  review text not null default '' check (char_length(review) <= 10000),
  created_at timestamptz not null default now(),
  unique (id, user_id),
  check (status <> 'completed' or completed_on is not null)
);

create table public.book_quotes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  book_id uuid not null,
  text text not null check (char_length(text) between 1 and 5000),
  page int check (page between 0 and 20000),
  created_at timestamptz not null default now(),
  foreign key (book_id, user_id) references public.books (id, user_id) on delete cascade
);

create table public.reading_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  book_id uuid not null,
  day date not null,
  at time not null,
  pages int not null check (pages between 1 and 5000),
  minutes int check (minutes between 1 and 1440),
  notes text not null default '' check (char_length(notes) <= 10000),
  created_at timestamptz not null default now(),
  foreign key (book_id, user_id) references public.books (id, user_id) on delete cascade
);

create table public.training_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null,
  at time not null,
  type text not null check (char_length(type) between 1 and 60),
  muscle_groups text[] not null default '{}' check (cardinality(muscle_groups) <= 30),
  minutes int not null check (minutes between 1 and 1440),
  intensity smallint check (intensity between 1 and 5),
  notes text not null default '' check (char_length(notes) <= 10000),
  performance text not null check (performance in ('exceptional','on_track','below')),
  performance_note text not null default '' check (char_length(performance_note) <= 5000),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.training_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  session_id uuid not null,
  position smallint not null default 0,
  name text not null check (char_length(name) between 1 and 120),
  sets smallint check (sets between 1 and 100),
  reps smallint check (reps between 1 and 1000),
  weight_kg numeric(6,2) check (weight_kg between 0 and 2000),
  created_at timestamptz not null default now(),
  foreign key (session_id, user_id) references public.training_sessions (id, user_id) on delete cascade
);

create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null,
  at time not null,
  subject text not null check (char_length(subject) between 1 and 60),
  topic text not null default '' check (char_length(topic) <= 200),
  minutes int not null check (minutes between 1 and 1440),
  method text not null default '' check (char_length(method) <= 60),
  notes text not null default '' check (char_length(notes) <= 10000),
  productivity smallint check (productivity between 1 and 5),
  created_at timestamptz not null default now()
);

create table public.knowledge_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null,
  kind text not null check (kind in ('concept','idea','lesson','question','research')),
  title text not null check (char_length(title) between 1 and 200),
  body text not null default '' check (char_length(body) <= 20000),
  subject text not null default '' check (char_length(subject) <= 60),
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  frequency text not null default 'daily' check (frequency in ('daily','weekly')),
  times_per_week smallint not null default 7 check (times_per_week between 1 and 7),
  started_on date not null,
  archived_on date,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.habit_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  habit_id uuid not null,
  day date not null,
  at time not null,
  created_at timestamptz not null default now(),
  unique (habit_id, day),
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade
);

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null,
  at time not null,
  mood smallint check (mood between 1 and 5),
  how text not null default '' check (char_length(how) <= 20000),
  accomplished text not null default '' check (char_length(accomplished) <= 20000),
  better text not null default '' check (char_length(better) <= 20000),
  learned text not null default '' check (char_length(learned) <= 20000),
  grateful text not null default '' check (char_length(grateful) <= 20000),
  notes text not null default '' check (char_length(notes) <= 20000),
  created_at timestamptz not null default now(),
  unique (user_id, day)
);

create index on public.water_records (user_id, day);
create index on public.books (user_id);
create index on public.book_quotes (book_id, user_id);
create index on public.book_quotes (user_id);
create index on public.reading_sessions (user_id, day);
create index on public.reading_sessions (book_id, user_id);
create index on public.training_sessions (user_id, day);
create index on public.training_exercises (session_id, user_id);
create index on public.training_exercises (user_id);
create index on public.study_sessions (user_id, day);
create index on public.knowledge_notes (user_id, day);
create index on public.habits (user_id);
create index on public.habit_completions (user_id, day);
create index on public.habit_completions (habit_id, user_id);

do $$
declare t text;
begin
  foreach t in array array[
    'profiles','daily_goals','water_records','books','book_quotes','reading_sessions','training_sessions',
    'training_exercises','study_sessions','knowledge_notes','habits','habit_completions','journal_entries']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "Owner only" on public.%I for all to authenticated
      using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
