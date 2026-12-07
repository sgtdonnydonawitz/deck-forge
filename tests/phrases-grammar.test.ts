import { describe, expect, it } from 'vitest';
import { convertQuery, wordHints } from '../lib/hints/phrases';
import type { Catalogs } from '../lib/hints/engine';

const catalogs: Catalogs = {
  types: [
    'Creature', 'Instant', 'Sorcery', 'Artifact', 'Enchantment', 'Land', 'Planeswalker', 'Battle', 'Legendary', 'Basic',
    'Snow', 'Tribal', 'Kindred', 'Goblin', 'Elf', 'Wizard', 'Dragon', 'Zombie', 'Vampire', 'Human', 'Equipment', 'Aura',
    'Vehicle', 'Saga', 'Sliver', 'Faerie', 'Sorcery', 'Angel', 'Merfolk',
  ],
  keywords: [
    'Flying', 'Trample', 'First strike', 'Double strike', 'Deathtouch', 'Lifelink', 'Haste', 'Vigilance', 'Hexproof',
    'Indestructible', 'Flash', 'Ward', 'Menace', 'Reach', 'Cycling', 'Flashback', 'Landfall', 'Scry', 'Proliferate',
    'Sacrifice', 'Destroy', 'Exile', 'Partner', 'Storm', 'Convoke',
  ],
  sets: [
    { code: 'mh3', name: 'Modern Horizons 3' },
    { code: 'dmu', name: 'Dominaria United' },
    { code: 'ltr', name: 'The Lord of the Rings: Tales of Middle-earth' },
    { code: 'one', name: 'Phyrexia: All Will Be One' },
    { code: 'znr', name: 'Zendikar Rising' },
    { code: 'isd', name: 'Innistrad' },
    { code: 'nph', name: 'New Phyrexia' },
  ],
};

const q = (s: string) => convertQuery(s, catalogs)?.query ?? null;

describe('negation', () => {
  it.each([
    ['nonlegendary creatures', '-t:legendary t:creature'],
    ['non-legendary creatures', '-t:legendary t:creature'],
    ['creatures without flying', 't:creature -kw:flying'],
    ['noncreature artifacts', '-t:creature t:artifact'],
    ['red creatures that are not goblins', 'c:r t:creature -t:goblin'],
    ['black removal not legal in modern', 'c:b otag:removal -f:modern'],
    ['mono red goblins with blue', 'c=r t:goblin c:u'],
    ['without o:draw red creatures', '-o:draw c:r t:creature'],
    ['exactly golgari creatures and red', 'c=golgari t:creature c:r'],
    ['mono goblins red', 't:goblin c:r'],
    ['looking for 3 power creatures', 'pow=3 t:creature'],
    ['cards from new phyrexia', 's:nph'],
    ['new goblins', `year>=${new Date().getFullYear() - 1} t:goblin`],
    ['between 1 and 5 dollars', 'usd>=1 usd<=5'],
    ['edh black creatures without red', 'f:commander ci<=b t:creature -ci>=r'],
    ['o:"draw a card" black', 'o:"draw a card" c:b'],
    ['t:"legendary creature" goblins', 't:"legendary creature" t:goblin'],
    ['nonbasic lands', '-t:basic t:land'],
  ])('%s → %s', (input, expected) => expect(q(input)).toBe(expected));
});

describe('either/or', () => {
  it.each([
    ['red goblins or elves', 'c:r (t:goblin or t:elf)'],
    ['instants and sorceries', '(t:instant or t:sorcery)'],
    ['blue instants or sorceries that draw', 'c:u (t:instant or t:sorcery) otag:draw'],
    ['rare or mythic dragons', '(r:rare or r:mythic) t:dragon'],
    ['artifacts, enchantments and lands', '(t:artifact or t:enchantment or t:land)'],
  ])('%s → %s', (input, expected) => expect(q(input)).toBe(expected));
});

describe('colors', () => {
  it.each([
    ['black and green creatures', 'c:bg t:creature'],
    ['black-green creatures', 'c:bg t:creature'],
    ['mono red creatures', 'c=r t:creature'],
    ['mono-blue instants', 'c=u t:instant'],
    ['colorless artifacts', 'c=c t:artifact'],
    ['multicolored legends', 'c:m t:legendary'],
    ['three color creatures', 'c=3 t:creature'],
    ['5c commanders', 'c=5 is:commander'],
    ['izzet spells', 'ci<=izzet'],
    ['exactly white and blue cards', 'c=wu'],
    ['red or green dragons', '(c:r or c:g) t:dragon'],
    ['black and green ramp for commander', 'ci<=bg otag:ramp f:commander'],
  ])('%s → %s', (input, expected) => expect(q(input)).toBe(expected));
});

describe('power, toughness and mana value', () => {
  it.each([
    ['creatures with 5 power', 't:creature pow=5'],
    ['creatures with power 5 or more', 't:creature pow>=5'],
    ['creatures with at least 4 toughness', 't:creature tou>=4'],
    ['5+ power creatures', 'pow>=5 t:creature'],
    ['creatures with power greater than 3', 't:creature pow>3'],
    ['creatures with power greater than toughness', 't:creature pow>tou'],
    ['3/3 creatures', 'pow=3 tou=3 t:creature'],
    ['2/2s for 2', 'pow=2 tou=2 mv=2'],
    ['planeswalkers with 5 loyalty', 't:planeswalker loy=5'],
    ['one drops', 'mv=1'],
    ['two-drop creatures', 'mv=2 t:creature'],
    ['3 drops', 'mv=3'],
    ['cmc 2 or less', 'mv<=2'],
    ['mana value at most 3', 'mv<=3'],
    ['spells that cost 1', 'mv=1'],
    ['4 or more mana', 'mv>=4'],
    ['free spells', 'mv=0'],
    ['six mana dragons', 'mv=6 t:dragon'],
  ])('%s → %s', (input, expected) => expect(q(input)).toBe(expected));
});

describe('prices', () => {
  it.each([
    ['dragons under $5', 't:dragon usd<5'],
    ['elves over $10', 't:elf usd>10'],
    ['goblins between $1 and $3', 't:goblin usd>=1 usd<=3'],
    ['rares $2 or less', 'r:rare usd<=2'],
    ['removal under 50 cents', 'otag:removal usd<0.5'],
    ['lands less than a dollar', 't:land usd<1'],
    ['ramp up to 3 dollars', 'otag:ramp usd<=3'],
    ['expensive lands', 'usd>20 t:land'],
  ])('%s → %s', (input, expected) => expect(q(input)).toBe(expected));
});

describe('formats and legality', () => {
  it.each([
    ['modern legal burn', 'f:modern otag:burn'],
    ['banned in commander', 'banned:commander'],
    ['restricted in vintage', 'restricted:vintage'],
    ['pauper commander creatures', 'f:paupercommander t:creature'],
    ['pdh removal', 'f:paupercommander otag:removal'],
    ['edh tutors', 'f:commander otag:tutor'],
    ['old school artifacts', 'f:oldschool t:artifact'],
  ])('%s → %s', (input, expected) => expect(q(input)).toBe(expected));
});

describe('Function Tags', () => {
  it.each([
    ['green mana dorks', 'c:g otag:mana-dork'],
    ['mana rocks', 'otag:mana-rock'],
    ['white wraths', 'c:w otag:board-wipe'],
    ['one sided board wipes', 'otag:sweeper-one-sided'],
    ['card draw engines', 'otag:draw-engine'],
    ['sac outlets', 'otag:sacrifice-outlet'],
    ['blue looters', 'c:u otag:loot'],
    ['black edicts', 'c:b otag:edict'],
    ['artifact removal', 'otag:artifact-removal'],
    ['graveyard hate', 'otag:graveyard-hate'],
    ['extra turn spells', 'otag:extra-turn'],
    ['steal effects', 'otag:theft'],
    ['hate bears', 'otag:hatebear'],
    ['alternate win conditions', 'otag:alternate-win-condition'],
    ['cards that make tokens', 'o:/create[^.]*token/'],
    ['treasure makers', 'o:/create[^.]*treasure/'],
    ['+1/+1 counters', 'o:"+1/+1 counter"'],
    ['uncounterable creatures', `o:"can't be countered" t:creature`],
  ])('%s → %s', (input, expected) => expect(q(input)).toBe(expected));
});

describe('card properties and lands', () => {
  it.each([
    ['fetch lands', 'is:fetchland'],
    ['shocklands', 'is:shockland'],
    ['triomes', 'is:triome'],
    ['man lands', 'is:manland'],
    ['dual lands', 'is:dual'],
    ['basic lands', 't:basic t:land'],
    ['split cards', 'is:split'],
    ['double faced cards', 'is:dfc'],
    ['modal double faced lands', 'is:mdfc t:land'],
    ['reserved list artifacts', 'is:reserved t:artifact'],
    ['full art lands', 'is:fullart t:land'],
    ['borderless planeswalkers', 'border:borderless t:planeswalker'],
    ['old border dragons', 'frame:old t:dragon'],
    ['etb creatures', 'is:etb t:creature'],
    ['game changers', 'is:gamechanger'],
    ['legendary creatures that can be your commander', 't:legendary t:creature is:commander'],
    ['vanilla creatures', 'is:vanilla t:creature'],
    ['flyers', 'kw:flying'],
    ['creatures with double strike', 't:creature kw:"double strike"'],
    ['landfall creatures', 'kw:landfall t:creature'],
    ['equipment', 't:equipment'],
    ['auras', 't:aura'],
  ])('%s → %s', (input, expected) => expect(q(input)).toBe(expected));
});

describe('sets, years and artists', () => {
  it.each([
    ['dragons from modern horizons 3', 't:dragon s:mh3'],
    ['zendikar rising lands', 's:znr t:land'],
    ['mh3 elves', 's:mh3 t:elf'],
    ['innistrad zombies', 's:isd t:zombie'],
    ['cards printed before 2003', 'year<2003'],
    ['creatures from 2019', 't:creature year=2019'],
    ['lands released after 2020', 't:land year>2020'],
    ['art by Rebecca Guay', 'a:"Rebecca Guay"'],
    ['elves illustrated by Seb McKinnon', 't:elf a:"Seb McKinnon"'],
  ])('%s → %s', (input, expected) => expect(q(input)).toBe(expected));
});

describe('whole requests', () => {
  it.each([
    ['cheap green creatures that make tokens', 'usd<1 c:g t:creature o:/create[^.]*token/'],
    ['nonlegendary black creatures with deathtouch under 3 mana', '-t:legendary c:b t:creature kw:deathtouch mv<3'],
    ['blue or black instants that counter spells for modern', '(c:u or c:b) t:instant otag:counterspell f:modern'],
    ['mono green 2 drops with reach', 'c=g mv=2 kw:reach'],
    ['white creatures with flying and lifelink power 3 or less', 'c:w t:creature kw:flying kw:lifelink pow<=3'],
    ['commander staples golgari ramp under $5', 'f:commander staples ci<=golgari otag:ramp usd<5'],
  ])('%s → %s', (input, expected) => expect(q(input)).toBe(expected));

  it('still leaves plain card names alone', () => {
    expect(q('lightning bolt')).toBeNull();
    expect(q('sol ring')).toBeNull();
  });
});

describe('typing hints', () => {
  it('suggests negated forms', () => {
    expect(wordHints('nonlegendary', catalogs).map((t) => t.syntax)).toContain('-t:legendary');
  });
  it('completes new vocabulary', () => {
    expect(wordHints('fetchl', catalogs).map((t) => t.syntax)).toEqual(['is:fetchland']);
  });
});
