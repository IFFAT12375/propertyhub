import { lazy, Suspense, useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import {
  Bath,
  BedDouble,
  Bot,
  ChevronLeft,
  ChevronRight,
  Heart,
  MapPin,
  Phone,
  Ruler,
  Share2,
} from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import fallbackImage from '../assets/property-placeholder.svg'
import Badge from '../components/common/Badge.jsx'
import Button from '../components/common/Button.jsx'
import EmptyState from '../components/common/EmptyState.jsx'
import FormField from '../components/common/FormField.jsx'
import { useGetPropertyQuery } from '../services/api/propertiesApi.js'
import { useCreateInquiryMutation } from '../services/api/inquiriesApi.js'
import useFavoriteActions from '../hooks/useFavoriteActions.js'
import { apiErrorMessage } from '../utils/apiErrors.js'
import { openAssistant } from '../utils/assistant.js'
import { getPropertyPosition } from '../utils/geo.js'
import { formatArea, formatPrice, timeAgo, typeLabels } from '../utils/properties.js'

const NearbyPlaces = lazy(() => import('../components/map/NearbyPlaces.jsx'))

export default function PropertyDetails() {
  const { propertyId } = useParams()
  const { data: property, error, isLoading, refetch } = useGetPropertyQuery(propertyId)

  if (isLoading) {
    return (
      <div className="page-container details-page" aria-busy="true">
        <div className="details-skeleton" />
      </div>
    )
  }
  if (!property) {
    return (
      <div className="page-container section">
        <EmptyState
          title="This property isn’t available"
          description={error ? apiErrorMessage(error, 'It may have been removed or is no longer available to view.') : 'It may have been removed or is no longer available to view.'}
          action={error
            ? <Button variant="outline" onClick={refetch}>Try again</Button>
            : <Button as="link" to="/properties">Browse properties</Button>}
        />
      </div>
    )
  }

  return <PropertyDetailsContent key={property.id} property={property} />
}

function Gallery({ images, title, actions }) {
  const [index, setIndex] = useState(0)
  const [failed, setFailed] = useState({})
  const sources = images.length ? images.map((image) => image.url) : [fallbackImage]
  const count = sources.length
  const show = (next) => setIndex((next + count) % count)
  const sourceAt = (position) => (failed[position] ? fallbackImage : sources[position])

  return (
    <div className="gallery">
      <div
        className="gallery__main"
        tabIndex={count > 1 ? 0 : undefined}
        aria-roledescription="carousel"
        aria-label={`${title} photos`}
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft') show(index - 1)
          if (event.key === 'ArrowRight') show(index + 1)
        }}
      >
        <img
          src={sourceAt(index)}
          alt={`${title}, photo ${index + 1} of ${count}`}
          onError={() => setFailed((current) => ({ ...current, [index]: true }))}
        />
        {count > 1 && (
          <>
            <button type="button" className="gallery__arrow gallery__arrow--prev" onClick={() => show(index - 1)} aria-label="Previous photo">
              <ChevronLeft size={22} />
            </button>
            <button type="button" className="gallery__arrow gallery__arrow--next" onClick={() => show(index + 1)} aria-label="Next photo">
              <ChevronRight size={22} />
            </button>
            <span className="gallery__counter">{index + 1} / {count}</span>
          </>
        )}
        <div className="gallery__actions">{actions}</div>
      </div>
      {count > 1 && (
        <div className="gallery__thumbs">
          {sources.map((source, position) => (
            <button
              key={source + position}
              type="button"
              className={position === index ? 'is-active' : ''}
              onClick={() => setIndex(position)}
              aria-label={`Show photo ${position + 1}`}
              aria-current={position === index}
            >
              <img src={sourceAt(position)} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function PropertyDetailsContent({ property }) {
  const user = useSelector((state) => state.auth.user)
  const { favoriteIds, error: favoriteError, toggleFavorite } = useFavoriteActions()
  const [createInquiry, { isLoading: isSubmittingInquiry }] = useCreateInquiryMutation()
  const navigate = useNavigate()
  const location = useLocation()
  const [inquiry, setInquiry] = useState({
    name: '',
    email: '',
    message: 'Hi, I saw this property on PropertyHub and would like to know more. Is it still available?',
  })
  const [submission, setSubmission] = useState(null)
  const [shareMessage, setShareMessage] = useState('')
  const isFavorite = favoriteIds.includes(property.id)
  const title = property.title || `${typeLabels[property.type]} in ${property.location.area}`
  const { position, exact } = getPropertyPosition(property)
  const address = [property.location.street, property.location.block, property.location.area, 'Lahore']
    .filter(Boolean)
    .join(', ')

  // Links such as "Send inquiry" on result cards jump straight to the form.
  useEffect(() => {
    if (location.hash === '#contact') {
      document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [location.hash])

  function handleFavorite() {
    if (!user) {
      navigate('/login?redirect=%2Ffavorites')
      return
    }
    void toggleFavorite(property.id)
  }

  async function handleShare() {
    const url = window.location.href.split('#')[0]
    try {
      if (navigator.share) {
        await navigator.share({ title, url })
        return
      }
      await navigator.clipboard.writeText(url)
      setShareMessage('Link copied')
    } catch {
      setShareMessage('')
      return
    }
    setTimeout(() => setShareMessage(''), 2000)
  }

  async function submitInquiry(event) {
    event.preventDefault()
    try {
      const result = await createInquiry({
        propertyId: property.id,
        ...(!user ? { name: inquiry.name, email: inquiry.email } : {}),
        message: inquiry.message,
      }).unwrap()
      setSubmission({
        status: result.data.verificationStatus,
        message: result.message || 'Your inquiry has been sent to the property seller.',
      })
      setInquiry((current) => ({ ...current, message: '' }))
    } catch (requestError) {
      setSubmission({ status: 'error', message: apiErrorMessage(requestError) })
    }
  }

  const overview = [
    ['Type', typeLabels[property.type]],
    ['Purpose', property.purpose === 'sale' ? 'For sale' : 'For rent'],
    ['Price', formatPrice(property.price, property.purpose, property.priceFrequency)],
    ['Area', formatArea(property.area, property.areaUnit)],
    property.bedrooms > 0 && ['Bedrooms', property.bedrooms],
    property.bathrooms > 0 && ['Bathrooms', property.bathrooms],
    ['Location', address],
    ['Listed', timeAgo(property.createdAt).replace('Added ', '')],
  ].filter(Boolean)

  return (
    <div className="details-page page-container">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span aria-hidden="true">›</span>
        <Link to="/properties">Lahore</Link>
        <span aria-hidden="true">›</span>
        <Link to={`/properties?location=${encodeURIComponent(property.location.area)}`}>{property.location.area}</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">{title}</span>
      </nav>

      <Gallery
        images={property.images || []}
        title={title}
        actions={(
          <>
            <button type="button" className="gallery__action" onClick={handleShare}>
              <Share2 size={16} aria-hidden="true" /> {shareMessage || 'Share'}
            </button>
            <button
              type="button"
              className={`gallery__action${isFavorite ? ' is-saved' : ''}`}
              onClick={handleFavorite}
              aria-pressed={isFavorite}
            >
              <Heart size={16} fill={isFavorite ? 'currentColor' : 'none'} aria-hidden="true" />
              {isFavorite ? 'Saved' : 'Save'}
            </button>
          </>
        )}
      />
      {favoriteError && <p className="form-alert" role="alert">{favoriteError}</p>}

      <div className="details-layout">
        <div className="details-main">
          <header className="details-header">
            <div className="details-header__tags">
              <span className={`property-card__tag property-card__tag--${property.purpose}`}>
                {property.purpose === 'rent' ? 'For rent' : 'For sale'}
              </span>
              {property.availabilityStatus !== 'available' && <Badge status={property.availabilityStatus} />}
            </div>
            <p className="details-header__price">
              {formatPrice(property.price, property.purpose, property.priceFrequency)}
            </p>
            <h1>{title}</h1>
            <p className="details-header__location">
              <MapPin size={16} aria-hidden="true" /> {address}
            </p>
            <ul className="details-facts">
              {property.bedrooms > 0 && (
                <li><BedDouble size={19} aria-hidden="true" /><strong>{property.bedrooms}</strong> Bedrooms</li>
              )}
              {property.bathrooms > 0 && (
                <li><Bath size={18} aria-hidden="true" /><strong>{property.bathrooms}</strong> Bathrooms</li>
              )}
              <li><Ruler size={18} aria-hidden="true" /><strong>{formatArea(property.area, property.areaUnit)}</strong></li>
            </ul>
          </header>

          <section className="details-section" aria-labelledby="overview-heading">
            <h2 id="overview-heading">Overview</h2>
            <dl className="overview-table">
              {overview.map(([label, value]) => (
                <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
              ))}
            </dl>
          </section>

          <section className="details-section" aria-labelledby="description-heading">
            <h2 id="description-heading">Description</h2>
            <p className="details-description">{property.description}</p>
          </section>

          <section className="details-section" aria-labelledby="location-heading">
            <h2 id="location-heading">Location and nearby</h2>
            <p className="details-section__intro">
              Schools, hospitals, markets, transport, mosques, and parks within walking or a short
              drive, from OpenStreetMap.
            </p>
            <Suspense fallback={<div className="map-placeholder">Loading map…</div>}>
              <NearbyPlaces position={position} exact={exact} title={title} />
            </Suspense>
          </section>

          <aside className="details-assistant">
            <Bot size={22} aria-hidden="true" />
            <div>
              <strong>Not sure if the price is fair?</strong>
              <p>Ask the assistant about prices in {property.location.area}, documents to check, or what to ask the seller.</p>
            </div>
            <Button
              variant="outline"
              size="small"
              onClick={() => openAssistant(
                `Is ${formatPrice(property.price, property.purpose, property.priceFrequency)} a fair price for a ${formatArea(property.area, property.areaUnit)} ${property.type} ${property.purpose === 'rent' ? 'for rent' : 'for sale'} in ${property.location.area}? What should I check before going ahead?`,
              )}
            >
              Ask the assistant
            </Button>
          </aside>
        </div>

        <aside className="contact-card" id="contact" aria-labelledby="contact-heading">
          <p className="contact-card__price">
            {formatPrice(property.price, property.purpose, property.priceFrequency)}
          </p>
          <div className="contact-card__seller">
            <span className="contact-card__avatar" aria-hidden="true">
              {property.seller?.name?.charAt(0) || 'S'}
            </span>
            <span>
              <small>Listed by</small>
              <strong>{property.seller?.name || 'PropertyHub seller'}</strong>
            </span>
          </div>
          {property.phoneVisible && property.seller?.phone ? (
            <a className="button button--primary contact-card__call" href={`tel:${property.seller.phone}`}>
              <Phone size={17} aria-hidden="true" /> Call {property.seller.phone}
            </a>
          ) : (
            <p className="contact-card__private">The seller prefers messages. Send an inquiry below.</p>
          )}

          <h2 id="contact-heading">Send an inquiry</h2>
          {user && <p className="contact-card__note">Sending as {user.name} ({user.email})</p>}
          {submission && (
            <div
              className={`inquiry-feedback inquiry-feedback--${submission.status}`}
              role={submission.status === 'error' ? 'alert' : 'status'}
            >
              {submission.message}
            </div>
          )}
          <form className="inquiry-form" onSubmit={submitInquiry}>
            {!user && (
              <>
                <FormField
                  label="Your name"
                  name="name"
                  autoComplete="name"
                  value={inquiry.name}
                  onChange={(event) => setInquiry((current) => ({ ...current, name: event.target.value }))}
                  required
                />
                <FormField
                  label="Email address"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={inquiry.email}
                  onChange={(event) => setInquiry((current) => ({ ...current, email: event.target.value }))}
                  required
                />
              </>
            )}
            <FormField
              as="textarea"
              label="Message"
              name="message"
              value={inquiry.message}
              onChange={(event) => setInquiry((current) => ({ ...current, message: event.target.value }))}
              minLength={1}
              required
            />
            <Button type="submit" disabled={isSubmittingInquiry}>
              {isSubmittingInquiry ? 'Sending…' : 'Send inquiry'}
            </Button>
            {!user && (
              <p className="contact-card__note">We’ll email you a link to confirm your inquiry before it reaches the seller.</p>
            )}
          </form>
        </aside>
      </div>
    </div>
  )
}
