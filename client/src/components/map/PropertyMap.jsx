import { useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import { priceIcon, tileLayerProps } from './mapSetup.js'
import fallbackImage from '../../assets/property-placeholder.svg'
import { getPropertyPosition, lahoreCenter } from '../../utils/geo.js'
import { formatArea, formatPrice, formatPriceShort, typeLabels } from '../../utils/properties.js'

function FitToMarkers({ positions }) {
  const map = useMap()
  const signature = positions.map((position) => position.join(',')).join('|')

  useEffect(() => {
    if (positions.length === 0) {
      map.setView(lahoreCenter, 11)
    } else if (positions.length === 1) {
      map.setView(positions[0], 14)
    } else {
      map.fitBounds(L.latLngBounds(positions), { padding: [48, 48], maxZoom: 15 })
    }
    // Refit only when the set of markers changes, not on every hover.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, signature])

  return null
}

function PanToActive({ position }) {
  const map = useMap()
  useEffect(() => {
    if (position && !map.getBounds().pad(-0.1).contains(position)) {
      map.panTo(position, { animate: true })
    }
  }, [map, position])
  return null
}

export default function PropertyMap({
  properties,
  activeId = null,
  onActiveChange,
  className = '',
  scrollWheelZoom = true,
}) {
  const markers = useMemo(
    () => properties.map((property) => ({ property, ...getPropertyPosition(property) })),
    [properties],
  )
  const activeMarker = markers.find(({ property }) => property.id === activeId)

  return (
    <MapContainer
      className={`property-map ${className}`}
      center={lahoreCenter}
      zoom={11}
      scrollWheelZoom={scrollWheelZoom}
    >
      <TileLayer {...tileLayerProps} />
      <FitToMarkers positions={markers.map(({ position }) => position)} />
      <PanToActive position={activeMarker?.position} />
      {markers.map(({ property, position, exact }) => (
        <Marker
          key={property.id}
          position={position}
          icon={priceIcon(formatPriceShort(property.price), {
            active: property.id === activeId,
            approximate: !exact,
          })}
          zIndexOffset={property.id === activeId ? 1000 : 0}
          eventHandlers={{
            click: () => onActiveChange?.(property.id),
            mouseover: () => onActiveChange?.(property.id),
          }}
          title={property.title}
        >
          <Popup className="map-popup" closeButton={false} offset={[0, -24]}>
            <Link to={`/properties/${property.id}`} className="map-card">
              <img
                src={property.image || fallbackImage}
                alt=""
                onError={(event) => { event.currentTarget.src = fallbackImage }}
              />
              <span className="map-card__body">
                <strong>{formatPrice(property.price, property.purpose, property.priceFrequency)}</strong>
                <span className="map-card__title">{property.title || `${typeLabels[property.type]} in ${property.location.area}`}</span>
                <span className="map-card__meta">
                  {property.bedrooms > 0 && `${property.bedrooms} bed · `}
                  {property.bathrooms > 0 && `${property.bathrooms} bath · `}
                  {formatArea(property.area, property.areaUnit)}
                </span>
                {!exact && <span className="map-card__note">Approximate location</span>}
              </span>
            </Link>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  )
}
