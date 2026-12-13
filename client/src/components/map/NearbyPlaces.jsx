import { useEffect, useMemo, useState } from 'react'
import {
  Bus,
  MoonStar,
  GraduationCap,
  Hospital,
  Navigation,
  ShoppingBag,
  Trees,
} from 'lucide-react'
import { Circle, MapContainer, Marker, TileLayer, Tooltip, useMap } from 'react-leaflet'
import { homeIcon, placeIcon, tileLayerProps } from './mapSetup.js'
import { useGetNearbyPlacesQuery } from '../../services/api/propertiesApi.js'
import { apiErrorMessage } from '../../utils/apiErrors.js'
import { distanceInMeters, formatDistance } from '../../utils/geo.js'

const placeCategories = [
  { key: 'education', label: 'Schools', icon: GraduationCap },
  { key: 'health', label: 'Hospitals', icon: Hospital },
  { key: 'shopping', label: 'Markets', icon: ShoppingBag },
  { key: 'transport', label: 'Transport', icon: Bus },
  { key: 'mosque', label: 'Mosques', icon: MoonStar },
  { key: 'park', label: 'Parks', icon: Trees },
]

const listLimit = 8

function FlyTo({ position }) {
  const map = useMap()
  useEffect(() => {
    if (position) map.flyTo(position, Math.max(map.getZoom(), 16), { duration: 0.6 })
  }, [map, position])
  return null
}

export default function NearbyPlaces({ position, exact, title }) {
  const [latitude, longitude] = position
  const { data, error, isFetching, refetch } = useGetNearbyPlacesQuery({ latitude, longitude })
  const [category, setCategory] = useState('education')
  const [focusedId, setFocusedId] = useState(null)

  const places = useMemo(
    () => (data?.places || [])
      .map((place) => ({
        ...place,
        position: [place.latitude, place.longitude],
        distance: distanceInMeters(position, [place.latitude, place.longitude]),
      }))
      .sort((a, b) => a.distance - b.distance),
    [data, position],
  )
  const counts = useMemo(
    () => Object.fromEntries(placeCategories.map(({ key }) => [key, places.filter((place) => place.category === key).length])),
    [places],
  )
  const visible = places.filter((place) => place.category === category)
  const focused = places.find((place) => place.id === focusedId)

  function chooseCategory(key) {
    setCategory(key)
    setFocusedId(null)
  }

  return (
    <div className="nearby">
      <div className="nearby__map">
        <MapContainer center={position} zoom={exact ? 15 : 14} scrollWheelZoom={false} className="property-map">
          <TileLayer {...tileLayerProps} />
          <Circle
            center={position}
            radius={exact ? (data?.radius || 2000) : 900}
            pathOptions={{ color: '#0b6e4f', weight: 1, fillOpacity: exact ? 0.04 : 0.1, dashArray: exact ? '4 6' : undefined }}
          />
          <Marker position={position} icon={homeIcon()} zIndexOffset={1000}>
            <Tooltip direction="top" offset={[0, -40]}>{title}</Tooltip>
          </Marker>
          {visible.map((place) => (
            <Marker
              key={place.id}
              position={place.position}
              icon={placeIcon(place.category, place.id === focusedId)}
              eventHandlers={{ click: () => setFocusedId(place.id) }}
            >
              <Tooltip direction="top" offset={[0, -8]}>
                {place.name} · {formatDistance(place.distance)}
              </Tooltip>
            </Marker>
          ))}
          <FlyTo position={focused?.position} />
        </MapContainer>
        {!exact && (
          <p className="nearby__note">
            The seller hasn’t pinned the exact spot, so the shaded circle shows the general area.
          </p>
        )}
      </div>

      <div className="nearby__panel">
        <div className="nearby__tabs" role="tablist" aria-label="Nearby place types">
          {placeCategories.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={category === key}
              className={`nearby__tab nearby__tab--${key}${category === key ? ' is-active' : ''}`}
              onClick={() => chooseCategory(key)}
            >
              <Icon size={16} aria-hidden="true" />
              {label}
              {data && <span className="nearby__count">{counts[key]}</span>}
            </button>
          ))}
        </div>

        {isFetching && !data ? (
          <ul className="nearby__list" aria-busy="true">
            {Array.from({ length: 4 }, (_, index) => <li key={index} className="nearby__skeleton" />)}
          </ul>
        ) : error ? (
          <div className="nearby__empty">
            <p>{apiErrorMessage(error)}</p>
            <button type="button" className="text-button" onClick={refetch}>Try again</button>
          </div>
        ) : visible.length === 0 ? (
          <p className="nearby__empty">
            Nothing of this type is mapped within {formatDistance(data?.radius || 2000)} on OpenStreetMap.
          </p>
        ) : (
          <ul className="nearby__list">
            {visible.slice(0, listLimit).map((place) => (
              <li key={place.id}>
                <button
                  type="button"
                  className={`nearby__item${place.id === focusedId ? ' is-active' : ''}`}
                  onClick={() => setFocusedId(place.id)}
                >
                  <span className={`nearby__dot nearby__dot--${place.category}`} aria-hidden="true" />
                  <span className="nearby__name">{place.name}</span>
                  <span className="nearby__distance">
                    {formatDistance(place.distance)}
                    <small>{Math.max(1, Math.round(place.distance / 80))} min walk</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <a
          className="nearby__directions"
          href={`https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`}
          target="_blank"
          rel="noreferrer"
        >
          <Navigation size={15} aria-hidden="true" /> Get directions
        </a>
      </div>
    </div>
  )
}
