import { passwordStrength } from './password';

describe('passwordStrength', () => {
  test.each([
    ['', 0],
    ['abcdefgh', 0],
    ['abcdefghijkl', 1],
    ['abcdefGHIJKL', 2],
    ['abcdefGHIJK1', 3],
    ['abcdefGHIJ1!', 4],
    ['abcdefghijklmnop', 2],
    ['Ab1!', 3],
  ])('%j scores %i', (password, expected) => {
    expect(passwordStrength(password)).toBe(expected);
  });
});
