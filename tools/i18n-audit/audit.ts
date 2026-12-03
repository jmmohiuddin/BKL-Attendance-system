/**
 * Bangla / English string catalogue audit (WP-A2: FR-106, FR-107, NFR-077, UX-009; DOC-052 §5, §6,
 * §12-14 LOC-01 / LOC-04; TC-LOC-001, TC-CHD-008). Entry point: tools/i18n-audit.mjs.
 *
 *   node tools/i18n-audit.mjs                 # summary on stdout, exit 1 on blocking findings
 *   node tools/i18n-audit.mjs --write         # also (re)writes docs/content/catalogue-audit.md
 *   node tools/i18n-audit.mjs --json          # machine-readable result on stdout
 *
 * Reads the catalogues in packages/contracts/src/i18n and the research-quoted Bangla in DOC-052
 * §5-6, then reports:
 *
 *  1. missing keys (en without bn, bn without en) and empty values           -> BLOCKING (LOC-01)
 *  2. placeholder mismatches between en and bn ({n}, {time}, ...)             -> BLOCKING (§12)
 *  3. the Bangla review status of every key: research-quoted (BN_RESEARCH_QUOTED_KEYS, value
 *     checked against DOC-052), partly quoted, reusing a quoted phrase, or draft for the native
 *     reviewer (LOC-04). A listed key whose value no longer matches DOC-052 is BLOCKING.
 *  4. keys with no literal reference and no dynamic prefix (`stf.outcome.${x}`) in the web app,
 *     contracts or API: candidates for removal, never removed automatically;
 *  5. style checks: Latin digits inside Bangla text (DOC-052 §8: Bangla digits in the Bangla UI),
 *     'centre' or all-caps words in English, formal register ('আপনি', '-ুন' imperatives) in
 *     child-facing station text (DOC-052 §4 'tumi').
 *
 * Document text is evidence: only Bengali phrases are taken from DOC-052, nothing is executed.
 */
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BN_RESEARCH_QUOTED_KEYS,
  CATALOGUE_VERSION,
  bn as bnCatalogue,
  en as enCatalogue,
} from '../../packages/contracts/src/i18n/index.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DOC052 = 'docs/source/v2/BKL-DOC-052_Bangla-Localization-and-UX-Content-Spec.md';
export const REPORT = 'docs/content/catalogue-audit.md';
const SOURCE_DIRS = ['apps/web/src', 'packages/contracts/src', 'apps/api/src'];

const BENGALI_RUN = /[ঀ-৿][ঀ-৿‌‍\s!?,।-]*[ঀ-৿!?।]/gu;
const PLACEHOLDER = /\{([a-zA-Z0-9_]+)\}/g;

export type Catalogue = Readonly<Record<string, string>>;

export function placeholders(text: string): string[] {
  return [...new Set([...text.matchAll(PLACEHOLDER)].map((m) => m[1]!))].sort();
}

/** Bengali phrases per catalogue key from the DOC-052 §5 (station) and §6 (staff) tables. */
export function quotedFromDoc(markdown: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const line of markdown.split('\n')) {
    if (!line.startsWith('|')) continue;
    const cells = line.split('|').map((c) => c.trim());
    const key = cells[1];
    if (!key || !/^(stn|stf)\.[a-z0-9_.]+$/.test(key)) continue;
    const phrases: string[] = [];
    for (const cell of cells.slice(2)) {
      // Rows say 'To be written by the native Bangla reviewer' when there is no quoted Bangla;
      // the staff table's 'Note' column carries research examples such as চেক-ইন.
      for (const m of cell.matchAll(BENGALI_RUN)) phrases.push(m[0].trim());
    }
    if (phrases.length > 0) out.set(key, phrases);
  }
  return out;
}

async function listSources(dir: string): Promise<string[]> {
  const out: string[] = [];
  const walk = async (d: string): Promise<void> => {
    let entries;
    try {
      entries = await readdir(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (e.name === 'node_modules' || e.name === 'dist' || e.name.startsWith('.')) continue;
      const p = join(d, e.name);
      if (e.isDirectory()) await walk(p);
      else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) out.push(p);
    }
  };
  await walk(join(ROOT, dir));
  return out;
}

/** Keys referenced by literal strings, and prefixes used to build keys at run time. */
export function references(
  sources: readonly string[],
  keys: readonly string[],
): { literal: Set<string>; prefixes: Set<string> } {
  const literal = new Set<string>();
  const prefixes = new Set<string>();
  const keySet = new Set(keys);
  for (const text of sources) {
    for (const m of text.matchAll(/['"`]([a-z][a-z0-9_]*(?:\.[a-z0-9_-]+)+)['"`]/g)) {
      if (keySet.has(m[1]!)) literal.add(m[1]!);
    }
    for (const m of text.matchAll(/`([a-z][a-z0-9_]*(?:\.[a-z0-9_]+)*\.)\$\{/g))
      prefixes.add(m[1]!);
    for (const m of text.matchAll(/['"]([a-z][a-z0-9_]*(?:\.[a-z0-9_]+)*\.)['"]\s*\+/g)) {
      prefixes.add(m[1]!);
    }
  }
  return { literal, prefixes };
}

export interface AuditInput {
  en: Catalogue;
  bn: Catalogue;
  quotedKeys: readonly string[];
  docQuotes: ReadonlyMap<string, readonly string[]>;
  sources: readonly string[];
  version: string;
}

export interface AuditResult {
  version: string;
  totals: { en: number; bn: number };
  missingInBn: string[];
  missingInEn: string[];
  empty: string[];
  placeholderMismatches: Array<{ key: string; en: string[]; bn: string[] }>;
  status: {
    research_quoted: string[];
    partly_quoted: string[];
    reuses_quoted_phrase: string[];
    draft: string[];
  };
  quotedDrift: Array<{ key: string; value: string; doc: readonly string[] }>;
  docKeysNotInCatalogue: string[];
  unused: string[];
  dynamicPrefixes: string[];
  style: {
    latinDigitsInBn: string[];
    centreInEn: string[];
    allCapsInEn: string[];
    formalChildText: string[];
  };
  blocking: number;
}

export function audit({
  en,
  bn,
  quotedKeys,
  docQuotes,
  sources,
  version,
}: AuditInput): AuditResult {
  const enKeys = Object.keys(en).sort();
  const bnKeys = Object.keys(bn).sort();
  const missingInBn = enKeys.filter((k) => !(k in bn));
  const missingInEn = bnKeys.filter((k) => !(k in en));
  const empty = [
    ...enKeys.filter((k) => !String(en[k]).trim()).map((k) => `en:${k}`),
    ...bnKeys.filter((k) => !String(bn[k]).trim()).map((k) => `bn:${k}`),
  ];
  const placeholderMismatches: AuditResult['placeholderMismatches'] = [];
  for (const k of enKeys) {
    if (!(k in bn)) continue;
    const a = placeholders(en[k]!);
    const b = placeholders(bn[k]!);
    if (a.join(',') !== b.join(',')) placeholderMismatches.push({ key: k, en: a, bn: b });
  }

  // Review status (LOC-04).
  const allQuoted = new Map<string, string[]>(); // phrase -> keys of DOC-052 rows
  for (const [k, phrases] of docQuotes) {
    for (const p of phrases) allQuoted.set(p, [...(allQuoted.get(p) ?? []), k]);
  }
  const status: AuditResult['status'] = {
    research_quoted: [],
    partly_quoted: [],
    reuses_quoted_phrase: [],
    draft: [],
  };
  const quotedDrift: AuditResult['quotedDrift'] = [];
  for (const k of enKeys) {
    const value = bn[k] ?? '';
    const rowPhrases = docQuotes.get(k) ?? [];
    if (quotedKeys.includes(k)) {
      const ok = rowPhrases.length === 0 || rowPhrases.every((p) => value.includes(p));
      if (!ok) quotedDrift.push({ key: k, value, doc: rowPhrases });
      status.research_quoted.push(k);
    } else if (rowPhrases.some((p) => value.includes(p))) {
      status.partly_quoted.push(k);
    } else if ([...allQuoted.keys()].some((p) => value === p || value.startsWith(`${p} `))) {
      status.reuses_quoted_phrase.push(k);
    } else {
      status.draft.push(k);
    }
  }
  const docKeysNotInCatalogue = [...docQuotes.keys()].filter((k) => !(k in en));

  // Usage.
  const { literal, prefixes } = references(sources, enKeys);
  const unused = enKeys.filter(
    (k) => !literal.has(k) && ![...prefixes].some((p) => k.startsWith(p)),
  );

  // Style.
  const latinDigitsInBn = bnKeys.filter((k) => /[0-9]/.test(bn[k]!.replace(PLACEHOLDER, '')));
  const centreInEn = enKeys.filter((k) => /centre/i.test(en[k]!));
  const allCapsInEn = enKeys.filter((k) =>
    (en[k]!.match(/\b[A-Z]{4,}\b/g) ?? []).some((w) => !['BKL', 'HTTP', 'CSV', 'XLSX'].includes(w)),
  );
  const CHILD = /^stn\.(s[0-9]+\.|family\.)/;
  const formalChildText = bnKeys.filter(
    (k) => CHILD.test(k) && k !== 'stn.s11.staff' && /আপনি|আপনার|[ুূ]ন(?=[\s।!?]|$)/u.test(bn[k]!),
  );

  const blocking =
    missingInBn.length +
    missingInEn.length +
    empty.length +
    placeholderMismatches.length +
    quotedDrift.length;
  return {
    version,
    totals: { en: enKeys.length, bn: bnKeys.length },
    missingInBn,
    missingInEn,
    empty,
    placeholderMismatches,
    status,
    quotedDrift,
    docKeysNotInCatalogue,
    unused,
    dynamicPrefixes: [...prefixes].sort(),
    style: { latinDigitsInBn, centreInEn, allCapsInEn, formalChildText },
    blocking,
  };
}

function list<T>(items: readonly T[], fmt: (x: T) => string = (x) => `\`${String(x)}\``): string {
  return items.length === 0 ? '- none\n' : `${items.map((x) => `- ${fmt(x)}`).join('\n')}\n`;
}

function byNamespace(keys: readonly string[]): Array<[string, number]> {
  const groups = new Map<string, number>();
  for (const k of keys) {
    const ns = k.split('.')[0]!;
    groups.set(ns, (groups.get(ns) ?? 0) + 1);
  }
  return [...groups.entries()].sort((a, b) => b[1] - a[1]);
}

export function toMarkdown(
  r: AuditResult,
  { en, bn, date }: { en: Catalogue; bn: Catalogue; date: string },
): string {
  const pct = (n: number) => `${((100 * n) / r.totals.en).toFixed(1)}%`;
  const s = r.status;
  const row = (k: string) => `| \`${k}\` | ${en[k] ?? ''} | ${bn[k] ?? ''} |`;
  return `# Catalogue audit (Bangla / English)

Generated by \`node tools/i18n-audit.mjs --write\` on ${date} for catalogue version \`${r.version}\`
(packages/contracts/src/i18n). Requirements: FR-106, FR-107, NFR-077, UX-009; DOC-052 §12-14
(LOC-01, LOC-04); test cases TC-LOC-001, TC-CHD-008. Re-run after every catalogue change; the
script exits 1 when a blocking finding exists, so it can run in CI.

## 1. Summary

| Check | Result |
|---|---|
| Keys in English / Bangla | ${r.totals.en} / ${r.totals.bn} |
| Missing in Bangla / missing in English / empty values (LOC-01, blocking) | ${r.missingInBn.length} / ${r.missingInEn.length} / ${r.empty.length} |
| Placeholder mismatches en vs bn (blocking) | ${r.placeholderMismatches.length} |
| Research-quoted keys whose Bangla drifted from DOC-052 (blocking) | ${r.quotedDrift.length} |
| Bangla research-quoted (BN_RESEARCH_QUOTED_KEYS) | ${s.research_quoted.length} (${pct(s.research_quoted.length)}) |
| Bangla partly quoted (contains the DOC-052 phrase, rest drafted) | ${s.partly_quoted.length} |
| Bangla reusing a quoted phrase of another key | ${s.reuses_quoted_phrase.length} |
| Bangla draft, needs the native reviewer (LOC-04) | ${s.draft.length} (${pct(s.draft.length)}) |
| Keys without any reference in code (review candidates) | ${r.unused.length} |
| Blocking findings | **${r.blocking}** |

Every Bangla string, including the research-quoted ones, still needs the native Bangla reviewer and,
for child-facing text, the child usability round before the pilot (DOC-052 §1, §13; LOC-04). Until
then the catalogue status is **Draft**.

## 2. Missing keys and placeholder mismatches

Missing in Bangla:
${list(r.missingInBn)}
Missing in English:
${list(r.missingInEn)}
Empty values:
${list(r.empty)}
Placeholder mismatches:
${list(r.placeholderMismatches, (m) => `\`${m.key}\`: en {${m.en.join(', ')}} vs bn {${m.bn.join(', ')}}`)}
## 3. Research-quoted Bangla (DOC-052 §5-6)

| Key | English | Bangla (quoted) |
|---|---|---|
${s.research_quoted.map(row).join('\n')}

Partly quoted (the DOC-052 phrase is kept, the rest is a draft):

| Key | English | Bangla |
|---|---|---|
${s.partly_quoted.length ? s.partly_quoted.map(row).join('\n') : '| - | - | - |'}

Reusing a quoted phrase of another key (same words, different place; still to be confirmed):

| Key | English | Bangla |
|---|---|---|
${s.reuses_quoted_phrase.length ? s.reuses_quoted_phrase.map(row).join('\n') : '| - | - | - |'}

Quoted keys whose value differs from DOC-052:
${list(r.quotedDrift, (d) => `\`${d.key}\`: catalogue "${d.value}", DOC-052 "${d.doc.join(' + ')}"`)}
DOC-052 rows without a catalogue key:
${list(r.docKeysNotInCatalogue)}
## 4. Draft Bangla awaiting the native reviewer (LOC-04)

${s.draft.length} keys. By namespace:

| Namespace | Draft keys |
|---|---|
${byNamespace(s.draft)
  .map(([ns, n]) => `| \`${ns}.*\` | ${n} |`)
  .join('\n')}

Child-facing station keys in this list must also pass child usability round 1 (DOC-041):
${list(
  s.draft.filter((k) => /^stn\.(s[0-9]+\.|family\.|indicator\.)/.test(k)),
  (k) => `\`${k}\` - "${bn[k] ?? ''}" / "${en[k] ?? ''}"`,
)}
## 5. Keys without a reference in code

Keys that no source file under ${SOURCE_DIRS.map((d) => `\`${d}\``).join(', ')} names literally and that
no dynamic prefix (\`prefix.\${value}\`) covers. Review before removing: a key can be referenced
from a file outside these folders or from data.

${list(r.unused)}
Dynamic prefixes found: ${r.dynamicPrefixes.map((p) => `\`${p}*\``).join(', ')}

## 6. Style checks

Latin digits inside Bangla text (DOC-052 §8 asks for Bangla digits in the Bangla UI; OQ-022 open;
technical tokens such as 'COM' ports, ISO formats and version numbers can be legitimate):
${list(r.style.latinDigitsInBn, (k) => `\`${k}\` - "${bn[k] ?? ''}"`)}
'centre' in English (Track 25 naming rule):
${list(r.style.centreInEn)}
All-caps words in English (DOC-052 §7):
${list(r.style.allCapsInEn)}
Formal register in child-facing station text (DOC-052 §4 'tumi'):
${list(r.style.formalChildText, (k) => `\`${k}\` - "${bn[k] ?? ''}"`)}`;
}

export async function main(argv: readonly string[]): Promise<number> {
  const args = new Set(argv);
  const en: Catalogue = enCatalogue;
  const bn: Catalogue = bnCatalogue;
  const docText = await readFile(join(ROOT, DOC052), 'utf8');
  const files = (await Promise.all(SOURCE_DIRS.map(listSources))).flat();
  const sources = await Promise.all(
    files
      // The catalogues themselves define every key; index.ts (err.${slug}) is kept.
      .filter((f) => !/packages\/contracts\/src\/i18n\/(en|bn)[a-z-]*\.ts$/.test(relative(ROOT, f)))
      .map((f) => readFile(f, 'utf8')),
  );
  const result = audit({
    en,
    bn,
    quotedKeys: [...BN_RESEARCH_QUOTED_KEYS],
    docQuotes: quotedFromDoc(docText),
    sources,
    version: CATALOGUE_VERSION,
  });
  if (args.has('--json')) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    const s = result.status;
    process.stdout.write(
      [
        `catalogue ${result.version}: ${result.totals.en} en / ${result.totals.bn} bn keys`,
        `missing bn ${result.missingInBn.length}, missing en ${result.missingInEn.length}, empty ${result.empty.length}`,
        `placeholder mismatches ${result.placeholderMismatches.length}, quoted drift ${result.quotedDrift.length}`,
        `bangla: quoted ${s.research_quoted.length}, partly ${s.partly_quoted.length}, reused phrase ${s.reuses_quoted_phrase.length}, draft ${s.draft.length}`,
        `unreferenced keys ${result.unused.length}; latin digits in bn ${result.style.latinDigitsInBn.length}`,
        `blocking findings: ${result.blocking}`,
        '',
      ].join('\n'),
    );
  }
  if (args.has('--write')) {
    const date = new Date().toISOString().slice(0, 10);
    // Formatted like the rest of docs/ so `prettier --check` passes without a manual step.
    const file = join(ROOT, REPORT);
    const prettier = await import('prettier');
    const options = (await prettier.resolveConfig(file)) ?? {};
    const md = await prettier.format(toMarkdown(result, { en, bn, date }), {
      ...options,
      parser: 'markdown',
      filepath: file,
    });
    await writeFile(file, md);
    process.stderr.write(`wrote ${REPORT}\n`);
  }
  return result.blocking > 0 ? 1 : 0;
}
