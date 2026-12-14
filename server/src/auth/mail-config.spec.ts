import { MailConfig } from './mail-config.js';

describe('MailConfig.confirmationUrl', () => {
  const saved = process.env.WEB_BASE_URL;

  afterEach(() => {
    if (saved === undefined) delete process.env.WEB_BASE_URL;
    else process.env.WEB_BASE_URL = saved;
  });

  it('links to the confirm page of the web client', () => {
    delete process.env.WEB_BASE_URL;
    expect(new MailConfig().confirmationUrl('XjgouQNjqq_-8YdzvdL')).toBe(
      'http://localhost:8081/confirm?token=XjgouQNjqq_-8YdzvdL',
    );
  });

  it('uses WEB_BASE_URL without its trailing slash and encodes the token', () => {
    process.env.WEB_BASE_URL = 'https://area.example.com/';
    expect(new MailConfig().confirmationUrl('a+b/c')).toBe(
      'https://area.example.com/confirm?token=a%2Bb%2Fc',
    );
  });
});
