// Sanity checks for the composition + quality engines. Run with:
//   node --experimental-strip-types scripts/logic-check.ts
import { composePrompt } from '../src/lib/compose.ts';
import { evaluate } from '../src/lib/quality.ts';
import { extractTokens, segmentText } from '../src/lib/variables.ts';
import { analyzeImprovements } from '../src/lib/improve.ts';
import type { PromptDraft } from '../src/types.ts';

let failures = 0;
function assert(cond: boolean, label: string) {
  if (cond) {
    console.log(`  ok   ${label}`);
  } else {
    failures += 1;
    console.log(`  FAIL ${label}`);
  }
}

function draft(mode: PromptDraft['mode'], values: Record<string, string>): PromptDraft {
  return {
    id: 'x',
    title: '',
    mode,
    values,
    variables: [],
    createdAt: 0,
    updatedAt: 0,
  };
}

console.log('\nComposition:');
const vague = draft('general', { task: 'Make me a website' });
const vagueText = composePrompt(vague);
assert(vagueText === 'Make me a website.', `vague prompt reads naturally: "${vagueText}"`);

const rich = draft('general', {
  role: 'a senior web designer',
  task: 'design and write the copy for a landing page that converts visitors into free-trial signups',
  context:
    'The product is a budgeting app that automatically categorises spending and warns users before they overspend. It launches next month and competes with manual spreadsheet tracking. The homepage currently has a 2% signup rate we want to improve.',
  audience: 'first-time budgeters in their twenties who feel anxious about money',
  requirements:
    'A clear value proposition above the fold\nA short three-item feature list\nSocial proof near the call to action\nA single primary call to action',
  constraints: 'No dark patterns or fake urgency\nKeep total copy under 150 words\nAvoid finance jargon',
  outputFormat: 'section-by-section copy with a headline, subhead, feature bullets and a CTA label',
  tone: 'friendly, confident and reassuring',
});
const richText = composePrompt(rich);
assert(richText.startsWith('You are a senior web designer.'), 'rich prompt leads with role');
assert(richText.includes('Your task is to design and write the copy'), 'task phrased as directive');
assert(richText.includes('Requirements:\n- A clear value proposition'), 'requirements become bullets');
assert(!richText.includes('undefined'), 'no undefined leaks');
assert(
  richText.includes('Write in a friendly, confident and reassuring tone.'),
  'tone is a trailing sentence',
);

console.log('\nEmpty-section omission:');
const partial = draft('general', { task: 'summarize a research paper' });
assert(!composePrompt(partial).includes('Context:'), 'omits empty context block');
assert(!composePrompt(partial).includes('Requirements:'), 'omits empty requirements block');

console.log('\nImage mode:');
const img = draft('image', {
  subject: 'a lone lighthouse keeper',
  style: 'cinematic photography',
  lighting: 'golden hour',
  aspectRatio: '16:9',
  exclusions: 'text, watermark',
});
const imgText = composePrompt(img);
assert(imgText.includes('a lone lighthouse keeper, cinematic photography, golden hour'), 'image builds descriptive phrase');
assert(imgText.includes('--ar 16:9'), 'image includes aspect ratio flag');
assert(imgText.includes('Avoid: text, watermark.'), 'image includes exclusions');

console.log('\nQuality scoring responds to input:');
const vagueScore = evaluate(vague, vagueText).overall;
const richScore = evaluate(rich, richText).overall;
console.log(`  vague=${vagueScore}  rich=${richScore}`);
assert(vagueScore < 35, `vague prompt scores low (${vagueScore})`);
assert(richScore >= 80, `thorough prompt reaches the strong band (${richScore})`);
assert(richScore - vagueScore > 45, 'rich clearly beats vague');

const empty = evaluate(draft('general', {}), '');
assert(empty.overall === 0, 'empty prompt scores 0');

const midScore = evaluate(
  draft('general', { task: 'write a blog post about remote work productivity for managers' }),
  'write a blog post about remote work productivity for managers.',
).overall;
assert(midScore > vagueScore && midScore < richScore, `a fuller objective scores between (${midScore})`);

console.log('\nSuggestions are actionable:');
const vagueReport = evaluate(vague, vagueText);
assert(vagueReport.suggestions.length >= 3, `vague prompt yields suggestions (${vagueReport.suggestions.length})`);
assert(vagueReport.suggestions.some((s) => s.factor === 'context'), 'flags missing context');
assert(vagueReport.suggestions.some((s) => s.factor === 'output'), 'flags missing output');

console.log('\nVariables:');
const varText = 'Write launch copy for (PRODUCT) aimed at (TARGET_AUDIENCE) at (PRICE).';
assert(extractTokens(varText).join(',') === 'PRODUCT,TARGET_AUDIENCE,PRICE', 'extracts all tokens in order');
assert(segmentText(varText).filter((s) => s.isVar).length === 3, 'segments 3 variable spans');
assert(extractTokens('nothing here (lowercase) ok').length === 0, 'ignores lowercase / non-tokens');

console.log('\nImprove (honest, no invention):');
const improvable = draft('general', {
  task: 'write copy',
  requirements: 'be short, be clear, be punchy',
});
const actions = analyzeImprovements(improvable);
assert(actions.some((a) => a.id === 'fmt_requirements' && !!a.apply), 'offers to split a run-on list');
assert(actions.some((a) => a.kind === 'placeholder' && !!a.apply), 'offers placeholders for missing fields');
assert(actions.some((a) => a.kind === 'advisory' && !a.apply), 'surfaces advisories without auto-editing');
const phAction = actions.find((a) => a.id === 'ph_context')!;
const patched = phAction.apply!(improvable);
assert((patched.values?.context ?? '').includes('(CONTEXT)'), 'placeholder inserts a labelled token, not a fact');

console.log(`\n${failures === 0 ? 'ALL PASSED' : failures + ' FAILED'}\n`);
process.exit(failures === 0 ? 0 : 1);
