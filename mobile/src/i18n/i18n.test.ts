import { FALLBACK_LANGUAGE, format, pickLanguage, plural, tables } from '.';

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

describe('placeholders', () => {
  /**
   * Lists the `{name}` placeholders of a string.
   *
   * @param value String from a table.
   * @returns Placeholder names, sorted.
   */
  const placeholders = (value: string) => (value.match(/\{\w+\}/g) ?? []).sort();

  test.each(Object.keys(tables))('%s has the placeholders of the reference table', (language) => {
    const table = tables[language as keyof typeof tables];
    const reference = tables[FALLBACK_LANGUAGE];
    for (const key of Object.keys(reference) as (keyof typeof reference)[]) {
      expect({ key, found: placeholders(table[key]) }).toEqual({
        key,
        found: placeholders(reference[key]),
      });
    }
  });

  test('format replaces known placeholders and keeps the others', () => {
    expect(format('{n} min ago, {x}', { n: 5 })).toBe('5 min ago, {x}');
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

describe('plural', () => {
  test.each([
    [0, 'en', '0 actions'],
    [1, 'en', '1 action'],
    [2, 'en', '2 actions'],
    [0, 'fr', '0 action'],
    [1, 'fr', '1 action'],
    [2, 'fr', '2 actions'],
  ] as const)('%i in %s gives "%s"', (n, lang, expected) => {
    expect(plural(n, '{n} action', '{n} actions', lang)).toBe(expected);
  });
});
