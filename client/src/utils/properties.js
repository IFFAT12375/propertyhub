export function formatPrice(price, purpose, frequency) {
  const suffix =
    purpose === 'rent'
      ? ` / ${frequency === 'year' ? 'year' : 'month'}`
      : ''

  return `PKR ${formatAmount(price)}${suffix}`
}

// "2.5 Crore", "85 Lakh", "45,000": how prices are said in Pakistan.
export function formatAmount(price) {
  if (price >= 10_000_000) return `${trimDecimal(price / 10_000_000)} Crore`
  if (price >= 100_000) return `${trimDecimal(price / 100_000)} Lakh`
  return new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 }).format(price)
}

// Short label for map markers: "9.8 Cr", "2.1 L", "75K".
export function formatPriceShort(price) {
  if (price >= 10_000_000) return `${trimDecimal(price / 10_000_000, 1)} Cr`
  if (price >= 100_000) return `${trimDecimal(price / 100_000, 1)} L`
  if (price >= 1000) return `${Math.round(price / 1000)}K`
  return String(price)
}

function trimDecimal(value, digits = 2) {
  return value.toFixed(digits).replace(/\.?0+$/, '')
}

export function formatArea(area, unit) {
  if (unit === 'sq ft') return `${new Intl.NumberFormat('en-PK').format(area)} sq ft`
  return `${area} ${unit === 'kanal' ? 'Kanal' : 'Marla'}`
}

export function timeAgo(date) {
  if (!date) return ''
  const seconds = Math.max(0, (Date.now() - new Date(date).getTime()) / 1000)
  if (seconds < 3600) return 'Added just now'
  const hours = Math.floor(seconds / 3600)
  if (hours < 24) return `Added ${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `Added ${days} day${days === 1 ? '' : 's'} ago`
  const months = Math.floor(days / 30)
  if (months < 12) return `Added ${months} month${months === 1 ? '' : 's'} ago`
  return 'Added over a year ago'
}

// Listings from the last three days get a "New" tag.
export function isNewListing(date) {
  return Boolean(date) && Date.now() - new Date(date).getTime() < 3 * 24 * 60 * 60 * 1000
}

export const typeLabels = {
  house: 'House',
  apartment: 'Apartment',
  plot: 'Plot',
  office: 'Office',
  shop: 'Shop',
  warehouse: 'Warehouse',
}

export const typePlurals = {
  house: 'Houses',
  apartment: 'Apartments',
  plot: 'Plots',
  office: 'Offices',
  shop: 'Shops',
  warehouse: 'Warehouses',
}

export const typesByCategory = {
  residential: ['house', 'apartment', 'plot'],
  commercial: ['office', 'shop', 'warehouse'],
}

// Price steps for the filter dropdowns, per purpose.
export const pricePresets = {
  sale: [
    500_000, 2_500_000, 5_000_000, 10_000_000, 20_000_000, 30_000_000,
    50_000_000, 75_000_000, 100_000_000, 150_000_000, 250_000_000,
  ],
  rent: [20_000, 35_000, 50_000, 75_000, 100_000, 150_000, 200_000, 300_000, 500_000, 1_000_000],
}
