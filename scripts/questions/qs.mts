/**
 * Question bank tool (Phase 4b). Run with Node 22.18+ (it runs TypeScript directly):
 *
 *   node scripts/questions/qs.mts check              validate every batch file
 *   node scripts/questions/qs.mts blind <batch>      write the batch without answers, for the
 *                                                   independent checking pass
 *   node scripts/questions/qs.mts verify <batch>     compare the checker's answers with the key;
 *                                                   disagreements move to rejected/
 *   node scripts/questions/qs.mts upload [batch...]  upload verified batches to Supabase
 *   node scripts/questions/qs.mts retired            list questions the cloud has hidden
 *
 * Batch files: content/questions/<area>/<batch>.json (see content/questions/README.md).
 * upload/retired read SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from .env.questions.local,
 * which only the developer fills in and which is never committed.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { validateQuestions } from '../../src/features/brain/pack/validate.ts';
import type { Area, Difficulty, Question } from '../../src/features/brain/types.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const CONTENT = join(ROOT, 'content/questions');
const WORK = join(CONTENT, '.work');
const REJECTED = join(CONTENT, 'rejected');
const AREAS = ['gk', 'coding', 'words'] as const;
type BankArea = (typeof AREAS)[number];

/** One question as written in a batch file: the right answer, then the wrong options. */
type RawQuestion = {
  id: string;
  subskill: string;
  difficulty: Difficulty;
  prompt: string;
  answer: string;
  wrong: string[];
  explanation: string;
  code?: string;
};

type BatchFile = {
  batch: string;
  area: BankArea;
  /** Set by `verify` once the independent check passed. */
  verified?: boolean;
  questions: RawQuestion[];
};

function batchPath(batch: string): string {
  const area = batch.split('-')[0];
  return join(CONTENT, area, `${batch}.json`);
}

function readBatch(path: string): BatchFile {
  return JSON.parse(readFileSync(path, 'utf8')) as BatchFile;
}

function writeJson(path: string, data: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
}

function allBatches(): string[] {
  const out: string[] = [];
  for (const area of AREAS) {
    const dir = join(CONTENT, area);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) if (f.endsWith('.json')) out.push(join(dir, f));
  }
  return out.sort();
}

function toQuestion(area: Area, r: RawQuestion): Question {
  return {
    id: r.id,
    area,
    subskill: r.subskill,
    type: 'mcq',
    prompt: r.prompt,
    options: [r.answer, ...r.wrong],
    answer: r.answer,
    difficulty: r.difficulty,
    explanation: r.explanation,
    ...(r.code ? { code: r.code } : {}),
  };
}

/** Same question written twice? Compare prompts loosely (case, spaces, punctuation). */
function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

// ---- check ------------------------------------------------------------------------------------

function check(): boolean {
  const problems: string[] = [];
  const ids = new Map<string, string>();
  const prompts = new Map<string, string>();
  let total = 0;
  const perLevel: Record<string, number[]> = {};
  for (const path of allBatches()) {
    const b = readBatch(path);
    const name = path.slice(CONTENT.length + 1).split(sep).join('/');
    if (!AREAS.includes(b.area)) problems.push(`${name}: unknown area ${b.area}`);
    if (name !== `${b.area}/${b.batch}.json`) problems.push(`${name}: file name must be <area>/<batch>.json`);
    if (!new RegExp(`^${b.area}-b\\d{3}$`).test(b.batch)) problems.push(`${name}: batch must look like ${b.area}-b001`);
    const qs = b.questions.map((r) => toQuestion(b.area, r));
    problems.push(...validateQuestions(qs).map((p) => `${name} ${p}`));
    for (const r of b.questions) {
      total++;
      (perLevel[b.area] ??= [0, 0, 0, 0, 0])[r.difficulty - 1]++;
      if (!new RegExp(`^${b.batch}-\\d{4}$`).test(r.id)) problems.push(`${name} ${r.id}: id must be ${b.batch}-0001…`);
      if (!/^[a-z][a-z-]{1,39}$/.test(r.subskill)) problems.push(`${name} ${r.id}: bad subskill "${r.subskill}"`);
      if (r.wrong.length !== 3) problems.push(`${name} ${r.id}: needs exactly 3 wrong options`);
      if (r.prompt.length > 400) problems.push(`${name} ${r.id}: prompt over 400 characters`);
      const prev = ids.get(r.id);
      if (prev) problems.push(`${name} ${r.id}: id also used in ${prev}`);
      ids.set(r.id, name);
      // Same prompt is fine when the code or the options differ ("What does this print?",
      // "Which word is the odd one out?").
      const opts = [r.answer, ...r.wrong].map(normalize).sort().join('|');
      const key = `${b.area}|${normalize(r.prompt)}|${normalize(r.code ?? '')}|${opts}`;
      const dup = prompts.get(key);
      if (dup) problems.push(`${name} ${r.id}: same question as ${dup}`);
      prompts.set(key, r.id);
    }
  }
  for (const p of problems) console.log('✗', p);
  console.log(`\n${total} questions in ${allBatches().length} batch files.`);
  for (const [area, levels] of Object.entries(perLevel)) console.log(`  ${area}: by level 1-5 = ${levels.join(' / ')}`);
  console.log(problems.length ? `\n${problems.length} problem(s).` : '\nAll good.');
  return problems.length === 0;
}

// ---- blind / verify ---------------------------------------------------------------------------

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The batch without answers or explanations, options shuffled, for the checker. */
function blind(batch: string): void {
  const b = readBatch(batchPath(batch));
  const out = {
    batch,
    instructions:
      'Solve each question yourself. Reply with a JSON object { "<id>": "<exact text of the option you pick>" }. ' +
      'If no option is right, or more than one is, or the question is unclear, use "?" instead.',
    conventions:
      b.area === 'coding'
        ? 'Pseudocode: ← assigns, // is whole-number division, % is remainder, lists start at index 0, "for i from a to b" includes both a and b.'
        : undefined,
    questions: b.questions.map((r) => ({ id: r.id, prompt: r.prompt, code: r.code, options: shuffle([r.answer, ...r.wrong]) })),
  };
  const path = join(WORK, `${batch}.blind.json`);
  writeJson(path, out);
  console.log(`Wrote ${path}\nThe checker's answers go in ${join(WORK, `${batch}.check.json`)}`);
}

function verify(batch: string): void {
  const path = batchPath(batch);
  const b = readBatch(path);
  const checkPath = join(WORK, `${batch}.check.json`);
  if (!existsSync(checkPath)) throw new Error(`Missing ${checkPath}`);
  const picks = JSON.parse(readFileSync(checkPath, 'utf8')) as Record<string, string>;
  const kept: RawQuestion[] = [];
  const rejected: (RawQuestion & { checker: string })[] = [];
  for (const r of b.questions) {
    const pick = picks[r.id];
    if (pick === r.answer) kept.push(r);
    else rejected.push({ ...r, checker: pick ?? '(no answer)' });
  }
  writeJson(path, { ...b, verified: true, questions: kept });
  if (rejected.length) {
    const rp = join(REJECTED, `${batch}.json`);
    const before = existsSync(rp) ? (JSON.parse(readFileSync(rp, 'utf8')) as unknown[]) : [];
    writeJson(rp, [...before, ...rejected]);
  }
  console.log(`${batch}: kept ${kept.length}, rejected ${rejected.length}${rejected.length ? ` (see rejected/${batch}.json)` : ''}.`);
}

// ---- Supabase (service key, developer PC only) ------------------------------------------------

function env(): { url: string; key: string } {
  const path = join(ROOT, '.env.questions.local');
  if (!existsSync(path)) throw new Error('Create .env.questions.local with SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
  const vars: Record<string, string> = {};
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m) vars[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  if (!vars.SUPABASE_URL || !vars.SUPABASE_SERVICE_ROLE_KEY) throw new Error('.env.questions.local is missing a value.');
  return { url: vars.SUPABASE_URL.replace(/\/$/, ''), key: vars.SUPABASE_SERVICE_ROLE_KEY };
}

async function rest(path: string, init: RequestInit & { prefer?: string } = {}): Promise<unknown> {
  const { url, key } = env();
  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: key,
      // Legacy service_role keys are JWTs and also go in Authorization; new sb_secret_ keys must not.
      ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}),
      'Content-Type': 'application/json',
      ...(init.prefer ? { Prefer: init.prefer } : {}),
    },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${res.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

async function upload(batches: string[]): Promise<void> {
  if (!check()) throw new Error('Fix the problems above first.');
  const paths = batches.length ? batches.map(batchPath) : allBatches();
  for (const path of paths) {
    const b = readBatch(path);
    if (!b.verified) {
      console.log(`skip ${b.batch}: not verified yet`);
      continue;
    }
    const rows = b.questions.map((r) => ({
      id: r.id,
      area: b.area,
      subskill: r.subskill,
      type: 'mcq',
      prompt: r.prompt,
      code: r.code ?? null,
      options: [r.answer, ...r.wrong],
      answer: r.answer,
      explanation: r.explanation,
      ai_difficulty: r.difficulty,
      difficulty: r.difficulty,
      elo: 800 + r.difficulty * 100,
      batch: b.batch,
    }));
    // ignore-duplicates: re-uploading never resets a question's learned stats.
    for (let i = 0; i < rows.length; i += 200) {
      await rest('questions?on_conflict=id', {
        method: 'POST',
        body: JSON.stringify(rows.slice(i, i + 200)),
        prefer: 'resolution=ignore-duplicates,return=minimal',
      });
    }
    console.log(`uploaded ${b.batch}: ${rows.length} questions`);
  }
}

async function retired(): Promise<void> {
  const rows = (await rest(
    'questions?status=eq.retired&select=id,area,prompt,answer,options,retired_reason,n,n_correct,choices,reports_wrong,reports_total&order=id'
  )) as Record<string, unknown>[];
  const path = join(WORK, 'retired.json');
  writeJson(path, rows);
  console.log(`${rows.length} retired question(s) → ${path}`);
}

// ---- main -------------------------------------------------------------------------------------

const [cmd, ...args] = process.argv.slice(2);
try {
  if (cmd === 'check') process.exitCode = check() ? 0 : 1;
  else if (cmd === 'blind' && args[0]) blind(args[0]);
  else if (cmd === 'verify' && args[0]) verify(args[0]);
  else if (cmd === 'upload') await upload(args);
  else if (cmd === 'retired') await retired();
  else console.log('Usage: node scripts/questions/qs.mts check | blind <batch> | verify <batch> | upload [batch...] | retired');
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
}
