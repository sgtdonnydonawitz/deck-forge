import { describe, expect, it } from 'vitest';
import { convertQuery, wordHints } from '../lib/hints/phrases';
import { syntaxHints, type Catalogs } from '../lib/hints/engine';

const catalogs: Catalogs = {
  types: ['Creature', 'Instant', 'Sorcery', 'Artifact', 'Enchantment', 'Land', 'Legendary', 'Goblin', 'Elf', 'Wizard', 'Dragon', 'Zombie'],
  keywords: ['Flying', 'Trample', 'First strike', 'Deathtouch', 'Flash'],
  sets: [{ code: 'mh3', name: 'Modern Horizons 3' }],
};

const convert = (q: string) => convertQuery(q, catalogs);

describe('converting plain-English requests', () => {
  it('translates a typical request', () => {
    expect(convert('cheap black removal legal in pauper')).toMatchObject({
      query: 'usd<1 c:b otag:removal f:pauper',
      understood: ['cheap', 'black', 'removal', 'legal in pauper'],
      kept: [],
    });
  });

  it('handles creature types, plurals, keywords and mana value', () => {
    expect(convert('green elves with flying 3 mana or less')!.query).toBe('c:g t:elf kw:flying mv<=3');
    expect(convert('goblins under 2 mana')!.query).toBe('t:goblin mv<2');
    expect(convert('dragons cmc 5')!.query).toBe('t:dragon mv=5');
  });

  it('handles prices', () => {
    expect(convert('red burn under $2')!.query).toBe('c:r otag:burn usd<2');
    expect(convert('zombies less than 5 dollars')!.query).toBe('t:zombie usd<5');
  });

  it('handles two-word phrases', () => {
    expect(convert('white board wipes')!.query).toBe('c:w otag:board-wipe');
    expect(convert('creatures with first strike')!.query).toBe('t:creature kw:"first strike"');
    expect(convert('blue card draw instants')!.query).toBe('c:u otag:draw t:instant');
  });

  it('uses color identity when shopping for commander', () => {
    expect(convert('golgari ramp for commander')!.query).toBe('ci<=golgari otag:ramp f:commander');
    expect(convert('black tutors edh')!.query).toBe('ci<=b otag:tutor f:commander');
  });

  it('keeps unknown words for a name search and reports them', () => {
    const c = convert('legendary goblin guide')!;
    expect(c.query).toBe('t:legendary t:goblin guide');
    expect(c.kept).toEqual(['guide']);
  });

  it('leaves existing syntax alone', () => {
    expect(convert('f:modern black removal')!.query).toBe('f:modern c:b otag:removal');
  });

  it('returns null for card names it cannot understand', () => {
    expect(convert('lightning bolt')).toBeNull();
  });
});

describe('plain-word hints', () => {
  it('translates single words', () => {
    expect(wordHints('black', catalogs).map((t) => t.syntax)).toEqual(['c:b', 'ci<=b']);
    expect(wordHints('removal', catalogs).map((t) => t.syntax)).toEqual(['otag:removal']);
    expect(wordHints('goblins', catalogs).map((t) => t.syntax)).toEqual(['t:goblin']);
  });

  it('completes partly typed words of 3+ letters', () => {
    expect(wordHints('gobl', catalogs).map((t) => t.syntax)).toEqual(['t:goblin']);
    expect(wordHints('remov', catalogs).map((t) => t.syntax)).toEqual(['otag:removal']);
  });

  it('puts plain-word translations before keyword completions in Syntax Hints', () => {
    const labels = syntaxHints('flying', 6, catalogs).map((h) => h.label);
    expect(labels[0]).toBe('kw:flying');
  });

  it('offers to convert the whole request first', () => {
    const q = 'cheap black removal';
    const [first] = syntaxHints(q, q.length, catalogs);
    expect(first).toMatchObject({ label: '→ usd<1 c:b otag:removal', insert: 'usd<1 c:b otag:removal', from: 0, to: q.length });
  });
});

describe('mana cost phrases', () => {
  it('understands X in the cost', () => {
    expect(convert('artifacts with x in their cost')).toMatchObject({
      query: 't:artifact m:x',
      understood: ['artifacts', 'x in their cost'],
      kept: [],
    });
    expect(convert('green x spells')!.query).toBe('c:g m:x');
    expect(convert('creatures that cost x')!.query).toBe('t:creature m:x');
  });

  it('understands phyrexian and hybrid mana', () => {
    expect(convert('artifacts with phyrexian mana')!.query).toBe('t:artifact is:phyrexian');
    expect(convert('hybrid mana creatures')!.query).toBe('is:hybrid t:creature');
  });
});

describe('rules text phrases', () => {
  it('understands "with X in their text"', () => {
    expect(convert('Artifacts with sacrifice in their text')).toMatchObject({
      query: 't:artifact o:sacrifice',
      kept: [],
    });
    expect(convert('creatures with draw a card in their rules text')!.query).toBe('t:creature o:"draw a card"');
    expect(convert('instants that have the word exile in their text')!.query).toBe('t:instant o:exile');
  });

  it('understands "that says" and "mentions"', () => {
    expect(convert('black creatures that say draw a card')!.query).toBe('c:b t:creature o:"draw a card"');
    expect(convert('green enchantments mentioning landfall')!.query).toBe('c:g t:enchantment o:landfall');
  });

  it('offers unrecognised words as a rules-text search', () => {
    const c = convert('artifacts sacrifice')!;
    expect(c.query).toBe('t:artifact sacrifice');
    expect(c.textQuery).toBe('t:artifact o:sacrifice');
    expect(convert('goblins deal damage')!.textQuery).toBe('t:goblin o:"deal damage"');
  });

  it('offers both conversions as hints, rules text first', () => {
    const q = 'artifacts sacrifice';
    const labels = syntaxHints(q, q.length, catalogs).map((h) => h.label);
    expect(labels.slice(0, 2)).toEqual(['→ t:artifact o:sacrifice', '→ t:artifact sacrifice']);
  });
});
