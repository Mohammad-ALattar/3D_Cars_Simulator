import { z } from 'zod';

import { passwordSchema } from '@/config/auth';

/**
 * Shared by the client form and the server action. Messages are keys into
 * inviteMessages.validation, translated where they are shown.
 */
export const newAccountSchema = z
  .object({
    name: z.string().trim().min(1, 'name_required').max(100),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'passwords_mismatch',
  });

export const existingAccountSchema = z.object({
  password: z.string().min(1).max(128),
});

export type NewAccountValues = z.infer<typeof newAccountSchema>;
export type ExistingAccountValues = z.infer<typeof existingAccountSchema>;
