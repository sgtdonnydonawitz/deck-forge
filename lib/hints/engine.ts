import { KEYWORDS, STATIC_VALUES, type KeywordSpec, type ValueSource } from './keywords';
import { convertQuery, wordHints } from './phrases';

/** Values fetched from Scryfall's catalogs. */
export interface Catalogs {
  types: string[];
  keywords: string[];
  sets: { code: string; name: string }[];
}

export const EMPTY_CATALOGS: Catalogs = { types: [], keywords: [], sets: [] };

export interface SyntaxHint {
  /** What the list shows, e.g. `ci<=`. */
  label: string;
  /** One-line explanation. */
  detail: string;
  /** Replacement text for [from, to) of the Query. */
  insert: string;
  from: number;
  to: number;
}

const MAX_HINTS = 8;
const OPERATORS = ['<=', '>=', '!=', ':', '=', '<', '>'];

const byName = new Map<string, KeywordSpec>();
for (const k of KEYWORDS) for (const n of [k.key, ...k.aliases]) byName.set(n, k);

/**
 * Syntax Hints for the word being typed at `cursor` in `query`: keyword and
 * operator completions, or values for the keyword already typed.
 */
export function syntaxHints(query: string, cursor: number, catalogs: Catalogs = EMPTY_CATALOGS): SyntaxHint[] {
  // Inside an open quote the user is typing exact text: syntax would corrupt it.
  if (insideQuote(query.slice(0, cursor))) return [];
  const word = currentWordHints(query, cursor, catalogs);
  // Typing at the end of a plain-English request: offer to convert all of it.
  if (cursor === query.length && /\s/.test(query.trim())) {
    const c = convertQuery(query, catalogs);
    if (c && c.query !== query.trim().replace(/\s+/g, ' ')) {
      const whole: SyntaxHint[] = [];
      if (c.textQuery) {
        whole.push({
          label: `→ ${c.textQuery}`,
          detail: `Convert whole search, looking for “${c.kept.join(' ')}” in rules text`,
          insert: c.textQuery,
          from: 0,
          to: query.length,
        });
        whole.push({
          label: `→ ${c.query}`,
          detail: `Convert, looking for “${c.kept.join(' ')}” in card names`,
          insert: c.query,
          from: 0,
          to: query.length,
        });
      } else {
        whole.push({ label: `→ ${c.query}`, detail: 'Convert whole search (every word understood)', insert: c.query, from: 0, to: query.length });
      }
      return [...whole, ...word].slice(0, MAX_HINTS);
    }
  }
  return word;
}

/** True when `before` ends inside an unclosed "…" (backslash-escaped quotes don't count). */
function insideQuote(before: string): boolean {
  let open = false;
  for (let i = 0; i < before.length; i++) {
    if (before[i] === '\\') i++;
    else if (before[i] === '"') open = !open;
  }
  return open;
}

function currentWordHints(query: string, cursor: number, catalogs: Catalogs): SyntaxHint[] {
  const before = query.slice(0, cursor);
  // Current word: back to whitespace or an opening parenthesis; a leading - negates.
  const start = Math.max(before.lastIndexOf(' '), before.lastIndexOf('('), before.lastIndexOf('\t')) + 1;
  let wordStart = start;
  if (query[wordStart] === '-') wordStart++;
  // The word ends at the next space or closing parenthesis after the cursor.
  const rest = query.slice(cursor).search(/[\s)]/);
  const wordEnd = rest === -1 ? query.length : cursor + rest;
  const word = query.slice(wordStart, cursor).toLowerCase();
  if (!word || word.startsWith('"') || word.startsWith('!')) return [];

  const opMatch = word.match(/^([a-z]+)(<=|>=|!=|:|=|<|>)(.*)$/);
  if (opMatch) {
    const [, name, op, partial] = opMatch;
    const spec = byName.get(name!);
    if (!spec?.values) return [];
    const prefix = `${query.slice(wordStart, wordStart + name!.length)}${op}`;
    return valueHints(spec.values, partial!.replace(/^"/, ''), catalogs).map((v) => ({
      label: `${name}${op}${v.value}`,
      detail: v.explain,
      insert: prefix + (/\s/.test(v.value) ? `"${v.value}"` : v.value),
      from: wordStart,
      to: wordEnd,
    }));
  }

  if (!/^[a-z]+$/.test(word)) return [];
  const hints: SyntaxHint[] = [];
  // Plain words first: "black" → c:b, "goblins" → t:goblin, "removal" → otag:removal.
  for (const t of wordHints(word, catalogs).slice(0, 3)) {
    hints.push({ label: t.syntax, detail: t.explain, insert: t.syntax, from: wordStart, to: wordEnd });
  }
  const seen = new Set<KeywordSpec>();
  // Exact keyword typed: offer its operators.
  const exact = byName.get(word);
  if (exact) {
    seen.add(exact);
    for (const op of exact.ops) {
      hints.push({ label: `${word}${op}`, detail: opExplain(exact, op), insert: `${word}${op}`, from: wordStart, to: wordEnd });
    }
  }
  for (const spec of KEYWORDS) {
    if (seen.has(spec)) continue;
    const name = [spec.key, ...spec.aliases].find((n) => n.startsWith(word));
    if (!name) continue;
    seen.add(spec);
    const op = spec.ops[0]!;
    const aka = name === spec.key ? '' : ` (= ${spec.key}${op})`;
    hints.push({ label: `${name}${op}`, detail: spec.explain + aka, insert: `${name}${op}`, from: wordStart, to: wordEnd });
  }
  return hints.slice(0, MAX_HINTS);
}

function opExplain(spec: KeywordSpec, op: string): string {
  const what = spec.explain;
  switch (op) {
    case ':':
      return spec.values === 'colors' ? `${what}: includes these colors` : what;
    case '=':
      return `${what}: exactly`;
    case '<=':
      return spec.values === 'colors' ? `${what}: within these colors` : `${what}: at most`;
    case '>=':
      return spec.values === 'colors' ? `${what}: at least these colors` : `${what}: at least`;
    case '<':
      return `${what}: less than`;
    case '>':
      return `${what}: more than`;
    case '!=':
      return `${what}: not`;
    default:
      return what;
  }
}

function valueHints(source: ValueSource, partial: string, catalogs: Catalogs): { value: string; explain: string }[] {
  const p = partial.toLowerCase();
  if (source === 'sets') {
    const starts = catalogs.sets.filter((s) => s.code.startsWith(p));
    const named = p.length >= 2 ? catalogs.sets.filter((s) => !s.code.startsWith(p) && s.name.toLowerCase().includes(p)) : [];
    return [...starts, ...named].slice(0, MAX_HINTS).map((s) => ({ value: s.code, explain: s.name }));
  }
  const list =
    source === 'types'
      ? catalogs.types.map((t) => ({ value: t.toLowerCase(), explain: 'type' }))
      : source === 'keywords'
        ? catalogs.keywords.map((k) => ({ value: k.toLowerCase(), explain: 'keyword ability' }))
        : (STATIC_VALUES[source] ?? []);
  return list.filter((v) => v.value.startsWith(p) && v.value !== p).slice(0, MAX_HINTS);
}

export { OPERATORS };
