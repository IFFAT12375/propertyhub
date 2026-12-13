import { z } from 'zod'
import { lahoreAreas, propertyTypes } from '../config/propertyOptions.js'

const optionalAmount = z.coerce.number().finite().min(0).nullable().optional()

export const updatePreferencesBodySchema = z.object({
  purpose: z.enum(['sale', 'rent']).nullable().optional(),
  areas: z.array(z.enum(lahoreAreas)).max(lahoreAreas.length).optional(),
  types: z.array(z.enum(propertyTypes)).max(propertyTypes.length).optional(),
  budgetMin: optionalAmount,
  budgetMax: optionalAmount,
  minBedrooms: z.coerce.number().int().min(0).max(20).nullable().optional(),
  requirements: z.string().trim().max(500).optional(),
  alertsEnabled: z.boolean().optional(),
  emailAlerts: z.boolean().optional(),
}).strict().refine(
  ({ budgetMin, budgetMax }) => budgetMin == null || budgetMax == null || budgetMin <= budgetMax,
  { message: 'Minimum budget cannot be higher than maximum budget.', path: ['budgetMin'] },
)

export const recommendationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(30).default(12),
}).strict()
