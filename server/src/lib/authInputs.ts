// A JSON body can hold objects and lists where text belongs. Turning one of those into
// text can throw, so anything that is not already text counts as empty.
const asText = (value: unknown) => (typeof value === 'string' ? value : '');

export const normalizeAccountText = (value: unknown) => asText(value).trim();

export const normalizeAccountKey = (value: unknown) => normalizeAccountText(value).toLowerCase();

export const readPassword = (value: unknown) => asText(value);

export const PASSWORD_MIN_LENGTH = 8;
// bcrypt ignores everything after 72 bytes, so a longer password would be weaker than it looks.
export const PASSWORD_MAX_BYTES = 72;

export const isValidNewPassword = (password: string) =>
  password.length >= PASSWORD_MIN_LENGTH && Buffer.byteLength(password, 'utf8') <= PASSWORD_MAX_BYTES;

// The passwords that top every leaked-password list (8+ characters, so the length rule alone
// lets them through). Guessing tools try these first; sign-up refuses them.
const COMMON_PASSWORDS = new Set([
  'password', 'password1', 'password12', 'password123', 'password!', 'passw0rd', 'p@ssw0rd', 'p@ssword',
  '12345678', '123456789', '1234567890', '123123123', '11111111', '00000000', '87654321', '12341234',
  'qwerty12', 'qwerty123', 'qwertyuiop', 'qwerty1234', '1q2w3e4r', '1qaz2wsx', 'zaq12wsx', 'asdfghjkl',
  'iloveyou', 'iloveyou1', 'sunshine', 'princess', 'football', 'baseball', 'welcome1', 'welcome123',
  'abc12345', 'abcd1234', 'abcdefgh', 'letmein1', 'trustno1', 'superman', 'starwars', 'whatever',
  'dragon123', 'monkey123', 'computer', 'internet', 'changeme', 'admin123', 'administrator', 'default1',
  'gaming123', 'dailybytes', 'dailybytes1',
]);

/** True for a password that is on every attacker's first-guess list. */
export const isCommonPassword = (password: string) => COMMON_PASSWORDS.has(password.trim().toLowerCase());

// New usernames use plain letters, digits, dot, dash and underscore. Look-alike letters from other
// alphabets (a Cyrillic "а" in "аlice") or invisible characters could otherwise copy someone's name.
// Accounts made before keep signing in as they are.
export const isValidNewUsername = (username: string) => /^[A-Za-z0-9](?:[A-Za-z0-9._-]{1,38})[A-Za-z0-9]$/.test(username);

const EMAIL_MAX_LENGTH = 254;

export const isValidEmail = (value: unknown) => {
  const email = normalizeAccountText(value);
  // Check the length first: the pattern takes seconds on a very long value.
  return email.length <= EMAIL_MAX_LENGTH && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

// Throwaway inbox services: sign-up needs a real address the reader keeps (Bryen, 2026-12-21).
// Exact domains and their subdomains. Not exhaustive; the confirmation email is the real check.
const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'mailinator.com', 'mailinator.net', 'guerrillamail.com', 'guerrillamail.net', 'guerrillamail.org', 'guerrillamailblock.com',
  'sharklasers.com', 'grr.la', 'pokemail.net', 'spam4.me', '10minutemail.com', '10minutemail.net', '10minmail.com',
  'temp-mail.org', 'temp-mail.io', 'tempmail.com', 'tempmail.net', 'tempmailo.com', 'tempail.com', 'tmpmail.org', 'tmpmail.net',
  'yopmail.com', 'yopmail.net', 'yopmail.fr', 'throwawaymail.com', 'trashmail.com', 'trashmail.net', 'trashmail.de',
  'getnada.com', 'nada.email', 'dispostable.com', 'maildrop.cc', 'mailnesia.com', 'mintemail.com', 'mohmal.com',
  'fakeinbox.com', 'fakemail.net', 'emailondeck.com', 'mailcatch.com', 'mytemp.email', 'burnermail.io', 'inboxkitten.com',
  'getairmail.com', 'discard.email', 'spamgourmet.com', 'mailpoof.com', 'moakt.com', 'tempinbox.com', 'emailfake.com',
  'crazymailing.com', 'mail.tm', 'mail.gw', 'tempr.email', 'byom.de', 'harakirimail.com', 'mvrht.net', 'example.com',
]);

/** True for an address at a throwaway inbox service. */
export const isDisposableEmail = (email: string) => {
  const domain = email.trim().toLowerCase().split('@').pop() || '';
  const parts = domain.split('.');
  for (let i = 0; i < parts.length - 1; i += 1) {
    if (DISPOSABLE_EMAIL_DOMAINS.has(parts.slice(i).join('.'))) return true;
  }
  return false;
};
