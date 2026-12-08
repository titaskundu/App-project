-- Phase 4b: cloud question bank (GK, Coding, Words), difficulty from real answers, Report
-- question, and remote Reels/Shorts detection rules.
--
-- Questions are written in Claude Code sessions and uploaded by scripts/questions/upload.ts with
-- the service key (on the developer's PC only). Phones can only read live questions.
-- The difficulty math below is mirrored in src/features/questions/stats.ts (unit-tested):
-- keep the two in sync.

-- ---- questions -------------------------------------------------------------------------------

create table public.questions (
  id text primary key check (id ~ '^[a-z0-9-]{3,40}$'),
  area text not null check (area in ('gk', 'coding', 'words')),
  subskill text not null check (char_length(subskill) between 1 and 40),
  type text not null check (type in ('mcq', 'numeric')),
  prompt text not null check (char_length(prompt) between 1 and 400),
  code text,
  options jsonb,
  answer text not null,
  explanation text not null,
  -- Difficulty the AI guessed when writing the question (1-5).
  ai_difficulty smallint not null check (ai_difficulty between 1 and 5),
  -- Level used for picking: the AI guess until 20 answers, then from `elo`.
  difficulty smallint not null check (difficulty between 1 and 5),
  -- The question's own rating, learned from answers (same scale as player ratings).
  elo real not null,
  n integer not null default 0,           -- answers
  n_correct integer not null default 0,   -- right answers
  n_rated integer not null default 0,     -- answers that came with the player's rating
  rating_sum bigint not null default 0,   -- sum of those ratings
  choices jsonb not null default '{}'::jsonb, -- wrong option text -> times picked
  reports_wrong integer not null default 0,
  reports_total integer not null default 0,
  status text not null default 'live' check (status in ('live', 'retired')),
  retired_reason text,
  batch text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index questions_pick on public.questions (area, status, difficulty);

alter table public.questions enable row level security;
create policy "read live questions" on public.questions for select to authenticated
  using (status = 'live');
-- No insert/update policies: only the upload script (service key) and the triggers below write.

-- A rating for a difficulty level: 1 -> 900 ... 5 -> 1300 (same as the app's questionRating).
create function public.level_rating(d smallint)
returns real language sql immutable set search_path = '' as $$ select (800 + d * 100)::real $$;

-- The question's rating from its answers, blended with the AI guess while there are few answers:
--   est = average player rating + 400 * log10(wrong share / right share)
--   elo = (10 * guess + n * est) / (10 + n)
create function public.question_elo(ai smallint, n integer, n_correct integer, n_rated integer, rating_sum bigint)
returns real language plpgsql immutable set search_path = '' as $$
declare
  guess real := public.level_rating(ai);
  p real;
  avg_rating real;
  est real;
begin
  if n <= 0 then
    return guess;
  end if;
  p := least(0.97, greatest(0.03, (n_correct + 0.5) / (n + 1.0)));
  avg_rating := case when n_rated > 0 then rating_sum::real / n_rated else 1000 end;
  est := avg_rating + 400 * log((1 - p) / p);
  return (10 * guess + n * est) / (10 + n);
end;
$$;

-- The level to pick the question at: the AI guess until 20 answers, then from the rating.
create function public.question_level(ai smallint, n integer, elo real)
returns smallint language sql immutable set search_path = '' as $$
  select case when n < 20 then ai else least(5, greatest(1, round((elo - 800) / 100)))::smallint end
$$;

-- Why a question should be hidden (null = keep it):
--  - 3+ "wrong answer" reports, or 5+ reports of any kind;
--  - after 30+ answers, one wrong option is picked more often than the right answer.
create function public.question_retire_reason(n integer, n_correct integer, choices jsonb, reports_wrong integer, reports_total integer)
returns text language sql immutable set search_path = '' as $$
  select case
    when reports_wrong >= 3 then 'reported wrong'
    when reports_total >= 5 then 'reported'
    when n >= 30 and coalesce((select max(value::int) from jsonb_each_text(choices)), 0) > n_correct then 'odd answers'
    else null
  end
$$;

-- Phones download a batch with this: questions for one area around the player's level.
-- Unseen questions inside the level band come first, then unseen ones just outside it, then
-- repeats (p_exclude = ids the phone has already had).
create function public.question_batch(p_area text, p_lo integer, p_hi integer, p_size integer default 300, p_exclude text[] default '{}')
returns table (id text, area text, subskill text, type text, prompt text, code text, options jsonb, answer text, explanation text, difficulty smallint)
language sql stable security invoker set search_path = '' as $$
  select q.id, q.area, q.subskill, q.type, q.prompt, q.code, q.options, q.answer, q.explanation, q.difficulty
  from public.questions q
  where q.area = p_area and q.status = 'live'
  order by
    (case when q.difficulty between p_lo and p_hi then 0
          else least(abs(q.difficulty - p_lo), abs(q.difficulty - p_hi)) end)
    + (case when q.id = any (p_exclude) then 1.5 else 0 end),
    random()
  limit least(greatest(p_size, 1), 500)
$$;

-- Which of these ids are still live (the phone drops retired questions from its batches).
create function public.live_question_ids(p_ids text[])
returns setof text language sql stable security invoker set search_path = '' as $$
  select q.id from public.questions q where q.id = any (p_ids) and q.status = 'live'
$$;

revoke all on function public.question_batch(text, integer, integer, integer, text[]) from public, anon;
revoke all on function public.live_question_ids(text[]) from public, anon;
grant execute on function public.question_batch(text, integer, integer, integer, text[]) to authenticated;
grant execute on function public.live_question_ids(text[]) to authenticated;

-- ---- answers feed the question stats -----------------------------------------------------------

-- The player's subskill rating when they answered, and the option they picked (multiple choice
-- only; never typed text). Both feed the question's rating and the "odd answers" check.
alter table public.answers
  add column rating smallint check (rating between 0 and 4000),
  add column choice text check (char_length(choice) <= 60);

create function public.question_stats_on_answer()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  q public.questions%rowtype;
begin
  select * into q from public.questions where id = new.question_id for update;
  if not found then
    return null; -- generated (Math/Logic) or starter-pack question
  end if;
  q.n := q.n + 1;
  if new.correct then
    q.n_correct := q.n_correct + 1;
  end if;
  if new.rating is not null then
    q.n_rated := q.n_rated + 1;
    q.rating_sum := q.rating_sum + new.rating;
  end if;
  if new.choice is not null and new.choice <> q.answer and q.options ? new.choice then
    q.choices := jsonb_set(q.choices, array[new.choice], to_jsonb(coalesce((q.choices ->> new.choice)::int, 0) + 1));
  end if;
  q.elo := public.question_elo(q.ai_difficulty, q.n, q.n_correct, q.n_rated, q.rating_sum);
  q.retired_reason := coalesce(q.retired_reason,
    public.question_retire_reason(q.n, q.n_correct, q.choices, q.reports_wrong, q.reports_total));
  update public.questions set
    n = q.n, n_correct = q.n_correct, n_rated = q.n_rated, rating_sum = q.rating_sum, choices = q.choices,
    elo = q.elo, difficulty = public.question_level(q.ai_difficulty, q.n, q.elo),
    status = case when q.retired_reason is not null then 'retired' else status end,
    retired_reason = q.retired_reason, updated_at = now()
  where id = q.id;
  return null;
end;
$$;

create trigger answers_question_stats after insert on public.answers
  for each row execute function public.question_stats_on_answer();

-- ---- Report question --------------------------------------------------------------------------

create table public.question_reports (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ts timestamptz not null,
  question_id text not null check (char_length(question_id) between 1 and 60),
  reason text not null check (reason in ('wrong', 'unclear', 'offensive'))
);
create unique index question_reports_once on public.question_reports (user_id, question_id);

alter table public.question_reports enable row level security;
create policy "own reports" on public.question_reports for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- One report per user per question: a second one is skipped quietly (an error would block the
-- phone's upload queue).
create function public.question_reports_skip_repeat()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.question_reports r where r.user_id = new.user_id and r.question_id = new.question_id) then
    return null;
  end if;
  return new;
end;
$$;

create trigger question_reports_once_only before insert on public.question_reports
  for each row execute function public.question_reports_skip_repeat();

create function public.question_stats_on_report()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.questions q set
    reports_wrong = q.reports_wrong + (case when new.reason = 'wrong' then 1 else 0 end),
    reports_total = q.reports_total + 1,
    updated_at = now()
  where q.id = new.question_id;
  update public.questions q set
    retired_reason = public.question_retire_reason(q.n, q.n_correct, q.choices, q.reports_wrong, q.reports_total),
    status = 'retired'
  where q.id = new.question_id and q.status = 'live'
    and public.question_retire_reason(q.n, q.n_correct, q.choices, q.reports_wrong, q.reports_total) is not null;
  return null;
end;
$$;

create trigger question_reports_stats after insert on public.question_reports
  for each row execute function public.question_stats_on_report();

-- ---- remote Reels/Shorts detection rules ------------------------------------------------------

-- One rule per app, in the shape of ShortFormRule (modules/app-blocker/.../ShortFormRules.kt).
-- A row here replaces the built-in rule for that app on every phone (after its next sync).
create table public.short_form_rules (
  pkg text primary key check (pkg ~ '^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)+$'),
  rule jsonb not null,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.short_form_rules enable row level security;
create policy "read rules" on public.short_form_rules for select to authenticated using (true);

-- Starting rules = the built-in ones (verified on a Galaxy S23, 2026-11-08/09).
insert into public.short_form_rules (pkg, rule) values
('com.instagram.android', '{
  "pkg": "com.instagram.android", "feedName": "Reels",
  "viewIds": ["com.instagram.android:id/clips_viewer_view_pager"],
  "selectedTabLabels": ["Reels"],
  "exitTabId": "com.instagram.android:id/feed_tab", "exitTabLabels": ["Home"],
  "pageId": "com.instagram.android:id/clips_media_component"
}'),
('com.google.android.youtube', '{
  "pkg": "com.google.android.youtube", "feedName": "Shorts",
  "viewIds": ["com.google.android.youtube:id/reel_recycler", "com.google.android.youtube:id/reel_player_page_container", "com.google.android.youtube:id/reel_watch_player"],
  "selectedTabLabels": ["Shorts"],
  "pageId": "com.google.android.youtube:id/reel_player_page_container"
}'),
('com.facebook.katana', '{
  "pkg": "com.facebook.katana", "feedName": "Reels",
  "viewIds": [], "selectedTabLabels": ["Reels"], "exitTabLabels": ["Home"]
}');
