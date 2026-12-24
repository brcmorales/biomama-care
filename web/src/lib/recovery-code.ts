import { createHash, randomBytes } from 'node:crypto';

export const RECOVERY_CODE_PATTERN = /^[A-Za-z0-9_-]{43}$/;
export const createRecoveryCode = (): string => randomBytes(32).toString('base64url');
export const hashRecoveryCode = (code: string): string => createHash('sha256').update(code).digest('hex');
