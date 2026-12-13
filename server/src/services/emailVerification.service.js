import { randomBytes } from 'node:crypto'
import EmailVerificationToken from '../models/EmailVerificationToken.js'
import User from '../models/User.js'
import { env } from '../config/env.js'
import AppError from '../utils/AppError.js'
import { hashToken } from '../utils/tokens.js'
import { sendAccountVerification } from './email.service.js'

const cleanupGracePeriodMs = 24 * 60 * 60 * 1000
const loginResendCooldownMs = 60 * 1000

export async function sendVerification(user) {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + env.EMAIL_VERIFICATION_TTL_MINUTES * 60 * 1000)
  await EmailVerificationToken.deleteMany({ user: user._id })
  await EmailVerificationToken.create({
    user: user._id,
    tokenHash: hashToken(token),
    expiresAt,
    cleanupAt: new Date(expiresAt.getTime() + cleanupGracePeriodMs),
  })

  const verificationUrl = new URL('/verify-email', env.PUBLIC_WEB_URL)
  verificationUrl.searchParams.set('token', token)
  return sendAccountVerification({
    email: user.email,
    verificationUrl: verificationUrl.toString(),
  })
}

export async function verifyEmail(token) {
  const tokenHash = hashToken(token)
  const record = await EmailVerificationToken.findOne({ tokenHash })
  if (!record) {
    throw new AppError(400, 'EMAIL_VERIFICATION_TOKEN_INVALID', 'This verification link is invalid or has already been used.')
  }
  if (record.expiresAt <= new Date()) {
    throw new AppError(410, 'EMAIL_VERIFICATION_TOKEN_EXPIRED', 'This verification link has expired. Request a new link to continue.')
  }

  const consumed = await EmailVerificationToken.findOneAndDelete({
    _id: record._id,
    expiresAt: { $gt: new Date() },
  })
  if (!consumed) {
    throw new AppError(400, 'EMAIL_VERIFICATION_TOKEN_INVALID', 'This verification link is invalid or has already been used.')
  }

  const user = await User.findById(record.user)
  if (!user) {
    throw new AppError(400, 'EMAIL_VERIFICATION_TOKEN_INVALID', 'This verification link is invalid or has already been used.')
  }
  if (user.emailVerifiedAt === null) {
    user.emailVerifiedAt = new Date()
    await user.save()
  }
  await EmailVerificationToken.deleteMany({ user: user._id })
  return { emailVerified: true, email: user.email }
}

export async function resendVerification(email) {
  const user = await User.findOne({ email })
  if (!user || user.emailVerifiedAt !== null) return false
  return sendVerification(user)
}

// Called when an unverified user signs in with a correct password. A fresh link is
// sent automatically, but at most once per cooldown window so repeated login
// attempts cannot flood the inbox.
export async function sendVerificationOnLogin(user) {
  const recentToken = await EmailVerificationToken.findOne({
    user: user._id,
    createdAt: { $gt: new Date(Date.now() - loginResendCooldownMs) },
  })
  if (recentToken) return true
  return sendVerification(user)
}
