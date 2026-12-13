import { z } from 'zod'

export const chatBodySchema = z.object({
  messages: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string().trim().min(1).max(2000),
  }).strict()).min(1).max(20),
}).strict().refine(
  ({ messages }) => messages.at(-1)?.role === 'user',
  { message: 'The last message must come from the user.', path: ['messages'] },
)
