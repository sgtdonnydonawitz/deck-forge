/**
 * Plain-English vocabulary for Drafted Queries. Every Function Tag and `is:` value
 * here was checked against Scryfall's API and returns cards; don't add syntax
 * that hasn't been checked the same way.
 */

export type Kind = 'color' | 'type' | 'tag' | 'format' | 'rarity' | 'is' | 'keyword' | 'text' | 'price' | 'other';

export interface Term {
  syntax: string;
  explain: string;
  kind: Kind;
}

const table = new Map<string, Term>();

function add(kind: Kind, syntax: string, explain: string, phrases: string[]) {
  for (const p of phrases) if (!table.has(p)) table.set(p, { syntax, explain, kind });
}

// ---------------------------------------------------------------- Function Tags

const tag = (name: string, phrases: string[], explain = name.replace(/-/g, ' ')) =>
  add('tag', `otag:${name}`, `Function Tag: ${explain}`, phrases);

tag('removal', ['removal', 'spot removal', 'interaction', 'answers', 'answer']);
tag('creature-removal', ['creature removal', 'kill spell', 'kill spells', 'creature kill', 'kill creatures', 'killing creatures']);
tag('artifact-removal', ['artifact removal', 'artifact hate', 'kill artifacts', 'destroy artifacts', 'artifact destruction']);
tag('enchantment-removal', ['enchantment removal', 'kill enchantments', 'destroy enchantments', 'enchantment destruction']);
tag('planeswalker-removal', ['planeswalker removal', 'kill planeswalkers', 'walker removal']);
tag('land-removal', ['land removal', 'land destruction', 'destroy lands', 'kill lands']);
tag('removal-exile', ['exile removal', 'exile effects', 'exile based removal']);
tag('removal-destroy', ['destroy removal', 'destroy effects']);
tag('bounce', ['bounce', 'bounce spells', 'bounce effects', 'return to hand', 'unsummon']);
tag('edict', ['edict', 'edicts', 'edict effects', 'forced sacrifice']);
tag('counterspell', ['counterspell', 'counterspells', 'counter spell', 'counter spells', 'counter magic', 'counters', 'counter']);
tag('board-wipe', ['board wipe', 'board wipes', 'boardwipe', 'boardwipes', 'wipe', 'wipes', 'wrath', 'wraths', 'sweeper', 'sweepers', 'mass removal', 'board clear', 'board clears']);
tag('sweeper-one-sided', ['one sided wipe', 'one sided wipes', 'one sided board wipe', 'one sided board wipes', 'one sided sweeper', 'one sided sweepers']);
tag('ramp', ['ramp', 'mana ramp', 'acceleration', 'mana acceleration']);
tag('land-ramp', ['land ramp', 'ramp lands', 'fetch basics', 'search for lands']);
tag('mana-rock', ['mana rock', 'mana rocks', 'rock', 'rocks']);
tag('mana-dork', ['mana dork', 'mana dorks', 'dork', 'dorks', 'mana creatures', 'mana elves']);
tag('ritual', ['ritual', 'rituals']);
tag('cost-reducer', ['cost reducer', 'cost reducers', 'cost reduction', 'cost reducing']);
tag('mana-doubler', ['mana doubler', 'mana doublers', 'mana doubling']);
tag('mana-sink', ['mana sink', 'mana sinks']);
tag('draw', ['draw', 'card draw', 'draws', 'draw cards', 'drawing cards', 'draws cards']);
tag('card-advantage', ['card advantage', 'value', 'value engines']);
tag('draw-engine', ['draw engine', 'draw engines', 'card draw engine', 'card draw engines', 'repeatable draw', 'repeatable card draw']);
tag('cantrip', ['cantrip', 'cantrips']);
tag('loot', ['loot', 'looting', 'looter', 'looters', 'draw then discard']);
tag('rummage', ['rummage', 'rummaging', 'discard then draw']);
tag('wheel', ['wheel', 'wheels', 'wheel effects']);
tag('impulse-draw', ['impulse draw', 'impulse', 'exile and play']);
tag('tutor', ['tutor', 'tutors', 'tutoring', 'search library', 'search your library']);
tag('hand-disruption', ['hand disruption', 'hand attack', 'discard spells', 'make opponents discard']);
tag('discard', ['discard']);
tag('discard-outlet', ['discard outlet', 'discard outlets']);
tag('mill', ['mill', 'milling', 'mill opponents']);
tag('self-mill', ['self mill', 'self-mill', 'mill yourself']);
tag('lifegain', ['lifegain', 'life gain', 'gain life', 'gains life', 'lifegain payoffs']);
tag('lifedrain', ['drain', 'drains', 'life drain', 'lifedrain', 'drain effects']);
tag('burn', ['burn', 'burn spells', 'damage spells']);
tag('pinger', ['pinger', 'pingers', 'ping', 'pings']);
tag('sacrifice-outlet', ['sacrifice outlet', 'sacrifice outlets', 'sac outlet', 'sac outlets']);
tag('free-sac-outlet', ['free sac outlet', 'free sac outlets', 'free sacrifice outlet', 'free sacrifice outlets']);
tag('reanimate', ['reanimate', 'reanimation', 'reanimator', 'raise dead', 'return creatures from graveyard']);
tag('recursion', ['recursion', 'graveyard recursion', 'recur']);
tag('regrowth', ['regrowth', 'return cards from graveyard to hand']);
tag('cast-from-graveyard', ['cast from graveyard', 'cast from the graveyard', 'cast from your graveyard', 'play from graveyard']);
tag('protection', ['protection', 'protect', 'protection spells']);
tag('gives-hexproof', ['give hexproof', 'gives hexproof', 'grant hexproof', 'grants hexproof']);
tag('gives-haste', ['give haste', 'gives haste', 'grant haste', 'grants haste', 'haste enabler', 'haste enablers']);
tag('gives-flying', ['give flying', 'gives flying', 'grant flying', 'grants flying']);
tag('fog', ['fog', 'fogs', 'fog effects', 'prevent combat damage']);
tag('evasion', ['evasion', 'evasive', 'unblockable', 'can t be blocked', "can't be blocked"]);
tag('anthem', ['anthem', 'anthems', 'team pump', 'pump team']);
tag('lord', ['lord', 'lords']);
tag('typal', ['typal', 'tribal', 'tribal payoffs', 'typal payoffs']);
tag('combat-trick', ['combat trick', 'combat tricks', 'pump spell', 'pump spells', 'trick', 'tricks']);
tag('graveyard-hate', ['graveyard hate', 'graveyard removal', 'exile graveyard', 'exile graveyards']);
tag('extra-turn', ['extra turn', 'extra turns', 'take another turn']);
tag('extra-combat', ['extra combat', 'extra combats', 'additional combat']);
tag('extra-land', ['extra land', 'extra lands', 'extra land drop', 'extra land drops', 'play additional lands']);
tag('clone', ['clone', 'clones', 'copy creatures']);
tag('copy-spell', ['copy spell', 'copy spells', 'spell copy', 'spell copying']);
tag('copy', ['copy', 'copies']);
tag('flicker', ['flicker', 'flickers', 'blink', 'blinks', 'flicker effects', 'blink effects']);
tag('theft', ['theft', 'steal', 'steals', 'stealing', 'gain control', 'control magic', 'take control']);
tag('threaten', ['threaten', 'threaten effects', 'act of treason']);
tag('tapper', ['tapper', 'tappers', 'tap down']);
tag('untapper', ['untapper', 'untappers', 'untap effects']);
tag('freeze', ['freeze', 'freezes', "doesn't untap", 'does not untap']);
tag('tax', ['tax', 'taxes', 'tax effects', 'taxing']);
tag('pillowfort', ['pillowfort', 'pillow fort']);
tag('punisher', ['punisher', 'punishers']);
tag('symmetrical', ['symmetrical', 'symmetric']);
tag('group-hug', ['group hug']);
tag('hatebear', ['hatebear', 'hatebears', 'hate bear', 'hate bears']);
tag('lands-matter', ['lands matter']);
tag('counters-matter', ['counters matter']);
tag('counter-doubler', ['counter doubler', 'counter doublers', 'double counters']);
tag('token-doubler', ['token doubler', 'token doublers', 'double tokens']);
tag('alternate-win-condition', ['alt win', 'alternate win', 'alternate win condition', 'alternate win conditions', 'alternative win condition']);
tag('win-condition', ['win condition', 'win conditions', 'wincon', 'wincons', 'win con', 'win cons', 'finisher', 'finishers']);
tag('death-trigger', ['death trigger', 'death triggers', 'dies trigger', 'dies triggers', 'when dies']);
tag('attack-trigger', ['attack trigger', 'attack triggers', 'attacks trigger', 'whenever attacks']);
tag('cast-trigger', ['cast trigger', 'cast triggers', 'spellcast triggers', 'whenever you cast']);
tag('utility-land', ['utility land', 'utility lands']);
tag('mana-producer', ['mana producer', 'mana producers', 'makes mana', 'produce mana', 'produces mana']);

// ---------------------------------------------------------------- `is:` properties

const is = (value: string, phrases: string[], explain: string) => add('is', `is:${value}`, explain, phrases);

// Land cycles
is('dual', ['dual land', 'dual lands', 'duals', 'original duals', 'abu duals'], 'original dual lands');
is('fetchland', ['fetch land', 'fetch lands', 'fetchland', 'fetchlands', 'fetches'], 'fetch lands');
is('shockland', ['shock land', 'shock lands', 'shockland', 'shocklands', 'shocks'], 'shock lands');
is('bounceland', ['bounce land', 'bounce lands', 'bounceland', 'bouncelands', 'karoo', 'karoos'], 'bounce lands');
is('checkland', ['check land', 'check lands', 'checkland', 'checklands'], 'check lands');
is('painland', ['pain land', 'pain lands', 'painland', 'painlands'], 'pain lands');
is('scryland', ['scry land', 'scry lands', 'scryland', 'scrylands'], 'scry lands');
is('triome', ['triome', 'triomes', 'tri ome', 'tri omes'], 'triomes');
is('fastland', ['fast land', 'fast lands', 'fastland', 'fastlands'], 'fast lands');
is('slowland', ['slow land', 'slow lands', 'slowland', 'slowlands'], 'slow lands');
is('pathway', ['pathway', 'pathways', 'pathway lands'], 'pathway lands');
is('bikeland', ['bicycle land', 'bicycle lands', 'bike land', 'bike lands', 'bikeland', 'bikelands'], 'bicycle lands');
is('cycleland', ['cycle land', 'cycle lands', 'cycling lands', 'cycleland', 'cyclelands'], 'cycling dual lands');
is('gainland', ['gain land', 'gain lands', 'gainland', 'gainlands', 'life lands'], 'gain lands');
is('filterland', ['filter land', 'filter lands', 'filterland', 'filterlands'], 'filter lands');
is('canopyland', ['canopy land', 'canopy lands', 'horizon land', 'horizon lands', 'canopylands'], 'canopy lands');
is('manland', ['man land', 'man lands', 'manland', 'manlands', 'creature land', 'creature lands', 'creaturelands'], 'lands that become creatures');
is('tangoland', ['tango land', 'tango lands', 'battle land', 'battle lands', 'tangolands'], 'tango (battle) lands');
is('snarl', ['snarl', 'snarls', 'reveal land', 'reveal lands'], 'snarl lands');
is('shadowland', ['shadow land', 'shadow lands', 'shadowland', 'shadowlands'], 'shadow lands');
is('surveilland', ['surveil land', 'surveil lands', 'surveilland', 'surveillands'], 'surveil lands');
is('bondland', ['bond land', 'bond lands', 'crowd land', 'crowd lands', 'battlebond lands'], 'bond lands');
is('storageland', ['storage land', 'storage lands'], 'storage lands');
is('triland', ['tri land', 'tri lands', 'triland', 'trilands'], 'tri-lands');
// Layouts and card kinds
is('split', ['split card', 'split cards'], 'split cards');
is('flip', ['flip card', 'flip cards'], 'flip cards');
is('transform', ['transform', 'transforms', 'transforming', 'transforming cards', 'transform cards', 'werewolves that transform'], 'transforming cards');
is('mdfc', ['mdfc', 'mdfcs', 'modal dfc', 'modal dfcs', 'modal double faced', 'modal double faced cards'], 'modal double-faced cards');
is('dfc', ['dfc', 'dfcs', 'double faced', 'double faced cards', 'double sided', 'double sided cards', 'two sided'], 'double-faced cards');
is('meld', ['meld', 'meld cards'], 'meld cards');
is('adventure', ['adventure', 'adventures', 'adventure cards', 'adventurers'], 'cards with an adventure');
is('leveler', ['leveler', 'levelers', 'level up'], 'level up cards');
is('commander', ['commanders', 'can be commander', 'can be a commander', 'can be your commander', 'commander options'], 'can be your commander');
is('companion', ['companion', 'companions'], 'companions');
is('partner', ['partner', 'partners', 'partner commanders'], 'partners');
is('gamechanger', ['game changer', 'game changers', 'gamechanger', 'gamechangers'], 'Commander Game Changers');
is('reserved', ['reserved list', 'reserved', 'on the reserved list'], 'on the Reserved List');
is('fullart', ['full art', 'fullart', 'full art cards'], 'full-art printings');
is('foil', ['foil', 'foils', 'in foil'], 'available in foil');
is('promo', ['promo', 'promos', 'promotional'], 'promo printings');
is('digital', ['digital', 'digital only', 'arena only', 'online only'], 'digital printings');
is('funny', ['un card', 'un cards', 'un set', 'un sets', 'unsets', 'silly', 'acorn', 'acorns', 'funny'], 'Un-set and acorn cards');
is('vanilla', ['vanilla', 'no abilities'], 'no rules text');
is('frenchvanilla', ['french vanilla', 'only keywords'], 'only keyword abilities');
is('bear', ['bear', 'bears', '2 2 for 2'], '2-mana 2/2 creatures');
is('outlaw', ['outlaw', 'outlaws'], 'assassins, mercenaries, pirates, rogues and warlocks');
is('party', ['party'], 'clerics, rogues, warriors and wizards');
is('historic', ['historic'], 'artifacts, legendaries and sagas');
is('permanent', ['permanent', 'permanents'], 'permanents');
is('modal', ['modal', 'modal spells', 'choose one'], 'modal (choose one or more)');
is('etb', ['etb', 'etbs', 'etb effects', 'etb triggers', 'enters the battlefield', 'enter the battlefield', 'enters triggers', 'enter triggers', 'when enters'], 'has an enters-the-battlefield effect');
is('reprint', ['reprint', 'reprints', 'reprinted'], 'has been printed before');
is('firstprint', ['first printing', 'first printings', 'original printing'], 'first printing of the card');
is('hybrid', ['hybrid', 'hybrid mana'], 'hybrid mana in its cost');
is('phyrexian', ['phyrexian', 'phyrexian mana'], 'Phyrexian mana in its cost');

// ---------------------------------------------------------------- other properties

add('other', 'frame:extendedart', 'extended-art printings', ['extended art', 'extended']);
add('other', 'frame:showcase', 'showcase printings', ['showcase', 'showcase frame']);
add('other', 'border:borderless', 'borderless printings', ['borderless']);
add('other', 'frame:old', 'old-frame printings', ['old border', 'old frame', 'old bordered', 'retro frame', 'retro']);
add('other', 'border:silver', 'silver-bordered cards', ['silver border', 'silver bordered']);
add('other', 'game:arena', 'on MTG Arena', ['on arena', 'arena', 'mtga']);
add('other', 'game:mtgo', 'on Magic Online', ['on mtgo', 'mtgo', 'magic online']);
add('other', 'game:paper', 'printed in paper', ['paper', 'in paper', 'physical']);
add('type', 't:token', 'tokens', ['token', 'tokens', 'token cards']);
add('type', 't:emblem', 'emblems', ['emblem', 'emblems']);
add('type', 't:planeswalker', 'planeswalkers', ['walker', 'walkers', 'pw', 'pws']);
add('type', 't:legendary', 'legendary', ['legend', 'legends']);
add('type', 't:basic t:land', 'basic lands', ['basics']);
add('keyword', 'kw:flying', 'keyword ability: Flying', ['flyer', 'flyers', 'flier', 'fliers', 'fly', 'flies']);
add('text', 'o:/create[^.]*token/', 'creates tokens', [
  'make tokens', 'makes tokens', 'make token', 'makes token', 'create tokens', 'creates tokens', 'token maker', 'token makers',
  'token generator', 'token generators', 'token generation', 'go wide',
]);
add('text', 'o:/create[^.]*treasure/', 'creates Treasure', ['treasure', 'treasures', 'make treasure', 'makes treasure', 'create treasure', 'creates treasure', 'treasure makers']);
add('text', 'o:/create[^.]*food/', 'creates Food', ['food', 'make food', 'makes food', 'create food', 'creates food']);
add('text', 'o:/create[^.]*clue/', 'creates Clues', ['clue', 'clues', 'make clues', 'makes clues']);
add('text', 'o:/create[^.]*blood/', 'creates Blood', ['blood tokens', 'make blood', 'makes blood']);
add('text', 'o:"+1/+1 counter"', 'uses +1/+1 counters', ['+1 +1 counters', '+1 +1 counter', 'plus one counters', 'plus 1 counters', '+1 counters']);
add('text', 'o:"-1/-1 counter"', 'uses -1/-1 counters', ['-1 -1 counters', '-1 -1 counter', 'minus one counters', 'minus 1 counters', '-1 counters']);
add('text', `o:"can't be countered"`, "can't be countered", ["can't be countered", 'cant be countered', 'can t be countered', 'uncounterable']);
add('text', 'o:"each opponent"', 'affects each opponent', ['each opponent', 'all opponents']);
add('price', 'usd<1', 'under $1', ['cheap', 'budget', 'inexpensive', 'bulk']);
add('price', 'usd>20', 'over $20', ['expensive', 'pricey', 'pricy']);

// ---------------------------------------------------------------- formats

const FORMAT_SYNONYMS: Record<string, string> = {
  standard: 'standard', future: 'future', historic: 'historic', timeless: 'timeless', gladiator: 'gladiator',
  pioneer: 'pioneer', explorer: 'explorer', modern: 'modern', legacy: 'legacy', pauper: 'pauper', vintage: 'vintage',
  penny: 'penny', 'penny dreadful': 'penny', commander: 'commander', edh: 'commander', cedh: 'commander', cmdr: 'commander',
  oathbreaker: 'oathbreaker', 'standard brawl': 'standardbrawl', standardbrawl: 'standardbrawl', brawl: 'brawl',
  alchemy: 'alchemy', 'pauper commander': 'paupercommander', pdh: 'paupercommander', pedh: 'paupercommander',
  paupercommander: 'paupercommander', 'duel commander': 'duel', duel: 'duel', 'old school': 'oldschool', oldschool: 'oldschool',
  premodern: 'premodern', 'pre modern': 'premodern', predh: 'predh',
};
export function formatOf(phrase: string): string | undefined {
  return FORMAT_SYNONYMS[phrase];
}

// ---------------------------------------------------------------- colors

export const COLOR_LETTERS: Record<string, string> = {
  white: 'w', blue: 'u', black: 'b', red: 'r', green: 'g',
};
/** Guilds, shards and wedges, with their colors for explanations. */
export const COLOR_GROUPS: Record<string, string> = {
  azorius: 'wu', dimir: 'ub', rakdos: 'br', gruul: 'rg', selesnya: 'gw', orzhov: 'wb', izzet: 'ur', golgari: 'bg',
  boros: 'rw', simic: 'gu', bant: 'gwu', esper: 'wub', grixis: 'ubr', jund: 'brg', naya: 'rgw', abzan: 'wbg',
  jeskai: 'urw', sultai: 'bgu', mardu: 'rwb', temur: 'gur',
};

export const RARITIES: Record<string, string> = {
  common: 'common', commons: 'common', uncommon: 'uncommon', uncommons: 'uncommon', rare: 'rare', rares: 'rare',
  mythic: 'mythic', mythics: 'mythic', 'mythic rare': 'mythic', 'mythic rares': 'mythic', special: 'special',
};

export const NUMBER_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, twenty: 20,
};

/** Keyword actions from Scryfall's catalog that are too generic to mean `kw:`. */
export const GENERIC_ACTIONS = new Set([
  'activate', 'attach', 'cast', 'counter', 'create', 'destroy', 'discard', 'double', 'exchange', 'exile', 'fight',
  'play', 'reveal', 'sacrifice', 'search', 'shuffle', 'tap', 'untap', 'heal', 'seek', 'vote', 'triple', 'open',
  'manifest', 'support', 'detain', 'conjure', 'perpetually', 'specialize', 'meld', 'transform', 'convert', 'clash',
]);

export function lookup(phrase: string): Term | undefined {
  return table.get(phrase);
}

/** Every single-word phrase, for completing partly typed words. */
export function singleWords(): string[] {
  return [...table.keys()].filter((k) => !/[\s/+]/.test(k));
}
