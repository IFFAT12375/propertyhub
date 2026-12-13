export const lahoreAreas = Object.freeze([
  'Askari 11',
  'Bahria Town',
  'DHA Phase 5',
  'DHA Phase 6',
  'Garden Town',
  'Gulberg',
  'Johar Town',
  'Lahore Cantt',
  'Model Town',
  'Valencia Town',
  'WAPDA Town',
])

export const propertyTypesByCategory = Object.freeze({
  residential: Object.freeze(['house', 'apartment', 'plot']),
  commercial: Object.freeze(['office', 'shop', 'warehouse']),
})

export const propertyTypes = Object.freeze(
  Object.values(propertyTypesByCategory).flat(),
)

// Approximate neighbourhood centres, used to place listings that have no exact
// pin and to centre maps. Coordinates are [latitude, longitude].
export const lahoreAreaCenters = Object.freeze({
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
})

// Pins outside this box are rejected: every listing is in Lahore.
export const lahoreBounds = Object.freeze({
  minLatitude: 31.2,
  maxLatitude: 31.75,
  minLongitude: 74.0,
  maxLongitude: 74.65,
})
