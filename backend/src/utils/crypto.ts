import crypto from 'crypto';

export function generateUUID(): string {
  return crypto.randomUUID();
}

export function generateRandomString(length: number = 32): string {
  return crypto.randomBytes(length).toString('hex');
}

export function hashString(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}
