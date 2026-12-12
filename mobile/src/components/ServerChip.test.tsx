import { serverHost } from './ServerChip';

describe('serverHost', () => {
  test.each([
    ['https://area.example.com', 'area.example.com'],
    ['http://192.168.1.20:8080', '192.168.1.20:8080'],
    ['https://example.com/area/api', 'example.com'],
  ])('%s shows %s', (address, expected) => {
    expect(serverHost(address)).toBe(expected);
  });
});
