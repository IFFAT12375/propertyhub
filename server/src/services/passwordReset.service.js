import { randomBytes } from 'node:crypto'
import AuthSession from '../models/AuthSession.js'
import PasswordResetToken from '../models/PasswordResetToken.js'
import User from '../models/User.js'
import { env } from '../config/env.js'
import { logger } from '../config/logger.js'
import AppError from '../utils/AppError.js'
import { hashToken } from '../utils/tokens.js'
import { sendPasswordReset } from './email.service.js'

const cleanupGracePeriodMs = 24 * 60 * 60 * 1000
const requestCooldownMs = 60 * 1000

function invalidTokenError() {
  return new AppError(400, 'PASSWORD_RESET_TOKEN_INVALID', 'This password reset link is invalid or has already been used.')
}

// Always resolves without revealing whether the email belongs to an account,
// so the endpoint cannot be used to discover registered addresses.
export async function requestPasswordReset(email) {
  const user = await User.findOne({ email })
  if (!user || user.accountStatus !== 'active') return

  const recentToken = await PasswordResetToken.findOne({
    user: user._id,
    createdAt: { $gt: new Date(Date.now() - requestCooldownMs) },
  })
  if (recentToken) return

  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + env.PASSWORD_RESET_TTL_MINUTES * 60 * 1000)
  await PasswordResetToken.deleteMany({ user: user._id })
  await PasswordResetToken.create({
    user: user._id,
    tokenHash: hashToken(token),
    expiresAt,
    cleanupAt: new Date(expiresAt.getTime() + cleanupGracePeriodMs),
  })

  const resetUrl = new URL('/reset-password', env.PUBLIC_WEB_URL)
  resetUrl.searchParams.set('token', token)
  try {
    await sendPasswordReset({ email: user.email, resetUrl: resetUrl.toString() })
  } catch (error) {
    logger.error({
      message: 'Password reset email could not be sent',
      userId: user.id,
      errorName: error.name,
      errorCode: error.code,
    })
  }
}

export async function resetPassword(token, password) {
  const tokenHash = hashToken(token)
  const record = await PasswordResetToken.findOne({ tokenHash })
  if (!record) throw invalidTokenError()
  if (record.expiresAt <= new Date()) {
    throw new AppError(410, 'PASSWORD_RESET_TOKEN_EXPIRED', 'This password reset link has expired. Request a new link to continue.')
  }

  // Deleting atomically guarantees the link works only once, even under concurrent requests.
  const consumed = await PasswordResetToken.findOneAndDelete({
    _id: record._id,
    expiresAt: { $gt: new Date() },
  })
  if (!consumed) throw invalidTokenError()

  const user = await User.findById(record.user)
  if (!user) throw invalidTokenError()

  user.passwordHash = await User.hashPassword(password)
  // Opening the emailed link proves the user controls the inbox.
  if (user.emailVerifiedAt === null) user.emailVerifiedAt = new Date()
  await user.save()

  // Sign the account out everywhere so a leaked old password or session stops working.
  await Promise.all([
    AuthSession.updateMany(
      { user: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    ),
    PasswordResetToken.deleteMany({ user: user._id }),
  ])

  return { passwordReset: true, email: user.email }
}
