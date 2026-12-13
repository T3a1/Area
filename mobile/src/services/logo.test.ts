import { logoUri } from './logo';

describe('logoUri', () => {
  test.each([
    ['https://area.example.com', '/static/services/github.png'],
    ['https://area.example.com/', '/static/services/github.png'],
    ['https://area.example.com', 'static/services/github.png'],
  ])('joins %s and %s with one slash', (server, path) => {
    expect(logoUri(server, path)).toBe('https://area.example.com/static/services/github.png');
  });

  test('keeps an address that is already full', () => {
    expect(logoUri('https://area.example.com', 'https://cdn.example.com/github.png')).toBe(
      'https://cdn.example.com/github.png',
    );
  });
});
