import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  SERVER_ADDRESS_KEY,
  loadServerAddress,
  normalizeServerAddress,
  saveServerAddress,
} from './serverAddress';

describe('normalizeServerAddress', () => {
  test.each([
    ['https://area.example.com', 'https://area.example.com'],
    ['http://192.168.1.10:8080', 'http://192.168.1.10:8080'],
    ['http://localhost:8080', 'http://localhost:8080'],
    ['HTTPS://Area.Example.com', 'HTTPS://Area.Example.com'],
    ['http://[::1]:8080', 'http://[::1]:8080'],
    ['https://example.com/area/api', 'https://example.com/area/api'],
    ['  https://area.example.com/  ', 'https://area.example.com'],
    ['https://area.example.com///', 'https://area.example.com'],
  ])('accepts %j', (input, expected) => {
    expect(normalizeServerAddress(input)).toBe(expected);
  });

  test.each([
    '',
    '   ',
    'area.example.com',
    'ftp://area.example.com',
    'https://',
    'https:/area.example.com',
    'https://area example.com',
    'https://area.example.com:0',
    'https://area.example.com:70000',
    'https://area.example.com:port',
    'https://area.example.com?x=1',
    'https://area.example.com#top',
  ])('rejects %j', (input) => {
    expect(normalizeServerAddress(input)).toBeNull();
  });
});

describe('server address storage', () => {
  beforeEach(() => AsyncStorage.clear());

  test('returns null when nothing is saved', async () => {
    expect(await loadServerAddress()).toBeNull();
  });

  test('loads the saved address', async () => {
    await saveServerAddress('https://area.example.com');
    expect(await AsyncStorage.getItem(SERVER_ADDRESS_KEY)).toBe('https://area.example.com');
    expect(await loadServerAddress()).toBe('https://area.example.com');
  });
});
