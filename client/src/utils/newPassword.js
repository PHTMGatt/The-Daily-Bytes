// The server counts bytes, because bcrypt ignores everything after 72 of them.
export const isPasswordTooLong = (password) => new TextEncoder().encode(password).length > 72;
