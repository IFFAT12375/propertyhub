import User from '../models/User.js'
import AppError from '../utils/AppError.js'
import { normalizePhone } from '../utils/phone.js'

export function serializeUser(user) {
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

export function getCurrentUser(user) {
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'The account could not be found.')
  }
  return serializeUser(user)
}

function phoneInUse() {
  return new AppError(409, 'PHONE_ALREADY_REGISTERED', 'An account with this phone number already exists. Please use a different phone number.')
}

export async function updateCurrentUser(user, updates) {
  const phone = normalizePhone(updates.phone)
  if (phone && phone !== user.phone && await User.exists({ phone, _id: { $ne: user._id } })) {
    throw phoneInUse()
  }
  Object.assign(user, updates)
  try {
    await user.save()
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.phone) throw phoneInUse()
    throw error
  }
  return serializeUser(user)
}
