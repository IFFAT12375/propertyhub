import Favorite from '../models/Favorite.js'
import Property from '../models/Property.js'
import PropertyPreference from '../models/PropertyPreference.js'
import SearchHistory from '../models/SearchHistory.js'
import { logger } from '../config/logger.js'
import { serializeProperty } from './property.service.js'

const searchHistoryLimit = 20
const candidateLimit = 300
const stopWords = new Set([
  'with', 'that', 'this', 'have', 'near', 'from', 'want', 'need', 'looking',
  'should', 'would', 'like', 'some', 'good', 'nice', 'property', 'house', 'home',
])

const preferenceFields = 'purpose areas types budgetMin budgetMax minBedrooms requirements alertsEnabled emailAlerts'

function serializePreferences(preference) {
  return {
    purpose: preference?.purpose ?? null,
    areas: preference?.areas ?? [],
    types: preference?.types ?? [],
    budgetMin: preference?.budgetMin ?? null,
    budgetMax: preference?.budgetMax ?? null,
    minBedrooms: preference?.minBedrooms ?? null,
    requirements: preference?.requirements ?? '',
    alertsEnabled: preference?.alertsEnabled ?? true,
    emailAlerts: preference?.emailAlerts ?? false,
  }
}

export async function getPreferences(userId) {
  const preference = await PropertyPreference.findOne({ user: userId }).select(preferenceFields).lean()
  return serializePreferences(preference)
}

export async function updatePreferences(userId, updates) {
  const preference = await PropertyPreference.findOneAndUpdate(
    { user: userId },
    { $set: updates, $setOnInsert: { user: userId } },
    { upsert: true, returnDocument: 'after', runValidators: true },
  ).select(preferenceFields).lean()
  return serializePreferences(preference)
}

// Stores the filters a signed-in user searched with. Never throws: search must
// keep working even if history cannot be written.
export async function recordSearch(userId, query) {
  const filters = {
    area: query.area ?? null,
    category: query.category ?? null,
    type: query.type ?? null,
    purpose: query.purpose ?? null,
    minPrice: query.minPrice ?? null,
    maxPrice: query.maxPrice ?? null,
  }
  if (Object.values(filters).every((value) => value === null)) return
  try {
    await SearchHistory.create({ user: userId, filters })
    const stale = await SearchHistory.find({ user: userId })
      .sort({ createdAt: -1 })
      .skip(searchHistoryLimit)
      .select('_id')
      .lean()
    if (stale.length) {
      await SearchHistory.deleteMany({ _id: { $in: stale.map(({ _id }) => _id) } })
    }
  } catch (error) {
    logger.warn({ message: 'Search history could not be recorded', errorName: error.name })
  }
}

function countValues(values) {
  const counts = new Map()
  for (const value of values) {
    if (value) counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return counts
}

function keywords(text) {
  return [...new Set(
    (text ?? '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length >= 4 && !stopWords.has(word)),
  )]
}

// Combines explicit preferences with signals inferred from search history and favorites.
export function buildProfile(preference, searches = [], favoriteProperties = []) {
  const prefs = serializePreferences(preference)
  const inferredAreas = countValues([
    ...searches.map(({ filters }) => filters?.area),
    ...favoriteProperties.map((property) => property.location?.area),
  ])
  const inferredTypes = countValues([
    ...searches.map(({ filters }) => filters?.type),
    ...favoriteProperties.map((property) => property.type),
  ])
  const purposeCounts = countValues([
    ...searches.map(({ filters }) => filters?.purpose),
    ...favoriteProperties.map((property) => property.purpose),
  ])
  const minPrices = searches.map(({ filters }) => filters?.minPrice).filter((value) => value != null)
  const maxPrices = searches.map(({ filters }) => filters?.maxPrice).filter((value) => value != null)
  const topPurpose = [...purposeCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null

  return {
    purpose: prefs.purpose,
    inferredPurpose: topPurpose,
    areas: prefs.areas,
    types: prefs.types,
    inferredAreas,
    inferredTypes,
    budgetMin: prefs.budgetMin ?? (minPrices.length ? Math.min(...minPrices) : null),
    budgetMax: prefs.budgetMax ?? (maxPrices.length ? Math.max(...maxPrices) : null),
    minBedrooms: prefs.minBedrooms,
    keywords: keywords(prefs.requirements),
    hasSignals: Boolean(
      prefs.purpose || prefs.areas.length || prefs.types.length || prefs.budgetMin != null ||
      prefs.budgetMax != null || prefs.minBedrooms != null || prefs.requirements ||
      searches.length || favoriteProperties.length,
    ),
  }
}

function formatPrice(value) {
  if (value >= 10_000_000) return `PKR ${(value / 10_000_000).toFixed(1).replace(/\.0$/, '')} crore`
  if (value >= 100_000) return `PKR ${(value / 100_000).toFixed(1).replace(/\.0$/, '')} lakh`
  return `PKR ${value.toLocaleString('en-PK')}`
}

// Scores a listing from 0 to 100 against a profile and explains why it matched.
export function scoreProperty(property, profile) {
  let score = 0
  const reasons = []
  const area = property.location?.area

  if (profile.areas.includes(area)) {
    score += 30
    reasons.push(`In your preferred area, ${area}`)
  } else if (profile.inferredAreas.get(area)) {
    const strongest = Math.max(...profile.inferredAreas.values())
    score += Math.round(20 * (profile.inferredAreas.get(area) / strongest))
    reasons.push(`${area} matches your recent searches`)
  }

  if (profile.types.includes(property.type)) {
    score += 20
    reasons.push(`It is a ${property.type}, as you prefer`)
  } else if (profile.inferredTypes.get(property.type)) {
    score += 12
    reasons.push(`You often look at ${property.type} listings`)
  }

  const purpose = profile.purpose ?? profile.inferredPurpose
  if (purpose && property.purpose === purpose) {
    score += 15
  }

  const { budgetMin, budgetMax } = profile
  if (budgetMin != null || budgetMax != null) {
    const low = budgetMin ?? 0
    const high = budgetMax ?? Number.POSITIVE_INFINITY
    if (property.price >= low && property.price <= high) {
      score += 25
      reasons.push(`${formatPrice(property.price)} fits your budget`)
    } else if (property.price >= low * 0.85 && property.price <= high * 1.15) {
      score += 12
      reasons.push(`${formatPrice(property.price)} is close to your budget`)
    }
  } else {
    score += 8
  }

  if (profile.minBedrooms != null) {
    if (property.bedrooms >= profile.minBedrooms) {
      score += 10
      if (profile.minBedrooms > 0) reasons.push(`${property.bedrooms} bedrooms meets your minimum`)
    } else if (property.bedrooms === profile.minBedrooms - 1) {
      score += 4
    }
  } else {
    score += 5
  }

  if (profile.keywords.length) {
    const text = `${property.title ?? ''} ${property.description ?? ''}`.toLowerCase()
    const matched = profile.keywords.filter((word) => text.includes(word))
    if (matched.length) {
      score += Math.min(10, matched.length * 4)
      reasons.push(`Mentions ${matched.slice(0, 3).join(', ')}`)
    }
  }

  return { score: Math.min(100, score), reasons }
}

async function loadProfile(userId) {
  const [preference, searches, favorites] = await Promise.all([
    PropertyPreference.findOne({ user: userId }).lean(),
    SearchHistory.find({ user: userId }).sort({ createdAt: -1 }).limit(searchHistoryLimit).lean(),
    Favorite.find({ user: userId }).populate('property', 'location type purpose').lean(),
  ])
  const favoriteProperties = favorites.map(({ property }) => property).filter(Boolean)
  return {
    profile: buildProfile(preference, searches, favoriteProperties),
    favoriteIds: favorites.map(({ property }) => String(property?._id ?? property)),
  }
}

export async function getRecommendations(userId, { limit = 12 } = {}) {
  const { profile, favoriteIds } = await loadProfile(userId)
  const filter = {
    moderationStatus: 'approved',
    availabilityStatus: 'available',
    recordStatus: 'active',
    owner: { $ne: userId },
  }
  if (profile.purpose) filter.purpose = profile.purpose

  const candidates = await Property.find(filter)
    .sort({ createdAt: -1 })
    .limit(candidateLimit)
    .populate({
      path: 'owner',
      select: 'name phone role accountStatus',
      match: { role: 'seller', accountStatus: 'active' },
    })

  const recommendations = candidates
    .filter((property) => property.owner && !favoriteIds.includes(String(property._id)))
    .map((property) => ({ property, ...scoreProperty(property, profile) }))
    .sort((a, b) => b.score - a.score || b.property.createdAt - a.property.createdAt)
    .slice(0, limit)
    .map(({ property, score, reasons }) => ({
      property: serializeProperty(property),
      matchScore: score,
      reasons: reasons.length ? reasons : ['A recently listed property you may like'],
    }))

  return { recommendations, personalized: profile.hasSignals }
}
