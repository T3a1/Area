import { MailConfig } from './mail-config.js';

describe('MailConfig.confirmationUrl', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('points to the /confirm page of the web client', () => {
    vi.stubEnv('WEB_BASE_URL', '');

    expect(new MailConfig().confirmationUrl('a+b')).toBe(
      'http://localhost:8081/confirm?token=a%2Bb',
    );
  });

  it('uses WEB_BASE_URL without a trailing slash', () => {
    vi.stubEnv('WEB_BASE_URL', 'https://area.example/');

    expect(new MailConfig().confirmationUrl('t')).toBe(
      'https://area.example/confirm?token=t',
    );
  });
});
