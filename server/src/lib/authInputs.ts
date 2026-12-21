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

const EMAIL_MAX_LENGTH = 254;

export const isValidEmail = (value: unknown) => {
  const email = normalizeAccountText(value);
  // Check the length first: the pattern takes seconds on a very long value.
  return email.length <= EMAIL_MAX_LENGTH && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};
