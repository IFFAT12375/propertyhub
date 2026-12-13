import { useEffect, useState } from 'react'
import { Crosshair, MapPinOff } from 'lucide-react'
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { homeIcon, tileLayerProps } from './mapSetup.js'
import { areaCenters, isInsideLahore, lahoreCenter } from '../../utils/geo.js'

function ClickToPin({ onPick }) {
  useMapEvents({
    click(event) {
      onPick([event.latlng.lat, event.latlng.lng])
    },
  })
  return null
}

function Recenter({ center, zoom }) {
  const map = useMap()
  useEffect(() => {
    map.setView(center, zoom)
  }, [map, center, zoom])
  return null
}

const round = (value) => Number(value.toFixed(6))

export default function LocationPicker({ value, area, onChange }) {
  const [message, setMessage] = useState('')
  const pin = value ? [value.latitude, value.longitude] : null
  const areaCenter = areaCenters[area] || lahoreCenter

  function pick([latitude, longitude]) {
    if (!isInsideLahore([latitude, longitude])) {
      setMessage('Pins must be inside Lahore.')
      return
    }
    setMessage('')
    onChange({ latitude: round(latitude), longitude: round(longitude) })
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setMessage('Your browser cannot share its location.')
      return
    }
    setMessage('Finding your location…')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => pick([coords.latitude, coords.longitude]),
      () => setMessage('Location access was blocked. Click the map instead.'),
      { enableHighAccuracy: true, timeout: 10_000 },
    )
  }

  return (
    <div className="location-picker">
      <div className="location-picker__bar">
        <span>
          {pin
            ? `Pinned at ${pin[0].toFixed(5)}, ${pin[1].toFixed(5)}. Drag the pin to adjust.`
            : 'Click the map where the property is. Buyers see this pin and what’s nearby.'}
        </span>
        <span className="location-picker__actions">
          <button type="button" className="text-button" onClick={useMyLocation}>
            <Crosshair size={15} aria-hidden="true" /> I’m at the property
          </button>
          {pin && (
            <button type="button" className="text-button" onClick={() => onChange(null)}>
              <MapPinOff size={15} aria-hidden="true" /> Remove pin
            </button>
          )}
        </span>
      </div>
      <MapContainer center={pin || areaCenter} zoom={pin ? 16 : 14} className="property-map location-picker__map">
        <TileLayer {...tileLayerProps} />
        <ClickToPin onPick={pick} />
        {!pin && <Recenter center={areaCenter} zoom={14} />}
        {pin && (
          <Marker
            position={pin}
            icon={homeIcon()}
            draggable
            eventHandlers={{
              dragend: (event) => {
                const { lat, lng } = event.target.getLatLng()
                pick([lat, lng])
              },
            }}
          />
        )}
      </MapContainer>
      {message && <p className="form-field__hint" role="status">{message}</p>}
    </div>
  )
}
