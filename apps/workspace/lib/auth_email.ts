/** Same message Supabase Auth returns from createUser for a bad address. */
export const AUTH_EMAIL_INVALID_MESSAGE =
  'Unable to validate email address: invalid format';

export const AUTH_EMAIL_TOO_LONG_MESSAGE = 'An email address is too long';

export const AUTH_EMAIL_ALREADY_EXISTS_MESSAGE =
  'User with this email already exists';

/**
 * WHATWG valid-email pattern used by Supabase Auth (checkmail.ValidateFormat).
 * The invite form's looser check lets addresses through that fail when the
 * invite is accepted.
 */
const AUTH_EMAIL_PATTERN =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

export function normalizeAuthEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Null when Supabase Auth will accept the address format. */
export function authEmailFormatError(email: string): string | null {
  const value = email.trim();
  if (!value || value.length > 255) {
    return value.length > 255
      ? AUTH_EMAIL_TOO_LONG_MESSAGE
      : AUTH_EMAIL_INVALID_MESSAGE;
  }
  if (!AUTH_EMAIL_PATTERN.test(value)) return AUTH_EMAIL_INVALID_MESSAGE;
  return null;
}
