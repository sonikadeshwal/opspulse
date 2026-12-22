import { z } from 'zod';
import { INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../models/Incident.js';

const objectIdRegex = /^[a-f\d]{24}$/i;

export const createIncidentSchema = z.object({
  title: z.string().trim().min(4, 'Title must be at least 4 characters').max(140),
  summary: z.string().trim().min(8, 'Summary must be at least 8 characters').max(1200),
  serviceId: z.string().regex(objectIdRegex, 'Please select a valid service'),
  severity: z.enum(INCIDENT_SEVERITIES).default('medium'),
  assignee: z.string().trim().max(80).optional().default('Unassigned'),
});

export const updateIncidentSchema = z
  .object({
    title: z.string().trim().min(4).max(140).optional(),
    summary: z.string().trim().min(8).max(1200).optional(),
    serviceId: z.string().regex(objectIdRegex, 'Invalid service ID').optional(),
    severity: z.enum(INCIDENT_SEVERITIES).optional(),
    status: z.enum(INCIDENT_STATUSES).optional(),
    assignee: z.string().trim().max(80).optional(),
    rootCause: z.string().trim().max(1200).optional(),
    note: z.string().trim().max(600).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const addTimelineNoteSchema = z.object({
  note: z.string().trim().min(2, 'Update note must be at least 2 characters').max(600),
  status: z.enum(INCIDENT_STATUSES).optional(),
});
