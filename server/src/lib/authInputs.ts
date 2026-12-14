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

const EMAIL_MAX_LENGTH = 254;

export const isValidEmail = (value: unknown) => {
  const email = normalizeAccountText(value);
  // Check the length first: the pattern takes seconds on a very long value.
  return email.length <= EMAIL_MAX_LENGTH && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};
