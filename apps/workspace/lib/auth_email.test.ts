import { strict as assert } from 'node:assert';
import {
  AUTH_EMAIL_INVALID_MESSAGE,
  AUTH_EMAIL_TOO_LONG_MESSAGE,
  authEmailFormatError,
} from './auth_email';

assert.equal(authEmailFormatError('not-an-email'), AUTH_EMAIL_INVALID_MESSAGE);
assert.equal(authEmailFormatError('üser@example.com'), AUTH_EMAIL_INVALID_MESSAGE);
assert.equal(authEmailFormatError('user@example.com.'), AUTH_EMAIL_INVALID_MESSAGE);
assert.equal(authEmailFormatError('user@-example.com'), AUTH_EMAIL_INVALID_MESSAGE);
assert.equal(authEmailFormatError('user@example-.com'), AUTH_EMAIL_INVALID_MESSAGE);
assert.equal(authEmailFormatError(`${'a'.repeat(256)}@example.com`), AUTH_EMAIL_TOO_LONG_MESSAGE);

assert.equal(authEmailFormatError('person@example.com'), null);
assert.equal(authEmailFormatError('good.name+tag@example.co.uk'), null);
assert.equal(authEmailFormatError('.user@example.com'), null);
assert.equal(authEmailFormatError('user.@example.com'), null);

console.log('auth_email tests passed');
