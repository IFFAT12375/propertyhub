import { Router } from 'express'
import * as recommendationController from '../controllers/recommendation.controller.js'
import authenticate from '../middlewares/authenticate.js'
import validate from '../middlewares/validate.js'
import {
  recommendationQuerySchema,
  updatePreferencesBodySchema,
} from '../validators/recommendation.validators.js'

const router = Router()

router.use(authenticate)
router.get('/', validate({ query: recommendationQuerySchema }), recommendationController.getRecommendations)
router.get('/preferences', recommendationController.getPreferences)
router.patch('/preferences', validate({ body: updatePreferencesBodySchema }), recommendationController.updatePreferences)

export default router
