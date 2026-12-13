import { env } from '../config/env.js'
import { logger } from '../config/logger.js'
import NearbyPlacesCache from '../models/NearbyPlacesCache.js'
import AppError from '../utils/AppError.js'

export const nearbyRadiusMeters = 2000
const day = 24 * 60 * 60 * 1000
const freshDays = 7
const keepDays = 90
const requestTimeoutMs = 12_000
const placeLimit = 400

// Each category maps to the OpenStreetMap tags that describe it.
const categoryRules = [
  { category: 'education', filters: ['[amenity~"^(school|college|university|kindergarten)$"]'] },
  { category: 'health', filters: ['[amenity~"^(hospital|clinic|doctors)$"]'] },
  { category: 'shopping', filters: ['[shop~"^(supermarket|mall|department_store)$"]', '[amenity=marketplace]'] },
  { category: 'transport', filters: ['[highway=bus_stop]', '[public_transport=station]', '[railway~"^(station|halt)$"]'] },
  { category: 'mosque', filters: ['[amenity=place_of_worship][religion=muslim]'] },
  { category: 'park', filters: ['[leisure=park]'] },
]

export function buildOverpassQuery(latitude, longitude, radius = nearbyRadiusMeters) {
  const around = `(around:${radius},${latitude},${longitude})`
  const statements = categoryRules
    .flatMap(({ filters }) => filters.map((filter) => `nwr${around}${filter};`))
    .join('')
  return `[out:json][timeout:25];(${statements});out center tags ${placeLimit};`
}

function categorize(tags = {}) {
  if (/^(school|college|university|kindergarten)$/.test(tags.amenity)) return 'education'
  if (/^(hospital|clinic|doctors)$/.test(tags.amenity)) return 'health'
  if (/^(supermarket|mall|department_store)$/.test(tags.shop) || tags.amenity === 'marketplace') return 'shopping'
  if (tags.highway === 'bus_stop' || tags.public_transport === 'station' || /^(station|halt)$/.test(tags.railway)) return 'transport'
  if (tags.amenity === 'place_of_worship') return 'mosque'
  if (tags.leisure === 'park') return 'park'
  return null
}

const fallbackNames = {
  education: 'School',
  health: 'Clinic',
  shopping: 'Market',
  transport: 'Bus stop',
  mosque: 'Mosque',
  park: 'Park',
}

// Turns raw Overpass elements into small, de-duplicated place records.
export function parseOverpassElements(elements = []) {
  const seen = new Set()
  const places = []
  for (const element of elements) {
    const category = categorize(element.tags)
    const latitude = element.lat ?? element.center?.lat
    const longitude = element.lon ?? element.center?.lon
    if (!category || latitude == null || longitude == null) continue

    const name = (element.tags['name:en'] || element.tags.name || '').trim()
    // Unnamed shops, clinics, and parks are usually noise; unnamed stops are still useful.
    if (!name && category !== 'transport' && category !== 'mosque') continue
    const key = `${category}:${name.toLowerCase() || `${latitude.toFixed(4)},${longitude.toFixed(4)}`}`
    if (seen.has(key)) continue
    seen.add(key)

    places.push({
      id: `${element.type}/${element.id}`,
      name: name || fallbackNames[category],
      category,
      latitude: Number(latitude.toFixed(6)),
      longitude: Number(longitude.toFixed(6)),
    })
  }
  return places
}

async function queryOverpass(query) {
  let lastError
  for (const endpoint of env.OVERPASS_URLS) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'PropertyHub/1.0 (nearby places)',
        },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(requestTimeoutMs),
      })
      const body = await response.text()
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const data = JSON.parse(body)
      if (!Array.isArray(data.elements)) throw new Error('Unexpected response')
      return data.elements
    } catch (error) {
      lastError = error
      logger.warn({ message: 'Overpass request failed', endpoint, error: error.message })
    }
  }
  throw lastError ?? new Error('No Overpass endpoint configured')
}

export async function getNearbyPlaces(latitude, longitude) {
  // ~100 m grid, so listings on the same street share one cached lookup.
  const lat = Number(latitude.toFixed(3))
  const lng = Number(longitude.toFixed(3))
  const key = `${lat},${lng},${nearbyRadiusMeters}`

  const result = (places) => ({ places, radius: nearbyRadiusMeters, center: [lat, lng] })

  const cached = await NearbyPlacesCache.findOne({ key, expiresAt: { $gt: new Date() } }).lean()
  if (cached && cached.freshUntil > new Date()) return result(cached.places)

  let places
  try {
    places = parseOverpassElements(await queryOverpass(buildOverpassQuery(lat, lng)))
  } catch {
    if (cached) return result(cached.places)
    throw new AppError(
      503,
      'NEARBY_PLACES_UNAVAILABLE',
      'Nearby places could not be loaded right now. Please try again in a minute.',
    )
  }

  const now = Date.now()
  await NearbyPlacesCache.updateOne(
    { key },
    { places, freshUntil: new Date(now + freshDays * day), expiresAt: new Date(now + keepDays * day) },
    { upsert: true },
  ).catch((error) => logger.warn({ message: 'Nearby places cache write failed', error: error.message }))

  return result(places)
}
