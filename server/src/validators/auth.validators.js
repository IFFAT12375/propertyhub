import { z } from 'zod'
import { createSellerApplicationBodySchema } from './sellerApplication.validators.js'

const emailSchema = z.string().trim().email().max(254).transform((email) => email.toLowerCase())
const phoneSchema = z.string().trim().min(7).max(32)
const passwordSchema = z
  .string()
  .min(8)
  .max(72)
  .refine((password) => Buffer.byteLength(password, 'utf8') <= 72, {
    message: 'Password must be no more than 72 bytes.',
  })

export const registerBodySchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: emailSchema,
  phone: phoneSchema.optional().default(''),
  password: passwordSchema,
  signupType: z.enum(['user', 'seller']).default('user'),
  sellerApplication: createSellerApplicationBodySchema.optional(),
}).strict().superRefine((registration, context) => {
  if (registration.signupType === 'seller' && !registration.sellerApplication) {
    context.addIssue({
      code: 'custom',
      path: ['sellerApplication'],
      message: 'Seller details are required when registering as a seller.',
    })
  }
  if (registration.signupType === 'seller' && !registration.phone) {
    context.addIssue({
      code: 'custom',
      path: ['phone'],
      message: 'A phone number is required for seller registration.',
    })
  }
  if (registration.signupType === 'user' && registration.sellerApplication) {
    context.addIssue({
      code: 'custom',
      path: ['sellerApplication'],
      message: 'Seller details can only be provided when registering as a seller.',
    })
  }
})

export const loginBodySchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(72),
}).strict()

export const resendEmailVerificationBodySchema = z.object({
  email: emailSchema,
}).strict()

export const verifyEmailBodySchema = z.object({
  token: z.string().min(32).max(128),
}).strict()

export const forgotPasswordBodySchema = z.object({
  email: emailSchema,
}).strict()

export const resetPasswordBodySchema = z.object({
  token: z.string().min(32).max(128),
  password: passwordSchema,
}).strict()
