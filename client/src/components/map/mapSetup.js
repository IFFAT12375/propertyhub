import 'leaflet/dist/leaflet.css'
import L from 'leaflet'

export const tileLayerProps = {
  url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  maxZoom: 19,
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character])
}

const iconCache = new Map()

// Price tag marker used on listing maps.
export function priceIcon(label, { active = false, approximate = false } = {}) {
  const key = `price:${label}:${active}:${approximate}`
  if (!iconCache.has(key)) {
    iconCache.set(key, L.divIcon({
      className: 'map-pin-wrap',
      html: `<span class="price-pin${active ? ' is-active' : ''}${approximate ? ' is-approximate' : ''}">${escapeHtml(label)}</span>`,
      iconSize: null,
      iconAnchor: [0, 0],
    }))
  }
  return iconCache.get(key)
}

const homeSvg = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/></svg>'

export function homeIcon() {
  if (!iconCache.has('home')) {
    iconCache.set('home', L.divIcon({
      className: 'map-pin-wrap',
      html: `<span class="home-pin">${homeSvg}</span>`,
      iconSize: [40, 48],
      iconAnchor: [20, 46],
      popupAnchor: [0, -42],
    }))
  }
  return iconCache.get('home')
}

export function placeIcon(category, active = false) {
  const key = `place:${category}:${active}`
  if (!iconCache.has(key)) {
    iconCache.set(key, L.divIcon({
      className: 'map-pin-wrap',
      html: `<span class="place-pin place-pin--${category}${active ? ' is-active' : ''}"></span>`,
      iconSize: active ? [22, 22] : [16, 16],
      iconAnchor: active ? [11, 11] : [8, 8],
    }))
  }
  return iconCache.get(key)
}
