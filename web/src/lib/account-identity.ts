import { z } from 'zod';

// Stable, unambiguous aliases; email addresses never overlap the alias namespace.
const ALIAS = /^[A-Za-z0-9][A-Za-z0-9_.-]{2,31}$/;
export const usernameSchema = z.string().trim().regex(ALIAS).transform((v) => v.toLowerCase());
export const emailSchema = z.string().trim().toLowerCase().email().max(254);
export const identifierSchema = z.union([usernameSchema, emailSchema]);
export const identifierWhere = (identifier: string) =>
  identifier.includes('@') ? { email: identifier } : { username: identifier };
