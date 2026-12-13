import { useState } from 'react'
import { Bath, BedDouble, Camera, Heart, MapPin, MessageSquare, Phone, Ruler } from 'lucide-react'
import { Link } from 'react-router-dom'
import fallbackImage from '../../assets/property-placeholder.svg'
import Badge from '../common/Badge.jsx'
import { formatAmount, formatArea, isNewListing, timeAgo, typeLabels } from '../../utils/properties.js'

export default function PropertyCard({
  property,
  isFavorite = false,
  onFavoriteToggle,
  variant = 'grid',
  active = false,
  onHover,
}) {
  const [imageSource, setImageSource] = useState(property.image || fallbackImage)
  const detailsUrl = `/properties/${property.id}`
  const title = property.title || `${typeLabels[property.type] || 'Property'} in ${property.location.area}`
  const isNew = isNewListing(property.createdAt)
  const photoCount = property.images?.length || 0
  const showStatus = property.availabilityStatus && property.availabilityStatus !== 'available'

  return (
    <article
      className={`property-card property-card--${variant}${active ? ' is-active' : ''}`}
      onMouseEnter={onHover ? () => onHover(property.id) : undefined}
      onFocus={onHover ? () => onHover(property.id) : undefined}
    >
      <div className="property-card__media">
        <Link className="property-card__image-link" to={detailsUrl} tabIndex={-1} aria-hidden="true">
          <img
            className="property-card__image"
            src={imageSource}
            alt=""
            loading="lazy"
            onError={() => setImageSource(fallbackImage)}
          />
        </Link>
        <div className="property-card__tags">
          <span className={`property-card__tag property-card__tag--${property.purpose}`}>
            {property.purpose === 'rent' ? 'For rent' : 'For sale'}
          </span>
          {isNew && <span className="property-card__tag property-card__tag--new">New</span>}
        </div>
        {photoCount > 1 && (
          <span className="property-card__photos">
            <Camera size={13} aria-hidden="true" /> {photoCount}
          </span>
        )}
        {onFavoriteToggle && (
          <button
            className={`property-card__favorite${isFavorite ? ' is-favorite' : ''}`}
            type="button"
            aria-label={isFavorite ? `Remove ${title} from saved` : `Save ${title}`}
            aria-pressed={isFavorite}
            onClick={() => onFavoriteToggle(property.id)}
          >
            <Heart size={17} fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>

      <div className="property-card__body">
        <div className="property-card__price-row">
          <p className="property-card__price">
            <small>PKR</small> {formatAmount(property.price)}
            {property.purpose === 'rent' && (
              <small> / {property.priceFrequency === 'year' ? 'year' : 'month'}</small>
            )}
          </p>
          {showStatus && <Badge status={property.availabilityStatus} />}
        </div>
        <h3 className="property-card__title">
          <Link to={detailsUrl}>{title}</Link>
        </h3>
        <p className="property-card__location">
          <MapPin size={14} aria-hidden="true" />
          {[property.location.block, property.location.area, 'Lahore'].filter(Boolean).join(', ')}
        </p>
        <ul className="property-card__features" aria-label="Key features">
          {property.bedrooms > 0 && (
            <li><BedDouble size={16} aria-hidden="true" />{property.bedrooms} <span>Beds</span></li>
          )}
          {property.bathrooms > 0 && (
            <li><Bath size={15} aria-hidden="true" />{property.bathrooms} <span>Baths</span></li>
          )}
          <li><Ruler size={15} aria-hidden="true" />{formatArea(property.area, property.areaUnit)}</li>
        </ul>
        {variant === 'list' && property.description && (
          <p className="property-card__excerpt">{property.description}</p>
        )}
        <div className="property-card__footer">
          <span className="property-card__added">
            {typeLabels[property.type]} · {timeAgo(property.createdAt)}
          </span>
          {variant === 'list' && (
            <span className="property-card__actions">
              {property.seller?.phone && (
                <a className="button button--outline button--small" href={`tel:${property.seller.phone}`}>
                  <Phone size={15} aria-hidden="true" /> Call
                </a>
              )}
              <Link className="button button--primary button--small" to={`${detailsUrl}#contact`}>
                <MessageSquare size={15} aria-hidden="true" /> Send inquiry
              </Link>
            </span>
          )}
        </div>
      </div>
    </article>
  )
}
