import { Router } from 'express'
import adminRoutes from './admin.routes.js'
import aiRoutes from './ai.routes.js'
import authRoutes from './auth.routes.js'
import favoriteRoutes from './favorite.routes.js'
import inquiryRoutes from './inquiry.routes.js'
import notificationRoutes from './notification.routes.js'
import placesRoutes from './places.routes.js'
import recommendationRoutes from './recommendation.routes.js'
import sellerApplicationRoutes from './sellerApplication.routes.js'
import propertyRoutes from './property.routes.js'
import userRoutes from './user.routes.js'

const router = Router()

router.use('/auth', authRoutes)
router.use('/users', userRoutes)
router.use('/favorites', favoriteRoutes)
router.use('/inquiries', inquiryRoutes)
router.use('/seller-applications', sellerApplicationRoutes)
router.use('/properties', propertyRoutes)
router.use('/admin', adminRoutes)
router.use('/ai', aiRoutes)
router.use('/recommendations', recommendationRoutes)
router.use('/notifications', notificationRoutes)
router.use('/places', placesRoutes)

export default router
