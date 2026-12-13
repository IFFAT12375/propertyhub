import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { env } from '../config/env.js'
import * as placesController from '../controllers/places.controller.js'
import validate from '../middlewares/validate.js'
import AppError from '../utils/AppError.js'
import { nearbyPlacesQuerySchema } from '../validators/places.validators.js'

const router = Router()

// Uncached lookups hit shared public map servers, so keep one visitor modest.
const placesRateLimit = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler(_req, _res, next) {
    next(new AppError(429, 'PLACES_RATE_LIMIT_EXCEEDED', 'Too many map lookups. Please wait a few minutes.'))
  },
})

router.get('/nearby', placesRateLimit, validate({ query: nearbyPlacesQuerySchema }), placesController.getNearbyPlaces)

export default router
