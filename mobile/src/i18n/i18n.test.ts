import { FALLBACK_LANGUAGE, pickLanguage, tables } from '.';

const reference = Object.keys(tables[FALLBACK_LANGUAGE]).sort();

describe('string tables', () => {
  test.each(Object.keys(tables))('%s has exactly the keys of the reference table', (language) => {
    const table = tables[language as keyof typeof tables];
    expect(Object.keys(table).sort()).toEqual(reference);
  });

  test.each(Object.keys(tables))('%s has no empty string', (language) => {
    const table = tables[language as keyof typeof tables];
    for (const [key, value] of Object.entries(table)) {
      expect({ key, value: value.trim() }).not.toEqual({ key, value: '' });
    }
  });
});

describe('pickLanguage', () => {
  test.each([
    ['fr', 'fr'],
    ['en', 'en'],
    ['de', FALLBACK_LANGUAGE],
    [null, FALLBACK_LANGUAGE],
    [undefined, FALLBACK_LANGUAGE],
    ['toString', FALLBACK_LANGUAGE],
  ])('%s gives %s', (code, expected) => {
    expect(pickLanguage(code)).toBe(expected);
  });
});
