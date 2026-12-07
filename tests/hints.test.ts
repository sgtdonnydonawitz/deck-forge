import { describe, expect, it } from 'vitest';
import { syntaxHints, type Catalogs } from '../lib/hints/engine';

const catalogs: Catalogs = {
  types: ['Creature', 'Elf', 'Wizard', 'Instant'],
  keywords: ['Flying', 'Flash', 'Trample'],
  sets: [
    { code: 'mh3', name: 'Modern Horizons 3' },
    { code: 'mh2', name: 'Modern Horizons 2' },
    { code: 'dmu', name: 'Dominaria United' },
  ],
};

const at = (q: string) => syntaxHints(q, q.length, catalogs);
const labels = (q: string) => at(q).map((h) => h.label);

describe('keyword hints', () => {
  it('offers operators with explanations for a typed keyword', () => {
    const hints = at('ci');
    expect(hints.map((h) => h.label)).toEqual(expect.arrayContaining(['ci:', 'ci<=', 'ci>=']));
    expect(hints.find((h) => h.label === 'ci<=')!.detail).toMatch(/color identity/);
  });

  it('completes keyword prefixes and aliases', () => {
    expect(labels('forma')).toContain('format:');
    expect(labels('ident')).toContain('identity:');
  });

  it('works mid-query and after negation or parentheses', () => {
    expect(labels('t:elf -ci')).toContain('ci:');
    expect(labels('(kw')).toContain('kw:');
    const q = 't:elf mv f:pauper';
    const hints = syntaxHints(q, 't:elf mv'.length, catalogs);
    expect(hints[0]).toMatchObject({ from: 6, to: 8 });
  });

  it('offers nothing inside quotes or exact-name searches', () => {
    expect(at('"lightning')).toEqual([]);
    expect(at('!bolt')).toEqual([]);
    expect(at('o:"destroy target cre')).toEqual([]);
    // A closed quote ends the exact text, so hints return after it.
    expect(labels('o:"destroy" t:cre')).toContain('t:creature');
  });
});

describe('value hints', () => {
  it('suggests formats', () => {
    expect(labels('f:pau')).toEqual(['f:pauper', 'f:paupercommander']);
  });

  it('suggests types and keyword abilities from catalogs', () => {
    expect(labels('t:wiz')).toEqual(['t:wizard']);
    expect(labels('kw:fl')).toEqual(['kw:flying', 'kw:flash']);
  });

  it('suggests sets by code or by name, showing both', () => {
    const byCode = at('s:mh');
    expect(byCode.map((h) => h.label)).toEqual(['s:mh3', 's:mh2']);
    expect(byCode[0]!.detail).toBe('Modern Horizons 3');
    expect(labels('s:dominaria')).toEqual(['s:dmu']);
  });

  it('replaces the whole current word, keeping operator and negation', () => {
    const q = '-ci<=gol';
    const [hint] = syntaxHints(q, q.length, catalogs);
    expect(hint).toMatchObject({ insert: 'ci<=golgari', from: 1, to: q.length });
  });
});
