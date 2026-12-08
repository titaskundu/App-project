# Cloud question bank (Phase 4b)

Questions for General Knowledge, Coding and Words that phones download in batches of ~300
(Math and Logic are generated on the phone). Written in Claude Code sessions; no AI runs in the
app and no Anthropic API key is used.

## Files
`<area>/<area>-bNNN.json`, e.g. `gk/gk-b001.json`:

```json
{
  "batch": "gk-b001",
  "area": "gk",
  "verified": true,
  "questions": [
    {
      "id": "gk-b001-0001",
      "subskill": "geography",
      "difficulty": 1,
      "prompt": "What is the capital of Germany?",
      "answer": "Berlin",
      "wrong": ["Munich", "Hamburg", "Frankfurt"],
      "explanation": "One line shown after a wrong answer.",
      "code": "optional pseudocode (Coding only)"
    }
  ]
}
```

- `difficulty` 1–5 is the writer's guess. Once a question has 20 answers, the cloud moves it to
  the level its real answers show.
- Options are at most 40 characters; code at most 10 lines of 34 characters.
- Subskills match the starter pack: gk = geography, history, science, culture;
  words = synonyms, antonyms, meanings, spelling, odd-word;
  coding = output, loops, bugs, complexity, data-structures.
- Never edit an uploaded question's meaning in place: retire it and write a new id.

## Workflow (`npm run questions -- <command>`)
1. `check`: validates every batch (shape, lengths, ids, duplicates across all batches).
2. `blind <batch>`: writes `.work/<batch>.blind.json` (no answers, options shuffled).
3. A separate checking pass (fresh context, no access to the batch file) solves it and writes
   `.work/<batch>.check.json` = `{ "<id>": "<picked option>" }`.
4. `verify <batch>`: keeps only questions where the checker agreed with the key, sets
   `"verified": true` and moves disagreements to `rejected/<batch>.json` for a rewrite.
5. `upload [batch…]`: uploads verified batches. Needs `.env.questions.local` (never committed):
   ```
   SUPABASE_URL=https://<project>.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=<paste it yourself>
   ```
   Re-uploading is safe: existing questions (and their learned stats) are left alone.
6. `retired`: lists questions the cloud hid (3+ "wrong answer" reports, 5+ reports, or odd answer
   stats) in `.work/retired.json`, to fix or drop in a later session.
