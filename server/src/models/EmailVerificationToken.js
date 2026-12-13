import mongoose from 'mongoose'

const emailVerificationTokenSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },
    tokenHash: { type: String, required: true, select: false },
    expiresAt: { type: Date, required: true },
    cleanupAt: { type: Date, required: true },
  },
  { timestamps: true, versionKey: false },
)

emailVerificationTokenSchema.index({ tokenHash: 1 }, { unique: true })
emailVerificationTokenSchema.index({ cleanupAt: 1 }, { expireAfterSeconds: 0 })

const EmailVerificationToken = mongoose.model(
  'EmailVerificationToken',
  emailVerificationTokenSchema,
)
export default EmailVerificationToken
