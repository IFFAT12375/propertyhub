import mongoose from 'mongoose'

// Cached OpenStreetMap results for a rounded map point, so each listing asks
// the public Overpass servers once a week at most.
const nearbyPlacesCacheSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    places: { type: Array, default: [] },
    // Refreshed after freshUntil; kept until expiresAt as a fallback for when
    // every Overpass server is down.
    freshUntil: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
)

nearbyPlacesCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

const NearbyPlacesCache = mongoose.model('NearbyPlacesCache', nearbyPlacesCacheSchema)
export default NearbyPlacesCache
