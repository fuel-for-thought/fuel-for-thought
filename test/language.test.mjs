import assert from 'node:assert/strict';
import test from 'node:test';
import { hasBlockedLanguage, requireCleanLanguage } from '../api/_lib/language.js';

test('matches profanity and slurs after common spelling changes', () => {
  for (const value of ['fUcK!', 'sh1t', 'f.u.c.k', 'f u c k', 'f**k', 'n1gg3r']) {
    assert.equal(hasBlockedLanguage(value), true, value);
  }
  assert.equal(hasBlockedLanguage('coolBitch42', { username: true }), true);
});

test('keeps ordinary words, restaurant names, and neutral identity terms', () => {
  for (const value of ['Classic shiitake rice bowl', 'Scunthorpe Café', 'Native Hawaiian', 'Japanese curry', 'Black-owned café']) {
    assert.equal(hasBlockedLanguage(value), false, value);
  }
  assert.equal(hasBlockedLanguage('Matsushita_42', { username: true }), false);
});

test('validation points to the field without repeating the blocked word', () => {
  assert.throws(() => requireCleanLanguage('fuck', 'your comment'), {
    status: 400,
    message: 'Please remove profanity or slurs from your comment.',
  });
});
