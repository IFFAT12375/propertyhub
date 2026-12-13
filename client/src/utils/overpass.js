// Browser fallback for nearby places when the API cannot reach OpenStreetMap.
// Mirrors server/src/services/places.service.js; keep the two in step.
const endpoint = 'https://overpass-api.de/api/interpreter'
const radius = 2000

const rules = [
  ['education', ['[amenity~"^(school|college|university|kindergarten)$"]']],
  ['health', ['[amenity~"^(hospital|clinic|doctors)$"]']],
  ['shopping', ['[shop~"^(supermarket|mall|department_store)$"]', '[amenity=marketplace]']],
  ['transport', ['[highway=bus_stop]', '[public_transport=station]', '[railway~"^(station|halt)$"]']],
  ['mosque', ['[amenity=place_of_worship][religion=muslim]']],
  ['park', ['[leisure=park]']],
]

const fallbackNames = {
  education: 'School',
  health: 'Clinic',
  shopping: 'Market',
  transport: 'Bus stop',
  mosque: 'Mosque',
  park: 'Park',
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

function parse(elements = []) {
  const seen = new Set()
  const places = []
  for (const element of elements) {
    const category = categorize(element.tags)
    const latitude = element.lat ?? element.center?.lat
    const longitude = element.lon ?? element.center?.lon
    if (!category || latitude == null || longitude == null) continue
    const name = (element.tags['name:en'] || element.tags.name || '').trim()
    if (!name && category !== 'transport' && category !== 'mosque') continue
    const key = `${category}:${name.toLowerCase() || `${latitude.toFixed(4)},${longitude.toFixed(4)}`}`
    if (seen.has(key)) continue
    seen.add(key)
    places.push({
      id: `${element.type}/${element.id}`,
      name: name || fallbackNames[category],
      category,
      latitude,
      longitude,
    })
  }
  return places
}

export async function fetchNearbyPlacesDirect(latitude, longitude) {
  const lat = Number(latitude.toFixed(3))
  const lng = Number(longitude.toFixed(3))
  const cacheKey = `nearby:${lat},${lng},${radius}`
  const cached = sessionStorage.getItem(cacheKey)
  if (cached) return JSON.parse(cached)

  const around = `(around:${radius},${lat},${lng})`
  const statements = rules.flatMap(([, filters]) => filters.map((filter) => `nwr${around}${filter};`)).join('')
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ data: `[out:json][timeout:25];(${statements});out center tags 400;` }),
    signal: AbortSignal.timeout(20_000),
  })
  const data = await response.json()
  if (!response.ok || !Array.isArray(data.elements)) throw new Error('Overpass request failed')

  const result = { places: parse(data.elements), radius, center: [lat, lng] }
  sessionStorage.setItem(cacheKey, JSON.stringify(result))
  return result
}
