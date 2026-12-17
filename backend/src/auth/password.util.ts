import { createHash, randomBytes, randomInt } from 'node:crypto';

export const BCRYPT_COST = 12;

/**
 * "Session version": first 16 hex chars of sha256(passwordHash). It is embedded in every JWT;
 * changing the hash (new password, or a new random value for members) signs the account out
 * everywhere without a blacklist.
 */
export const passwordVersion = (passwordHash: string): string =>
  createHash('sha256').update(passwordHash).digest('hex').slice(0, 16);

/** Members have no password: a random value that can never match a bcrypt comparison. */
export const memberSecret = (): string => `!member:${randomBytes(32).toString('hex')}`;

/** Staff password rules. Returns a human-readable problem, or null when acceptable. */
export function staffPasswordProblem(password: string, username?: string): string | null {
  if (password.length < 12) return 'Use at least 12 characters';
  if (Buffer.byteLength(password, 'utf8') > 72) return 'Password is too long (72 bytes max)';
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
  if (classes < 3) return 'Use at least three of: lowercase, uppercase, digits, symbols';
  if (username && username.length >= 3 && password.toLowerCase().includes(username.toLowerCase())) {
    return 'The password must not contain the username';
  }
  return null;
}

const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnpqrstuvwxyz';
const DIGIT = '23456789';

/** A readable temporary password like "Kx7m-Pq4z-Wd9h" that passes the staff rules. */
export function temporaryPassword(): string {
  const pick = (set: string) => set[randomInt(set.length)];
  const group = () => {
    const chars = [pick(UPPER), pick(LOWER), pick(DIGIT), pick(LOWER + DIGIT)];
    for (let i = chars.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    return chars.join('');
  };
  return [group(), group(), group()].join('-');
}
