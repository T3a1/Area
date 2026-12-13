import { redirectSystemPath } from '../app/+native-intent';

describe('redirectSystemPath', () => {
  test.each([
    ['area://services?service=github&status=connected', false, null],
    ['area://services?service=github&status=connected', true, '/services'],
    ['area://auth/google?state=s&code=c', false, null],
    ['area://auth/google?state=s&code=c', true, '/'],
    ['/service/github', false, '/service/github'],
  ])('%s (app started by it: %s) opens %s', (path, initial, expected) => {
    expect(redirectSystemPath({ path, initial })).toBe(expected);
  });
});
