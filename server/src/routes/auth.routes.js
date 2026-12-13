import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { env } from '../config/env.js'
import * as authController from '../controllers/auth.controller.js'
import authenticate from '../middlewares/authenticate.js'
import validate from '../middlewares/validate.js'
import AppError from '../utils/AppError.js'
import {
  forgotPasswordBodySchema,
  loginBodySchema,
  registerBodySchema,
  resendEmailVerificationBodySchema,
  resetPasswordBodySchema,
  verifyEmailBodySchema,
} from '../validators/auth.validators.js'

const router = Router()
const authRateLimit = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler(_req, _res, next) {
    next(new AppError(
      429,
      'AUTH_RATE_LIMIT_EXCEEDED',
      'Too many authentication attempts. Please try again later.',
    ))
  },
})

router.post('/register', authRateLimit, validate({ body: registerBodySchema }), authController.register)
router.post('/login', authRateLimit, validate({ body: loginBodySchema }), authController.login)
router.post('/email/verify', authRateLimit, validate({ body: verifyEmailBodySchema }), authController.verifyEmail)
router.post('/email/resend', authRateLimit, validate({ body: resendEmailVerificationBodySchema }), authController.resendEmailVerification)
router.post('/password/forgot', authRateLimit, validate({ body: forgotPasswordBodySchema }), authController.forgotPassword)
router.post('/password/reset', authRateLimit, validate({ body: resetPasswordBodySchema }), authController.resetPassword)
router.post('/refresh', authController.refresh)
router.post('/logout', authController.logout)

export default router
