import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { normalizePhone } from '../utils/phone.js'

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 32,
      default: '',
      set: normalizePhone,
    },
    role: {
      type: String,
      enum: ['user', 'seller', 'admin'],
      default: 'user',
      required: true,
    },
    signupType: {
      type: String,
      enum: ['user', 'seller'],
      default: 'user',
      required: true,
    },
    accountStatus: {
      type: String,
      enum: ['active', 'suspended'],
      default: 'active',
      required: true,
    },
    emailVerifiedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true, versionKey: false },
)

userSchema.index({ email: 1 }, { unique: true })
// Phone is optional, so uniqueness only applies to accounts that actually have one.
userSchema.index(
  { phone: 1 },
  { unique: true, partialFilterExpression: { phone: { $type: 'string', $gt: '' } } },
)
userSchema.index({ role: 1, accountStatus: 1, createdAt: -1 })

userSchema.statics.hashPassword = function hashPassword(password) {
  return bcrypt.hash(password, 12)
}

userSchema.methods.verifyPassword = function verifyPassword(password) {
  if (!this.passwordHash) return false
  return bcrypt.compare(password, this.passwordHash)
}

const User = mongoose.model('User', userSchema)
export default User
