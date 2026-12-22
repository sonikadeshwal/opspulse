import { z } from 'zod';
import { SERVICE_ENVIRONMENTS, SERVICE_STATUSES } from '../models/Service.js';

const optionalUrl = z
  .string()
  .trim()
  .refine(
    (val) => val === '' || /^https?:\/\/.+/i.test(val),
    'Repository URL must start with http:// or https://'
  )
  .optional()
  .default('');

export const createServiceSchema = z.object({
  name: z.string().trim().min(2, 'Service name must be at least 2 characters').max(80),
  environment: z.enum(SERVICE_ENVIRONMENTS).default('production'),
  status: z.enum(SERVICE_STATUSES).default('operational'),
  owner: z.string().trim().min(2, 'Owner is required').max(80),
  repoUrl: optionalUrl,
  description: z.string().trim().max(400).optional().default(''),
});

export const updateServiceSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    environment: z.enum(SERVICE_ENVIRONMENTS).optional(),
    status: z.enum(SERVICE_STATUSES).optional(),
    owner: z.string().trim().min(2).max(80).optional(),
    repoUrl: z
      .string()
      .trim()
      .refine(
        (val) => val === '' || /^https?:\/\/.+/i.test(val),
        'Repository URL must start with http:// or https://'
      )
      .optional(),
    description: z.string().trim().max(400).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });
