import { readFileSync } from 'fs';
import { join } from 'path';

/** Opens public/open.html, the page that email links from the iPhone app lead to. */
const openPage = (address: string): { text: string; link: string | null } => {
  const read = (file: string) => readFileSync(join(__dirname, '../../public', file), 'utf8');
  window.history.replaceState(null, '', address);
  document.body.innerHTML = /<body>([\s\S]*)<\/body>/.exec(read('open.html'))?.[1] ?? '';
  new Function(read('open.js'))();
  const visible = !document.getElementById('action')?.hidden;
  return {
    text: document.body.textContent ?? '',
    link: visible ? (document.getElementById('open')?.getAttribute('href') ?? null) : null,
  };
};

it('passes the code on to the app', () => {
  const confirmed = openPage('/open/confirmed?code=abc-1');
  expect(confirmed.text).toContain('Your email is confirmed');
  expect(confirmed.link).toBe('intensely://confirmed?code=abc-1');

  const reset = openPage('/open/reset-password?code=abc%262');
  expect(reset.text).toContain('Choose a new password');
  expect(reset.link).toBe('intensely://reset-password?code=abc%262');
});

it('explains an expired link and offers no button', () => {
  for (const address of ['/open/confirmed?error_code=otp_expired', '/open/reset-password#error_code=otp_expired']) {
    const { text, link } = openPage(address);
    expect(text).toContain("This link didn't work");
    expect(link).toBeNull();
  }
});
