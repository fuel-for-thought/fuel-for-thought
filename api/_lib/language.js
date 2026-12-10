import { httpError } from './auth.js';

// Match whole words in reviews so place names and ordinary words with similar spelling are allowed.
const prohibited = new Set([
  'ass', 'asses', 'asshole', 'assholes', 'bastard', 'bastards', 'bitch', 'bitches', 'bitching',
  'bullshit', 'cocksucker', 'cocksuckers', 'crap', 'crappy', 'cunt', 'cunts', 'damn', 'damned',
  'dick', 'dicks', 'dickhead', 'dickheads', 'douchebag', 'douchebags', 'fuck', 'fucked',
  'fucker', 'fuckers', 'fucking', 'fucks', 'goddamn', 'jackass', 'jackasses', 'motherfucker',
  'motherfuckers', 'motherfucking', 'piss', 'pissed', 'pussy', 'pussies', 'shit', 'shits',
  'shitty', 'shithead', 'slut', 'sluts', 'twat', 'twats', 'whore', 'whores',
  'beaner', 'beaners', 'chink', 'chinks', 'coon', 'coons', 'darkie', 'darkies',
  'gook', 'gooks', 'kike', 'kikes', 'nigga', 'niggas', 'nigger', 'niggers', 'raghead', 'ragheads',
  'spic', 'spics', 'spick', 'spicks', 'wetback', 'wetbacks', 'wop', 'wops',
  'fag', 'fags', 'faggot', 'faggots', 'tranny', 'trannies',
]);
const accountFragments = [
  'asshole', 'bitch', 'cocksucker', 'dickhead', 'faggot', 'fuck', 'nigga', 'nigger', 'shithead', 'wetback',
];
const substitutions = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', '$': 's' };
const spacedWords = [...prohibited].filter(word => word.length >= 4).map(word => [...word].join(' +'));
const spacedPattern = new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${spacedWords.join('|')})(?![\p{L}\p{N}])`, 'u');
const maskedPattern = /(?<![\p{L}\p{N}])(?:f\*{1,3}k|sh\*t|b\*tch|n\*gg(?:er|a))(?![\p{L}\p{N}])/u;

function variants(word, username) {
  const normalized = word.replace(/[0134578@$]/g, value => substitutions[value]);
  const trimmed = username
    ? word.replace(/^\d+|\d+$/g, '').replace(/[0134578@$]/g, value => substitutions[value])
    : normalized;
  return [normalized, trimmed];
}

export function hasBlockedLanguage(value, { username = false } = {}) {
  const text = value.normalize('NFKD')
    .replace(/[\p{M}\p{Cf}]/gu, '')
    .toLowerCase()
    .replace(/(?<=\p{L})!(?=\p{L})/gu, 'i');

  const words = text.match(/[\p{L}\p{N}@$]+/gu) ?? [];
  const dotted = text.match(/[\p{L}\p{N}@$]+(?:[._*\/-]+[\p{L}\p{N}@$]+)+/gu) ?? [];
  words.push(...dotted.map(word => word.replace(/[._*\/-]/g, '')));
  return words.some(word => variants(word, username).some(entry =>
    prohibited.has(entry) || (username && accountFragments.some(fragment => entry.includes(fragment)))))
    || spacedPattern.test(text)
    || maskedPattern.test(text)
    || /(?<![\p{L}\p{N}])ching chong(?![\p{L}\p{N}])/u.test(text);
}

export function requireCleanLanguage(value, field, options) {
  if (hasBlockedLanguage(value, options)) {
    throw httpError(400, `Please remove profanity or slurs from ${field}.`);
  }
}
