import mongoose from 'mongoose'

const searchHistorySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },
    filters: {
      area: { type: String, default: null },
      category: { type: String, default: null },
      type: { type: String, default: null },
      purpose: { type: String, default: null },
      minPrice: { type: Number, default: null },
      maxPrice: { type: Number, default: null },
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 180 * 24 * 60 * 60 * 1000),
    },
  },
  { timestamps: true, versionKey: false },
)

searchHistorySchema.index({ user: 1, createdAt: -1 })
searchHistorySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

const SearchHistory = mongoose.model('SearchHistory', searchHistorySchema)
export default SearchHistory
