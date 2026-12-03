import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  BN_RESEARCH_QUOTED_KEYS,
  CATALOGUE_VERSION,
  bn,
  en,
} from '../../packages/contracts/src/i18n/index.ts';
import { DOC052, audit, placeholders, quotedFromDoc, references, toMarkdown } from './audit.ts';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

describe('TC-LOC-001 catalogue audit (FR-106, FR-107, NFR-077)', () => {
  it('TC-LOC-001 finds missing keys, empty values and placeholder mismatches', () => {
    const r = audit({
      en: { 'a.one': 'Saved {n} at {time}', 'a.two': 'Two', 'a.three': ' ' },
      bn: { 'a.one': '{n} সংরক্ষণ', 'a.extra': 'বাড়তি', 'a.three': 'তিন' },
      quotedKeys: [],
      docQuotes: new Map(),
      sources: [],
      version: 't',
    });
    expect(r.missingInBn).toEqual(['a.two']);
    expect(r.missingInEn).toEqual(['a.extra']);
    expect(r.empty).toEqual(['en:a.three']);
    expect(r.placeholderMismatches).toEqual([{ key: 'a.one', en: ['n', 'time'], bn: ['n'] }]);
    expect(r.blocking).toBe(4);
  });

  it('TC-LOC-001 research-quoted Bangla is checked against DOC-052 and drift blocks', () => {
    const docQuotes = quotedFromDoc(
      [
        '| Key | English | Bangla |',
        '|---|---|---|',
        '| stn.s6.ask | Ask your teacher | শিক্ষককে বলো |',
        '| stn.s7.x | Something | To be written by the native Bangla reviewer |',
      ].join('\n'),
    );
    expect([...docQuotes.entries()]).toEqual([['stn.s6.ask', ['শিক্ষককে বলো']]]);
    const base = { quotedKeys: ['stn.s6.ask'], docQuotes, sources: [], version: 't' };
    const ok = audit({
      ...base,
      en: { 'stn.s6.ask': 'Ask your teacher', 'stn.family.ask': 'Ask' },
      bn: { 'stn.s6.ask': 'শিক্ষককে বলো', 'stn.family.ask': 'শিক্ষককে বলো' },
    });
    expect(ok.status.research_quoted).toEqual(['stn.s6.ask']);
    expect(ok.status.reuses_quoted_phrase).toEqual(['stn.family.ask']);
    expect(ok.blocking).toBe(0);
    const drift = audit({
      ...base,
      en: { 'stn.s6.ask': 'Ask your teacher' },
      bn: { 'stn.s6.ask': 'শিক্ষককে বলুন' },
    });
    expect(drift.quotedDrift).toHaveLength(1);
    // Formal register ('-ুন') in child-facing text is reported (DOC-052 §4 'tumi').
    expect(drift.style.formalChildText).toEqual(['stn.s6.ask']);
    expect(drift.blocking).toBe(1);
  });

  it('TC-LOC-001 references: literal keys and dynamic prefixes count as used', () => {
    const { literal, prefixes } = references(
      ["t('a.one')", 'const k = `stf.outcome.${x}`;', "t('dev.' + kind)"],
      ['a.one', 'a.two'],
    );
    expect([...literal]).toEqual(['a.one']);
    expect([...prefixes].sort()).toEqual(['dev.', 'stf.outcome.']);
    expect(placeholders('{b} {a} {b}')).toEqual(['a', 'b']);
  });

  it('TC-LOC-001 TC-CHD-008 the shipped catalogue has no blocking findings and the research-quoted station text matches DOC-052', async () => {
    const doc = await readFile(`${ROOT}/${DOC052}`, 'utf8');
    const r = audit({
      en,
      bn,
      quotedKeys: [...BN_RESEARCH_QUOTED_KEYS],
      docQuotes: quotedFromDoc(doc),
      sources: [],
      version: CATALOGUE_VERSION,
    });
    expect(r.missingInBn).toEqual([]);
    expect(r.missingInEn).toEqual([]);
    expect(r.placeholderMismatches).toEqual([]);
    expect(r.quotedDrift).toEqual([]);
    expect(r.status.research_quoted.length).toBe(BN_RESEARCH_QUOTED_KEYS.length);
    expect(r.style.formalChildText).toEqual([]);
    expect(r.style.centreInEn).toEqual([]);
    expect(toMarkdown(r, { en, bn, date: '2026-12-03' })).toContain('Blocking findings | **0**');
  });
});
