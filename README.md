# PromptForge

A visual builder that turns rough ideas into detailed, structured, reusable AI
prompts — without needing to know prompt engineering.

You fill in what you know across a handful of purpose-built sections; PromptForge
assembles a coherent, natural-reading prompt in a live preview, scores its quality
in real time, and lets you save, organise and reuse everything from a library.

## Highlights

- **Visual builder → live prompt.** Structured sections (role, task, context,
  audience, requirements, constraints, tone, output format, and mode-specific
  fields) compose into a finished prompt as you type. Empty sections are omitted,
  and leading fields become real sentences rather than `LABEL: …` dumps.
- **Seven adaptive modes.** General, Image Generation, Coding, Marketing,
  Research, Writing and SaaS/App Building each expose their own fields,
  placeholders and examples — and compose differently (image mode produces a
  dense descriptive phrase with `--ar` and `Avoid:`, not prose).
- **Reusable variables.** Placeholders like `(PRODUCT)` or `(TARGET_AUDIENCE)`
  are highlighted in the preview and listed under “Replace before use”.
- **Deterministic quality score.** Objective clarity, context, specificity,
  constraints and output clarity are each scored from what you actually wrote —
  no randomness — with a weighted overall score and specific, explained
  suggestions. A vague prompt scores far worse than a detailed one.
- **Honest “Improve”.** Analyses the prompt locally with **no AI request and no
  external call**. It never invents facts: missing details become clearly
  labelled placeholders, safe structural fixes can be applied, and judgement
  calls are surfaced as advice rather than silently rewritten.
- **Prompt library.** Save, search, favourite, duplicate, delete and reopen
  prompts. Persisted to `localStorage`.
- **Real clipboard copy**, unsaved-work protection, keyboard `⌘/Ctrl+S` to save,
  light/dark themes, and a responsive layout that stays usable on mobile.

## Getting started

```bash
npm install
npm run dev        # http://localhost:5173
```

Build and preview the production bundle:

```bash
npm run build
npm run preview
```

## Architecture

State, prompt logic, quality evaluation, persistence and UI are cleanly
separated:

```
src/
  lib/
    modes.ts       # mode + field definitions (labels, placeholders, examples)
    compose.ts     # turns structured inputs into a natural finished prompt
    quality.ts     # deterministic scoring + explained suggestions
    improve.ts     # local, honest improvement analysis (no AI)
    variables.ts   # (TOKEN) detection, highlighting, reconciliation
    storage.ts     # guarded localStorage persistence
    clipboard.ts   # clipboard with legacy fallback
  store/
    usePromptStore.ts   # application state (zustand) + persistence wiring
  hooks/           # theme, toast, confirm, click-outside
  components/      # focused, reusable UI components
```

No prompt content ever leaves the browser: there is no backend, and “Improve”
is explicitly local so the app stays honest about what it does.

## About AI / “Improve”

No AI API is configured, and the app does not pretend one is. The quality score
and the Improve action are fully deterministic and run in the browser. If you
wanted to wire a real model into Improve later, `src/lib/improve.ts` is the seam
to do it — the UI already distinguishes safe auto-applied changes from advisory
suggestions.

## Testing

Two suites verify the product, not just the code:

```bash
npm run test:logic   # composition, scoring, variables, improve — pure logic
npm run test:e2e     # full 14-step workflow driven through a real browser
```

`test:e2e` drives the built app with Playwright and expects a preview server on
`http://localhost:4173` (`npm run preview`) and a Chromium binary. Point it at
your browser with `CHROME_PATH=/path/to/chrome`.
```
CHROME_PATH=/path/to/chrome BASE_URL=http://localhost:4173 npm run test:e2e
```
