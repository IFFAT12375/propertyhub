import AuthSession from '../models/AuthSession.js'
import SellerApplication from '../models/SellerApplication.js'
import User from '../models/User.js'
import { env } from '../config/env.js'
import AppError from '../utils/AppError.js'
import { logger } from '../config/logger.js'
import {
  createAccessToken,
  createOpaqueToken,
  hashToken,
} from '../utils/tokens.js'
import * as emailVerificationService from './emailVerification.service.js'
import { normalizePhone } from '../utils/phone.js'

const publicUserFields = 'name email phone role signupType accountStatus emailVerifiedAt createdAt updatedAt'

function serializeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    signupType: user.signupType,
    accountStatus: user.accountStatus,
    emailVerifiedAt: user.emailVerifiedAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  }
}

export function emailAlreadyRegistered() {
  return new AppError(409, 'EMAIL_ALREADY_REGISTERED', 'An account with this email already exists. Please use a different email.')
}

export function phoneAlreadyRegistered() {
  return new AppError(409, 'PHONE_ALREADY_REGISTERED', 'An account with this phone number already exists. Please use a different phone number.')
}

function createExpiry() {
  return new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000)
}

async function issueSession(user) {
  const refreshToken = createOpaqueToken()
  const session = await AuthSession.create({
    user: user._id,
    refreshTokenHash: hashToken(refreshToken),
    expiresAt: createExpiry(),
  })
  return {
    accessToken: createAccessToken(user.id, session.id),
    refreshToken,
    user: serializeUser(user),
  }
}

export async function register({
  name,
  email,
  phone,
  password,
  signupType = 'user',
  sellerApplication,
}) {
  const normalizedPhone = normalizePhone(phone)
  const [emailTaken, phoneTaken] = await Promise.all([
    User.exists({ email }),
    normalizedPhone ? User.exists({ phone: normalizedPhone }) : null,
  ])
  if (emailTaken) throw emailAlreadyRegistered()
  if (phoneTaken) throw phoneAlreadyRegistered()

  const passwordHash = await User.hashPassword(password)
  try {
    const user = await User.create({
      name,
      email,
      phone,
      passwordHash,
      signupType,
      emailVerifiedAt: null,
    })

    let application = null
    if (signupType === 'seller') {
      try {
        application = await SellerApplication.create({
          ...sellerApplication,
          applicant: user._id,
        })
      } catch (error) {
        try {
          const rollback = await User.deleteOne({ _id: user._id })
          if (rollback.deletedCount !== 1) {
            logger.error({
              message: 'Could not roll back account after seller application registration failed',
              userId: user.id,
            })
          }
        } catch (rollbackError) {
          logger.error({
            message: 'Could not roll back account after seller application registration failed',
            userId: user.id,
            errorName: rollbackError.name,
            errorCode: rollbackError.code,
          })
        }
        throw error
      }
    }

    let verificationEmailSent = false
    try {
      verificationEmailSent = await emailVerificationService.sendVerification(user)
    } catch (error) {
      logger.error({
        message: 'Registration created but account verification email could not be sent',
        userId: user.id,
        errorName: error.name,
        errorCode: error.code,
      })
    }

    return {
      user: serializeUser(user),
      sellerApplication: application
        ? { id: application.id, status: application.status, createdAt: application.createdAt }
        : null,
      verificationEmailSent,
    }
  } catch (error) {
    // A concurrent registration can still win the race; the unique indexes catch it here.
    if (error.code === 11000 && error.keyPattern?.email) throw emailAlreadyRegistered()
    if (error.code === 11000 && error.keyPattern?.phone) throw phoneAlreadyRegistered()
    throw error
  }
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash')
  if (!user || !(await user.verifyPassword(password))) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.')
  }
  // Administrators are created by the bootstrap script and never need email verification.
  if (user.emailVerifiedAt === null && user.role !== 'admin') {
    let verificationEmailSent = false
    try {
      verificationEmailSent = await emailVerificationService.sendVerificationOnLogin(user)
    } catch (error) {
      logger.error({
        message: 'Login blocked for unverified account and verification email could not be sent',
        userId: user.id,
        errorName: error.name,
        errorCode: error.code,
      })
    }
    throw new AppError(
      403,
      'EMAIL_NOT_VERIFIED',
      verificationEmailSent
        ? 'Your email is not verified yet. We sent a verification link to your inbox. Open it, then log in again.'
        : 'Verify your email address before signing in.',
      { verificationEmailSent },
    )
  }
  return issueSession(user)
}

export async function verifyEmail(token) {
  return emailVerificationService.verifyEmail(token)
}

export async function resendEmailVerification(email) {
  await emailVerificationService.resendVerification(email)
}

export async function refresh(refreshToken) {
  if (!refreshToken) {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'A valid refresh token is required.')
  }

  const currentTokenHash = hashToken(refreshToken)
  const currentSession = await AuthSession.findOne({
    refreshTokenHash: currentTokenHash,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  })

  if (!currentSession) {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'A valid refresh token is required.')
  }

  const user = await User.findById(currentSession.user).select(publicUserFields)
  if (!user) {
    await AuthSession.updateOne(
      { _id: currentSession._id, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    )
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'A valid refresh token is required.')
  }

  const replacementToken = createOpaqueToken()
  const rotatedSession = await AuthSession.findOneAndUpdate(
    {
      _id: currentSession._id,
      refreshTokenHash: currentTokenHash,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    },
    {
      $set: {
        refreshTokenHash: hashToken(replacementToken),
        expiresAt: createExpiry(),
      },
    },
    { returnDocument: 'after', runValidators: true },
  )

  if (!rotatedSession) {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'A valid refresh token is required.')
  }

  return {
    accessToken: createAccessToken(user.id, rotatedSession.id),
    refreshToken: replacementToken,
    user: serializeUser(user),
  }
}

export async function logout(refreshToken) {
  if (!refreshToken) return
  await AuthSession.updateOne(
    { refreshTokenHash: hashToken(refreshToken), revokedAt: null },
    { $set: { revokedAt: new Date() } },
  )
}
