import { z } from 'zod'
import { paginationQuerySchema } from './common.validators.js'

export const listNotificationsQuerySchema = paginationQuerySchema.extend({
  unreadOnly: z.stringbool().optional(),
}).strict()
