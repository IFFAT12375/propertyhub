import { lahoreAreas } from '../data/locations.js'

// Approximate neighbourhood centres [latitude, longitude]; kept in step with
// server/src/config/propertyOptions.js.
export const areaCenters = {
  'Askari 11': [31.4446, 74.4268],
  'Bahria Town': [31.3667, 74.1833],
  'DHA Phase 5': [31.4626, 74.4105],
  'DHA Phase 6': [31.4757, 74.4521],
  'Garden Town': [31.5034, 74.3223],
  Gulberg: [31.5152, 74.3487],
  'Johar Town': [31.4697, 74.2728],
  'Lahore Cantt': [31.5204, 74.3920],
  'Model Town': [31.4840, 74.3243],
  'Valencia Town': [31.4040, 74.2540],
  'WAPDA Town': [31.4322, 74.2650],
}

export const lahoreCenter = [31.4697, 74.3270]

export const lahoreBounds = {
  minLatitude: 31.2,
  maxLatitude: 31.75,
  minLongitude: 74.0,
  maxLongitude: 74.65,
}

export function isInsideLahore([latitude, longitude]) {
  return latitude >= lahoreBounds.minLatitude && latitude <= lahoreBounds.maxLatitude &&
    longitude >= lahoreBounds.minLongitude && longitude <= lahoreBounds.maxLongitude
}

function hash(text) {
  let value = 0
  for (const character of String(text)) value = (value * 31 + character.charCodeAt(0)) | 0
  return value
}

// A listing without an exact pin sits near its area centre, nudged by a stable
// offset so several listings in one area do not stack on a single point.
export function getPropertyPosition(property) {
  const { latitude, longitude, area } = property.location || {}
  if (latitude != null && longitude != null) {
    return { position: [latitude, longitude], exact: true }
  }
  const center = areaCenters[area] || lahoreCenter
  const seed = hash(property.id || property._id || property.title)
  const angle = ((seed >>> 0) % 360) * (Math.PI / 180)
  const radius = 0.002 + (((seed >>> 8) & 0xff) / 255) * 0.004
  return {
    position: [center[0] + Math.sin(angle) * radius, center[1] + Math.cos(angle) * radius],
    exact: false,
  }
}

export function distanceInMeters([lat1, lng1], [lat2, lng2]) {
  const toRadians = (degrees) => (degrees * Math.PI) / 180
  const earthRadius = 6_371_000
  const dLat = toRadians(lat2 - lat1)
  const dLng = toRadians(lng2 - lng1)
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * earthRadius * Math.asin(Math.sqrt(a))
}

export function formatDistance(meters) {
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`
  return `${(meters / 1000).toFixed(1)} km`
}

export function knownArea(area) {
  return lahoreAreas.includes(area)
}
