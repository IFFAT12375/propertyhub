import mongoose from 'mongoose'

const passwordResetTokenSchema = new mongoose.Schema(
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

passwordResetTokenSchema.index({ tokenHash: 1 }, { unique: true })
passwordResetTokenSchema.index({ user: 1, createdAt: -1 })
passwordResetTokenSchema.index({ cleanupAt: 1 }, { expireAfterSeconds: 0 })

const PasswordResetToken = mongoose.model('PasswordResetToken', passwordResetTokenSchema)
export default PasswordResetToken
