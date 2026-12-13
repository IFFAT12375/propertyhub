import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { env } from '../config/env.js'
import * as aiController from '../controllers/ai.controller.js'
import softAuthenticate from '../middlewares/softAuthenticate.js'
import validate from '../middlewares/validate.js'
import AppError from '../utils/AppError.js'
import { chatBodySchema } from '../validators/ai.validators.js'

const router = Router()

// Protects the free-tier AI quota from a single visitor.
const aiRateLimit = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.AI_RATE_LIMIT_MAX,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler(_req, _res, next) {
    next(new AppError(429, 'AI_RATE_LIMIT_EXCEEDED', 'You have sent a lot of messages. Please wait a few minutes and try again.'))
  },
})

router.post('/chat', aiRateLimit, softAuthenticate, validate({ body: chatBodySchema }), aiController.chat)

export default router
