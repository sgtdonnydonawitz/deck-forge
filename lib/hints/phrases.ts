import type { Catalogs } from './engine';
import {
  COLOR_GROUPS,
  COLOR_LETTERS,
  GENERIC_ACTIONS,
  NUMBER_WORDS,
  RARITIES,
  formatOf,
  lookup,
  singleWords,
  type Kind,
} from './vocabulary';

/**
 * Drafted Query: turns a plain-English request into Query syntax.
 * "cheap black removal legal in pauper" → `usd<1 c:b otag:removal f:pauper`.
 * Words it doesn't recognise are kept and reported, never guessed.
 */

export interface Translation {
  syntax: string;
  explain: string;
}

export interface Conversion {
  query: string;
  /** The same request with unrecognised words searched in rules text, when there are any. */
  textQuery: string | null;
  understood: string[];
  /** Words kept as-is; Scryfall searches them in card names. */
  kept: string[];
}

// ---------------------------------------------------------------- single phrases

const IRREGULAR_PLURALS: Record<string, string> = {
  elves: 'elf', dwarves: 'dwarf', wolves: 'wolf', mice: 'mouse', fungi: 'fungus', sphinxes: 'sphinx', allies: 'ally',
  faeries: 'faerie', fairies: 'faerie', pegasi: 'pegasus', octopi: 'octopus', sorceries: 'sorcery', werewolves: 'werewolf',
  thieves: 'thief', halflings: 'halfling', foxes: 'fox', oxen: 'ox', djinni: 'djinn', homunculi: 'homunculus',
  cyclopes: 'cyclops', leeches: 'leech', witches: 'witch', mercenaries: 'mercenary', equipments: 'equipment',
};

/** Possible singular forms of a word ("zombies" → zombie, "sorceries" → sorcery). */
function singularsOf(w: string): string[] {
  if (IRREGULAR_PLURALS[w]) return [IRREGULAR_PLURALS[w]!];
  const out: string[] = [];
  if (w.endsWith('ies') && w.length > 4) out.push(w.slice(0, -3) + 'y');
  if (/(ches|shes|xes|sses)$/.test(w)) out.push(w.slice(0, -2));
  if (w.endsWith('s') && !w.endsWith('ss') && w.length > 3) out.push(w.slice(0, -1));
  return out;
}

interface Hit extends Translation {
  kind: Kind;
}

/** A plain word or phrase → its translations, best first. */
export function translatePhrase(phrase: string, catalogs: Catalogs, commanderContext = false): Translation[] {
  return hits(phrase.toLowerCase().trim(), catalogs, commanderContext).map(({ syntax, explain }) => ({ syntax, explain }));
}

function hits(p: string, catalogs: Catalogs, commander: boolean): Hit[] {
  const out: Hit[] = [];
  const push = (h: Hit) => {
    if (!out.some((o) => o.syntax === h.syntax)) out.push(h);
  };

  const color = COLOR_LETTERS[p];
  if (color) {
    const own: Hit = { syntax: `c:${color}`, explain: `${p} cards`, kind: 'color' };
    const id: Hit = { syntax: `ci<=${color}`, explain: `fits a ${p} commander deck`, kind: 'color' };
    for (const h of commander ? [id, own] : [own, id]) push(h);
  }
  const group = COLOR_GROUPS[p];
  if (group) {
    push({ syntax: `ci<=${p}`, explain: `fits a ${p} (${group.toUpperCase()}) commander deck`, kind: 'color' });
    push({ syntax: `c=${p}`, explain: `exactly ${group.toUpperCase()}`, kind: 'color' });
  }
  if (p === 'colorless' || p === 'colourless') push({ syntax: 'c=c', explain: 'colorless cards', kind: 'color' });
  if (['multicolor', 'multicolored', 'multicolour', 'multicoloured', 'gold', 'multi colored', 'multi color'].includes(p)) {
    push({ syntax: 'c:m', explain: 'two or more colors', kind: 'color' });
  }

  const term = lookup(p);
  if (term) push(term);

  const forms = [p, ...singularsOf(p)];
  const type = catalogs.types.find((t) => forms.includes(t.toLowerCase()));
  if (type) push({ syntax: `t:${quoteValue(type.toLowerCase())}`, explain: `type: ${type}`, kind: 'type' });

  const kw = catalogs.keywords.find((k) => {
    const l = k.toLowerCase();
    return forms.includes(l) && !GENERIC_ACTIONS.has(l);
  });
  if (kw) push({ syntax: `kw:${quoteValue(kw.toLowerCase())}`, explain: `keyword: ${kw}`, kind: 'keyword' });

  const format = formatOf(p);
  if (format) push({ syntax: `f:${format}`, explain: `legal in ${format}`, kind: 'format' });
  const rarity = RARITIES[p];
  if (rarity) push({ syntax: `r:${rarity}`, explain: `${rarity} rarity`, kind: 'rarity' });

  const set = setByName(p, catalogs);
  if (set) push({ syntax: `s:${set.code}`, explain: set.name, kind: 'other' });
  return out;
}

function quoteValue(v: string): string {
  return /\s/.test(v) ? `"${v}"` : v;
}

const setNameIndex = new WeakMap<Catalogs['sets'], Map<string, { code: string; name: string }>>();
function setByName(p: string, catalogs: Catalogs) {
  let index = setNameIndex.get(catalogs.sets);
  if (!index) {
    index = new Map();
    for (const s of catalogs.sets) {
      const key = normalise(s.name);
      if (!index.has(key)) index.set(key, s);
      const short = key.replace(/\s+(edition|set)$/, '');
      if (!index.has(short)) index.set(short, s);
      // Set codes with a digit ("mh3", "m21") are distinctive enough to accept bare.
      if (/\d/.test(s.code) && !index.has(s.code)) index.set(s.code, s);
    }
    setNameIndex.set(catalogs.sets, index);
  }
  const key = normalise(p);
  const hit = index.get(key);
  // A single plain word must be a distinctive set name, not a common word.
  if (hit && !/\s/.test(key) && !/\d/.test(key) && key.length < 6) return undefined;
  return hit;
}

function normalise(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[:'’,.!?]/g, '')
    .replace(/[-/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Hints for a plain word being typed: exact or prefix (3+ letters) matches. */
export function wordHints(word: string, catalogs: Catalogs): Translation[] {
  const w = word.toLowerCase();
  const exact = translatePhrase(w, catalogs);
  if (exact.length || w.length < 3) return exact;
  const negated = w.match(/^non-?(.{3,})$/);
  if (negated) {
    const inner = translatePhrase(negated[1]!, catalogs);
    if (inner.length) return inner.map((t) => ({ syntax: `-${t.syntax}`, explain: `not ${t.explain}` }));
  }
  const vocab = [
    ...Object.keys(COLOR_LETTERS),
    ...Object.keys(COLOR_GROUPS),
    ...singleWords(),
    ...catalogs.types.map((t) => t.toLowerCase()),
    ...catalogs.keywords.map((k) => k.toLowerCase()).filter((k) => !k.includes(' ') && !GENERIC_ACTIONS.has(k)),
  ];
  const match = vocab.filter((v) => v.startsWith(w)).sort((a, b) => a.length - b.length)[0];
  return match ? translatePhrase(match, catalogs) : [];
}

// ---------------------------------------------------------------- whole requests

/** One term of the output, before grouping. */
interface Out {
  syntax: string;
  kind: Kind | 'kept' | 'stat' | 'artist';
  /** Unrecognised word(s). */
  kept?: boolean;
  /** Joined to the previous term with "or". */
  or?: boolean;
  /** Color letters, for merging adjacent colors. */
  colors?: string;
  mono?: boolean;
  negated?: boolean;
}

type Match = { out: Out; end: number } | null;

/** Words that carry no meaning in a search request. */
const FILLER = new Set([
  'a', 'an', 'the', 'with', 'that', 'in', 'for', 'of', 'to', 'my', 'cards', 'card', 'which', 'some', 'deck', 'decks',
  'is', 'are', 'can', 'any', 'good', 'best', 'show', 'me', 'find', 'all', 'spells', 'spell', 'their', 'its', 'it',
  'they', 'them', 'has', 'have', 'having', 'who', 'whose', 'text', 'i', 'want', 'need', 'looking', 'look', 'search',
  'please', 'something', 'things', 'stuff', 'options', 'from', 'on', 'at', 'by', 'also', 'just', 'like', 'type', 'types',
  'colored', 'coloured', 'color', 'colour', 'printed', 'released', 'legal', 'playable', 'usable', 'valid', 'allowed',
  'cost', 'costs', 'costing', 'mana', 'value', 'effect', 'effects', 'ones', 'gives', 'give', 'get', 'gets', 'very',
  'really', 'super', 'pretty', 'great', 'strong', 'run', 'build', 'building', 'around', 'payoff', 'payoffs', 'synergy',
  'synergies', 'theme', 'themed', 'what', 'are', 'there', 'do', 'does', 'will', 'would', 'should', 'could', 'up',
  'into', 'out', 'about', 'other', 'than', 'then', 'when', 'whenever', 'if', 'as', 'be', 'was', 'were', 'been', 'being',
  'this', 'these', 'those', 'cheaply', 'card?', 'version', 'versions', 'printing', 'printings', 'kind', 'kinds',
]);

const NEGATORS = new Set(['not', 'no', 'non', 'without', 'except', 'excluding', 'lacking', "isn't", "aren't", "doesn't", "don't"]);

const STAT_WORDS: Record<string, 'pow' | 'tou' | 'loy' | 'mv'> = {
  power: 'pow', pow: 'pow', attack: 'pow', strength: 'pow',
  toughness: 'tou', tough: 'tou', tou: 'tou', defense: 'tou', defence: 'tou', health: 'tou',
  loyalty: 'loy', loy: 'loy',
  mana: 'mv', cmc: 'mv', mv: 'mv', 'mana value': 'mv', 'mana cost': 'mv', 'converted mana cost': 'mv',
  drop: 'mv', drops: 'mv', cost: 'mv', costs: 'mv', costing: 'mv', 'mana cost of': 'mv',
};

const LESS = ['less', 'fewer', 'lower', 'below', 'under', 'smaller', 'cheaper'];
const MORE = ['more', 'greater', 'higher', 'above', 'over', 'bigger', 'larger'];

interface Token {
  raw: string;
  w: string;
}

/** Split a request into lowercase tokens, keeping the original spelling for name searches. */
function tokenize(query: string): Token[] {
  const out: Token[] = [];
  // Syntax with a quoted value (o:"draw a card", -"exact") stays one token.
  for (const m of query.match(/-?[a-z]+(?:<=|>=|!=|[:=<>])"[^"]*"?|-"[^"]*"?|"[^"]*"?|[,;]|[^\s,;]+/gi) ?? []) {
    if (m === ',' || m === ';') {
      out.push({ raw: m, w: ',' });
      continue;
    }
    if (m.startsWith('"')) {
      out.push({ raw: m, w: m.toLowerCase() });
      continue;
    }
    const raw = m.replace(/[.?!:]+$/, '');
    if (!raw) continue;
    const lower = raw.toLowerCase().replace(/’/g, "'");
    if (/^[+-]\d+\/[+-]\d+s?$/.test(lower)) {
      // +1/+1 → "+1" "+1"
      const [a, b] = lower.replace(/s$/, '').split('/');
      out.push({ raw: a!, w: a! }, { raw: b!, w: b! });
      continue;
    }
    // Keep syntax, power/toughness, prices and numbers whole.
    if (isSyntax(raw) || /^\d+\/\d+s?$/.test(lower) || /^\$?\d/.test(lower)) {
      const drop = lower.match(/^(\d+)-?(drops?)$/);
      if (drop) out.push({ raw: drop[1]!, w: drop[1]! }, { raw: drop[2]!, w: drop[2]! });
      else out.push({ raw, w: lower });
      continue;
    }
    const parts = lower.split(/(?<=\w)[-/](?=\w)/);
    const rawParts = raw.split(/(?<=\w)[-/](?=\w)/);
    parts.forEach((p, i) => {
      const r = rawParts[i] ?? p;
      // "nonlegendary" → "non" "legendary" (but not "none", "nonsense"-like real words in the vocabulary).
      const non = p.match(/^non(?!e)(.{3,})$/);
      if (non && !lookup(p)) out.push({ raw: 'non', w: 'non' }, { raw: r.slice(3), w: non[1]! });
      else out.push({ raw: r, w: p });
    });
  }
  return out;
}

/** Is this token already Scryfall syntax (keyword, negated, grouped)? */
function isSyntax(token: string): boolean {
  if (/^-?[a-z]+(<=|>=|!=|:|=|<|>)\S/i.test(token)) return true;
  if (/^[!(]/.test(token) && token.length > 1) return true;
  if (/^-[a-z("]/i.test(token)) return true;
  return /^\)/.test(token);
}

function num(w: string | undefined): number | null {
  if (w === undefined) return null;
  if (/^\d+$/.test(w)) return Number(w);
  return NUMBER_WORDS[w] ?? null;
}

/**
 * Convert a whole plain-English request into a Query. Returns null when nothing
 * in it is recognisable (e.g. a card name).
 */
export function convertQuery(query: string, catalogs: Catalogs): Conversion | null {
  const tokens = tokenize(query);
  const L = tokens.map((t) => t.w);
  const commander = L.some((w) => ['commander', 'edh', 'cedh', 'cmdr', 'identity'].includes(w));
  const out: Out[] = [];
  const understood: string[] = [];
  const kept: string[] = [];
  let negate = false;
  let orNext = false;
  let andNext = false;
  /** "mono"/"exactly" applies to the next color only. */
  let mono = false;

  const emit = (o: Out, from: number, to: number) => {
    if (negate) {
      o.negated = true;
      o.syntax = /\s/.test(o.syntax) && !/^\w+:"/.test(o.syntax) ? `-(${o.syntax})` : `-${o.syntax}`;
      negate = false;
    }
    const prev = out[out.length - 1];
    if (orNext && prev) o.or = true;
    // "instants and sorceries", "goblins and elves": no card is both, so it means either.
    if (andNext && prev && prev.kind === 'type' && o.kind === 'type' && !prev.negated && !o.negated) o.or = true;
    // "mono"/"exactly" belongs to the term right after it, whatever that is.
    if (mono) {
      if (o.colors) o.mono = true;
      mono = false;
    }
    orNext = false;
    andNext = false;
    out.push(o);
    understood.push(tokens.slice(from, to + 1).map((t) => t.raw).join(' '));
  };

  for (let i = 0; i < tokens.length; i++) {
    const { raw } = tokens[i]!;
    const w = L[i]!;
    const next = L[i + 1];

    if (raw.startsWith('"')) {
      // A quoted phrase in a plain-English request is almost always rules text.
      const phrase = raw.replace(/^"|"$/g, '');
      if (phrase) emit({ syntax: `o:"${phrase}"`, kind: 'text' }, i, i);
      continue;
    }
    if (isSyntax(raw)) {
      const negated = negate && !raw.startsWith('-');
      out.push({ syntax: negated ? `-${raw}` : raw, kind: 'other', or: orNext || undefined, negated: negated || undefined });
      orNext = false;
      negate = false;
      continue;
    }
    if (w === 'or' || w === 'either') {
      if (w === 'or' && out.length) orNext = true;
      continue;
    }
    if (w === 'and' || w === '&' || w === 'plus' || w === 'both' || w === ',') {
      andNext = w !== 'both';
      continue;
    }
    if (NEGATORS.has(w) || (w === 'but' && NEGATORS.has(next ?? ''))) {
      if (w !== 'but') negate = true;
      continue;
    }
    if (['mono', 'monocolor', 'monocolored', 'monocolour', 'monocoloured'].includes(w) || (w === 'only' && COLOR_LETTERS[next ?? ''])) {
      mono = true;
      continue;
    }
    if (w === 'exactly' && (COLOR_LETTERS[next ?? ''] || COLOR_GROUPS[next ?? ''])) {
      mono = true;
      continue;
    }

    const m = matchAt(i);
    if (m) {
      emit(m.out, i, m.end);
      i = m.end;
      continue;
    }
    if (FILLER.has(w)) continue;
    // Anything else is kept for a name (or rules text) search.
    out.push({ syntax: raw, kind: 'kept', kept: true, or: orNext || undefined, negated: negate || undefined });
    orNext = false;
    negate = false;
    kept.push(raw);
  }

  if (understood.length === 0) return null;
  const terms = mergeColors(out, commander);
  const converted = render(terms, false);
  const textQuery = kept.length ? render(terms, true) : null;
  return { query: converted, textQuery, understood, kept };

  /** Try every pattern at token i. */
  function matchAt(i: number): Match {
    return textPhrase(i) ?? costSymbol(i) ?? price(i) ?? stat(i) ?? colorCount(i) ?? year(i) ?? artist(i) ?? legality(i) ?? vocabulary(i);
  }

  // "with sacrifice in their text", "that says draw a card", "mentions treasure"
  function textPhrase(i: number): Match {
    const w = L[i]!;
    const verbs = ['says', 'say', 'saying', 'mentions', 'mention', 'mentioning', 'reads', 'read', 'containing', 'contains', 'reading'];
    if (verbs.includes(w) || (w === 'that' && verbs.includes(L[i + 1] ?? ''))) {
      let start = w === 'that' ? i + 2 : i + 1;
      if (L[start] === 'the' && /^words?$/.test(L[start + 1] ?? '')) start += 2;
      for (let k = start; k < tokens.length; k++) {
        const end = textSuffixEnd(k);
        if (end !== -1) return start < k ? { out: oracle(start, k - 1), end } : null;
      }
      const end = tokens.length - 1;
      return start <= end ? { out: oracle(start, end), end } : null;
    }
    const intros = ['with', 'has', 'have', 'having', 'that'];
    const intro = intros.includes(w);
    let j = intro ? i + 1 : i;
    while (intro && intros.includes(L[j] ?? '')) j++;
    if (L[j] === 'the' && /^words?$/.test(L[j + 1] ?? '')) j += 2;
    const limit = intro ? j + 6 : j + 1;
    for (let k = j + 1; k <= limit && k <= tokens.length; k++) {
      const end = textSuffixEnd(k);
      if (end !== -1) return { out: oracle(j, k - 1), end };
    }
    return null;
  }

  /** "in (its|their|the) (rules|oracle) text" starting at k → index of "text". */
  function textSuffixEnd(k: number): number {
    if (L[k] !== 'in' && L[k] !== 'on') return -1;
    k++;
    if (['its', 'their', 'the', 'his', 'her'].includes(L[k] ?? '')) k++;
    if (['rules', 'oracle', 'card'].includes(L[k] ?? '')) k++;
    return ['text', 'box', 'textbox'].includes(L[k] ?? '') ? k : -1;
  }

  function oracle(from: number, to: number): Out {
    const phrase = tokens
      .slice(from, to + 1)
      .map((t) => t.raw)
      .join(' ')
      .replace(/"/g, '');
    return { syntax: /\s/.test(phrase) ? `o:"${phrase}"` : `o:${phrase}`, kind: 'text' };
  }

  // "x in their cost", "costs x", "x spells", "snow mana in its cost"
  function costSymbol(i: number): Match {
    const symbols: Record<string, string> = { x: 'm:x', '{x}': 'm:x', snow: 'm:s' };
    const w = L[i]!;
    const sym = symbols[w];
    if (sym) {
      for (let k = i + 1; k <= i + 4 && k < tokens.length; k++) {
        if (/^(cost|costs|spells?|mana)$/.test(L[k]!)) return { out: { syntax: sym, kind: 'other' }, end: k };
        if (!['in', 'its', 'their', 'the', 'mana', 'casting'].includes(L[k]!)) break;
      }
      if (w === '{x}') return { out: { syntax: sym, kind: 'other' }, end: i };
    }
    if (['cost', 'costs', 'costing'].includes(w) && symbols[L[i + 1] ?? '']) {
      return { out: { syntax: symbols[L[i + 1]!]!, kind: 'other' }, end: i + 1 };
    }
    return null;
  }

  // "under $2", "less than 5 dollars", "$2 or less", "between $1 and $5", "under 50 cents", "over $10"
  function price(i: number): Match {
    const amount = (k: number): { v: number; end: number; explicit: boolean } | null => {
      const t = L[k];
      if (!t) return null;
      const m = t.match(/^\$(\d+(?:\.\d+)?)$/) ?? t.match(/^(\d+(?:\.\d+)?)\$$/);
      if (m) return { v: Number(m[1]), end: k, explicit: true };
      if ((t === 'a' || t === 'one') && /^(dollar|buck)s?$/.test(L[k + 1] ?? '')) return { v: 1, end: k + 1, explicit: true };
      const n = num(t) ?? (/^\d+\.\d+$/.test(t) ? Number(t) : null);
      if (n !== null) {
        if (/^(dollar|buck|usd)s?$/.test(L[k + 1] ?? '')) return { v: n, end: k + 1, explicit: true };
        if (/^cents?$/.test(L[k + 1] ?? '')) return { v: n / 100, end: k + 1, explicit: true };
      }
      return null;
    };
    const w = L[i]!;
    if (w === 'between') {
      // "between 1 and 5 dollars": the first number takes its unit from the second.
      const bare = (k: number) => {
        const n = num(L[k]) ?? (/^\d+\.\d+$/.test(L[k] ?? '') ? Number(L[k]) : null);
        return n === null ? null : { v: n, end: k, explicit: false };
      };
      const a = amount(i + 1) ?? bare(i + 1);
      if (a && (L[a.end + 1] === 'and' || L[a.end + 1] === 'to')) {
        const b = amount(a.end + 2);
        if (b) return { out: { syntax: `usd>=${a.v} usd<=${b.v}`, kind: 'price' }, end: b.end };
      }
      return null;
    }
    let k = i;
    let op: string | null = null;
    if (['under', 'below', 'cheaper', 'max', 'maximum'].includes(w)) op = '<';
    else if (w === 'less' || w === 'fewer') op = '<';
    else if (['over', 'above', 'pricier'].includes(w)) op = '>';
    else if (w === 'more' || w === 'greater') op = '>';
    else if (w === 'up' && L[i + 1] === 'to') {
      op = '<=';
      k++;
    } else if (w === 'at' && (L[i + 1] === 'most' || L[i + 1] === 'least')) {
      op = L[i + 1] === 'most' ? '<=' : '>=';
      k++;
    }
    if (op) {
      if (L[k + 1] === 'than') k++;
      const a = amount(k + 1);
      return a ? { out: { syntax: `usd${op}${a.v}`, kind: 'price' }, end: a.end } : null;
    }
    const a = amount(i);
    if (a) {
      const after = L[a.end + 1];
      const dir = L[a.end + 2];
      if ((after === 'or' || after === 'and') && dir) {
        if (LESS.includes(dir)) return { out: { syntax: `usd<=${a.v}`, kind: 'price' }, end: a.end + 2 };
        if (MORE.includes(dir) || dir === 'up') return { out: { syntax: `usd>=${a.v}`, kind: 'price' }, end: a.end + 2 };
      }
      if (a.explicit) return { out: { syntax: `usd<=${a.v}`, kind: 'price' }, end: a.end };
    }
    return null;
  }

  // Power, toughness, loyalty and mana value in all their phrasings.
  function stat(i: number): Match {
    const w = L[i]!;
    const pt = w.match(/^(\d+)\/(\d+)s?$/);
    if (pt) return { out: { syntax: `pow=${pt[1]} tou=${pt[2]}`, kind: 'stat' }, end: i };
    const cross = (a: 'pow' | 'tou', b: 'pow' | 'tou') =>
      STAT_WORDS[w] === a && MORE.includes(L[i + 1] ?? '') && L[i + 2] === 'than' && STAT_WORDS[L[i + 3] ?? ''] === b;
    if (cross('pow', 'tou')) return { out: { syntax: 'pow>tou', kind: 'stat' }, end: i + 3 };
    if (cross('tou', 'pow')) return { out: { syntax: 'tou>pow', kind: 'stat' }, end: i + 3 };
    // "2/2 for 2", "a 3/3 for 3": only straight after a power/toughness, so that
    // "looking for 3 power creatures" keeps its own meaning.
    const afterPT = /^pow=\d+ tou=\d+$/.test(out[out.length - 1]?.syntax ?? '');
    if (w === 'for' && afterPT && num(L[i + 1]) !== null && !/^(dollar|buck|cent)s?$/.test(L[i + 2] ?? '')) {
      return { out: { syntax: `mv=${num(L[i + 1])}`, kind: 'stat' }, end: i + 1 };
    }
    if ((w === 'free' || w === 'zero') && /^(spells?|mana|cost|costs)$/.test(L[i + 1] ?? '')) {
      return { out: { syntax: 'mv=0', kind: 'stat' }, end: i + 1 };
    }

    const statAt = (k: number): { s: string; end: number } | null => {
      for (const n of [3, 2, 1]) {
        const phrase = L.slice(k, k + n).join(' ');
        if (L.slice(k, k + n).length === n && STAT_WORDS[phrase]) return { s: STAT_WORDS[phrase]!, end: k + n - 1 };
      }
      return null;
    };
    const tail = (k: number): { op: string; end: number } | null => {
      const a = L[k];
      const b = L[k + 1];
      if ((a === 'or' || a === 'and') && b) {
        if (LESS.includes(b) || b === 'below') return { op: '<=', end: k + 1 };
        if (MORE.includes(b) || b === 'up') return { op: '>=', end: k + 1 };
      }
      if (a === 'max' || a === 'maximum') return { op: '<=', end: k };
      if (a === 'min' || a === 'minimum') return { op: '>=', end: k };
      return null;
    };
    const comparator = (k: number): { op: string; end: number } | null => {
      const a = L[k];
      const b = L[k + 1];
      if (a === 'at' && b === 'least') return { op: '>=', end: k + 1 };
      if (a === 'at' && b === 'most') return { op: '<=', end: k + 1 };
      if (a === 'up' && b === 'to') return { op: '<=', end: k + 1 };
      if ((LESS.includes(a ?? '') || MORE.includes(a ?? '')) && b === 'than') return { op: LESS.includes(a!) ? '<' : '>', end: k + 1 };
      if (a === 'under' || a === 'below') return { op: '<', end: k };
      if (a === 'over' || a === 'above') return { op: '>', end: k };
      if (['of', 'is', 'equal', 'exactly', 'equals'].includes(a ?? '')) return { op: '=', end: b === 'to' ? k + 1 : k };
      if (a === 'max' || a === 'maximum') return { op: '<=', end: k };
      if (a === 'min' || a === 'minimum') return { op: '>=', end: k };
      return null;
    };
    const result = (s: string, op: string, n: number, end: number): Match => ({ out: { syntax: `${s}${op}${n}`, kind: 'stat' }, end });

    // [comparator] N[+] stat [tail]: "3 power", "at least 4 toughness", "5+ power", "3 mana or less", "2 drops"
    {
      let k = i;
      const cmp = comparator(k);
      if (cmp && cmp.op !== '=') k = cmp.end + 1;
      const t0 = L[k] ?? '';
      const plus = t0.match(/^(\d+)\+$/);
      const n = plus ? Number(plus[1]) : num(t0);
      if (n !== null && (!cmp || cmp.op !== '=' || k === i)) {
        const st = statAt(k + 1);
        if (st) {
          const t = tail(st.end + 1);
          const op = plus ? '>=' : t ? t.op : cmp && cmp.op !== '=' ? cmp.op : '=';
          return result(st.s, op, n, t ? t.end : st.end);
        }
        const t = tail(k + 1);
        if (t) {
          const st2 = statAt(t.end + 1);
          if (st2) return result(st2.s, t.op, n, st2.end);
        }
      }
    }
    // stat [comparator] N [tail]: "power 3", "cmc 2 or less", "toughness at least 5", "power of 4", "costs 3"
    {
      const st = statAt(i);
      if (st) {
        let k = st.end + 1;
        const cmp = comparator(k);
        if (cmp) k = cmp.end + 1;
        const t0 = L[k] ?? '';
        const plus = t0.match(/^(\d+)\+$/);
        const n = plus ? Number(plus[1]) : num(t0);
        if (n !== null && !(t0 !== '' && /^(dollar|buck|cent)s?$/.test(L[k + 1] ?? ''))) {
          const t = tail(k + 1);
          const op = plus ? '>=' : t ? t.op : cmp ? cmp.op : '=';
          return result(st.s, op, n, t ? t.end : k);
        }
      }
    }
    return null;
  }

  // "two colors", "3 color", "four-color", "5c", "rainbow"
  function colorCount(i: number): Match {
    const w = L[i]!;
    const key = commander ? 'ci' : 'c';
    const c = w.match(/^([1-5])c$/);
    if (c) return { out: { syntax: `${key}=${c[1]}`, kind: 'color' }, end: i };
    if (w === 'rainbow' || w === 'wubrg') return { out: { syntax: `${key}=5`, kind: 'color' }, end: i };
    const n = num(w);
    if (n !== null && n >= 1 && n <= 5 && /^colou?rs?$|^colou?red$/.test(L[i + 1] ?? '')) {
      return { out: { syntax: `${key}=${n}`, kind: 'color' }, end: i + 1 };
    }
    return null;
  }

  // "from 2023", "printed before 2003", "released after 2020", "since 2015", "new cards", "recent"
  function year(i: number): Match {
    const w = L[i]!;
    const y = (k: number) => (/^(19|20)\d\d$/.test(L[k] ?? '') ? Number(L[k]) : null);
    if (['before', 'pre', 'prior'].includes(w)) {
      const k = L[i + 1] === 'to' ? i + 2 : i + 1;
      const v = y(k);
      if (v) return { out: { syntax: `year<${v}`, kind: 'other' }, end: k };
    }
    if (['after', 'since', 'post'].includes(w)) {
      const v = y(i + 1);
      if (v) return { out: { syntax: w === 'since' ? `year>=${v}` : `year>${v}`, kind: 'other' }, end: i + 1 };
    }
    const v = y(i);
    if (v) return { out: { syntax: `year=${v}`, kind: 'other' }, end: i };
    if (['new', 'newest', 'recent', 'latest'].includes(w)) {
      // A longer phrase wins: "new phyrexia" is a set, "new capenna" too.
      const longer = vocabulary(i);
      if (longer && longer.end > i) return null;
      return { out: { syntax: `year>=${new Date().getFullYear() - 1}`, kind: 'other' }, end: i };
    }
    return null;
  }

  // "art by Rebecca Guay", "illustrated by John Avon", "artist Seb McKinnon"
  function artist(i: number): Match {
    const w = L[i]!;
    let k = -1;
    if (['art', 'artwork', 'illustrated', 'drawn', 'painted', 'illustration', 'illustrations'].includes(w) && L[i + 1] === 'by') k = i + 2;
    if ((w === 'artist' || w === 'illustrator') && L[i + 1]) k = i + 1 + (L[i + 1] === 'is' ? 1 : 0);
    if (k === -1 || !L[k]) return null;
    const names: string[] = [];
    let end = k - 1;
    while (k < tokens.length && names.length < 4 && !FILLER.has(L[k]!) && L[k] !== 'and' && L[k] !== 'or') {
      if (names.length && hits(L[k]!, catalogs, false).length) break;
      names.push(tokens[k]!.raw);
      end = k;
      k++;
    }
    if (!names.length) return null;
    const name = names.join(' ');
    return { out: { syntax: /\s/.test(name) ? `a:"${name}"` : `a:${name}`, kind: 'artist' }, end };
  }

  // "legal in modern", "modern legal", "banned in commander", "restricted in vintage"
  function legality(i: number): Match {
    const w = L[i]!;
    const fmt = (k: number): { f: string; end: number } | null => {
      const two = formatOf(`${L[k]} ${L[k + 1]}`);
      if (two && L[k + 1]) return { f: two, end: k + 1 };
      const one = formatOf(L[k] ?? '');
      return one ? { f: one, end: k } : null;
    };
    if (['banned', 'restricted', 'legal', 'playable', 'allowed'].includes(w)) {
      const k = ['in', 'for'].includes(L[i + 1] ?? '') ? i + 2 : -1;
      const f = k === -1 ? null : fmt(k);
      if (f) {
        const key = w === 'banned' ? 'banned' : w === 'restricted' ? 'restricted' : 'f';
        return { out: { syntax: `${key}:${f.f}`, kind: 'format' }, end: f.end };
      }
    }
    const f = fmt(i);
    if (f && ['legal', 'playable'].includes(L[f.end + 1] ?? '')) return { out: { syntax: `f:${f.f}`, kind: 'format' }, end: f.end + 1 };
    if (f && L[f.end + 1] === 'banned') return { out: { syntax: `banned:${f.f}`, kind: 'format' }, end: f.end + 1 };
    return null;
  }

  // Vocabulary: longest phrase (up to 6 words) first, then single words and plurals.
  function vocabulary(i: number): Match {
    for (let n = Math.min(6, tokens.length - i); n >= 1; n--) {
      const words = L.slice(i, i + n);
      // Phrases may not start or end on a filler word ("the", "with"…), except vocabulary entries.
      const phrase = words.join(' ');
      if (n === 1 && FILLER.has(phrase) && !lookup(phrase)) return null;
      const found = hits(phrase, catalogs, commander);
      // "exactly golgari" means exactly those colors, not "fits a Golgari deck".
      const best = (mono && COLOR_GROUPS[phrase] && found.find((h) => h.syntax.startsWith('c='))) || pick(found, phrase);
      if (best) {
        const o: Out = { syntax: best.syntax, kind: best.kind };
        if (COLOR_LETTERS[phrase]) o.colors = COLOR_LETTERS[phrase];
        return { out: o, end: i + n - 1 };
      }
    }
    return null;
  }

  /** Choose between readings of a phrase. */
  function pick(found: Hit[], phrase: string): Hit | undefined {
    if (found.length === 0) return undefined;
    // "commander" in a request means the format (and colour identity), not "can be a commander".
    if (['commander', 'edh', 'cedh'].includes(phrase)) return found.find((h) => h.kind === 'format') ?? found[0];
    return found[0];
  }
}

/** Merge adjacent color words: "black and green" → c:bg; "mono red" → c=r; commander → ci<=. */
function mergeColors(out: Out[], commander: boolean): Out[] {
  const result: Out[] = [];
  for (const o of out) {
    const prev = result[result.length - 1];
    if (o.colors && prev?.colors && !o.or && !o.negated && !prev.negated) {
      prev.colors += o.colors;
      prev.mono = prev.mono || o.mono;
      continue;
    }
    result.push({ ...o });
  }
  for (const o of result) {
    if (!o.colors) continue;
    const key = commander ? 'ci' : 'c';
    // In a commander request, "without red" means the identity has no red: -ci>=r.
    const op = o.mono ? '=' : commander ? (o.negated ? '>=' : '<=') : ':';
    o.syntax = `${o.negated ? '-' : ''}${key}${op}${o.colors}`;
  }
  return result;
}

/** Render terms, grouping "or" runs in parentheses. Kept words become rules text when `asText`. */
function render(terms: Out[], asText: boolean): string {
  // Consecutive kept words form one name/text phrase.
  const merged: Out[] = [];
  for (const t of terms) {
    const prev = merged[merged.length - 1];
    if (t.kept && prev?.kept && !t.or && !t.negated) prev.syntax += ' ' + t.syntax;
    else merged.push({ ...t });
  }
  const textOf = (t: Out) => {
    if (!t.kept) return t.syntax;
    const phrase = t.syntax.replace(/"/g, '');
    const neg = t.negated ? '-' : '';
    if (!asText) return /\s/.test(phrase) && t.negated ? `-"${phrase}"` : `${neg}${phrase}`;
    return /\s/.test(phrase) ? `${neg}o:"${phrase}"` : `${neg}o:${phrase}`;
  };
  const parts: string[] = [];
  let run: string[] = [];
  const flush = () => {
    if (run.length > 1) parts.push(`(${run.join(' or ')})`);
    else if (run.length) parts.push(run[0]!);
    run = [];
  };
  for (const t of merged) {
    if (!(t.or && run.length)) flush();
    run.push(textOf(t));
  }
  flush();
  return [...new Set(parts)].join(' ');
}
