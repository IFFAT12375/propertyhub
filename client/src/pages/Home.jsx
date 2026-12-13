import { lazy, Suspense, useState } from 'react'
import {
  ArrowRight,
  BellRing,
  Bot,
  Building2,
  Home as HomeIcon,
  LandPlot,
  Map as MapIcon,
  Sparkles,
} from 'lucide-react'
import { useSelector } from 'react-redux'
import { Link, useNavigate } from 'react-router-dom'
import heroImage from '../assets/hero-home.jpg'
import Button from '../components/common/Button.jsx'
import EmptyState from '../components/common/EmptyState.jsx'
import SearchBar from '../components/common/SearchBar.jsx'
import PropertyGrid from '../components/property/PropertyGrid.jsx'
import { lahoreAreas } from '../data/locations.js'
import {
  useGetPropertiesQuery,
  useGetPropertyPinsQuery,
  useGetPropertyStatsQuery,
} from '../services/api/propertiesApi.js'
import useFavoriteActions from '../hooks/useFavoriteActions.js'
import { apiErrorMessage } from '../utils/apiErrors.js'
import { openAssistant } from '../utils/assistant.js'
import { formatAmount, typePlurals } from '../utils/properties.js'

const PropertyMap = lazy(() => import('../components/map/PropertyMap.jsx'))

const browseTabs = [
  { key: 'homes', label: 'Homes', icon: HomeIcon, types: ['house', 'apartment'] },
  { key: 'plots', label: 'Plots', icon: LandPlot, types: ['plot'] },
  { key: 'commercial', label: 'Commercial', icon: Building2, types: ['shop', 'office', 'warehouse'] },
]

const budgets = {
  sale: [5_000_000, 20_000_000, 50_000_000, 100_000_000],
  rent: [50_000, 100_000, 200_000],
}

export default function Home() {
  const user = useSelector((state) => state.auth.user)
  const navigate = useNavigate()
  const {
    favoriteIds,
    error: favoriteError,
    toggleFavorite,
  } = useFavoriteActions()
  const { data, error, isLoading, refetch } = useGetPropertiesQuery({ page: 1, limit: 8 })
  const { data: stats } = useGetPropertyStatsQuery()
  const { data: pinData } = useGetPropertyPinsQuery({})
  const [browseTab, setBrowseTab] = useState('homes')
  const latest = data?.properties || []
  const activeTab = browseTabs.find(({ key }) => key === browseTab)
  const areasByCount = [...lahoreAreas].sort(
    (a, b) => (stats?.areas[b] || 0) - (stats?.areas[a] || 0),
  )

  function countFor(purpose, type) {
    return stats?.types.find((entry) => entry.purpose === purpose && entry.type === type)?.count || 0
  }

  function handleFavoriteToggle(propertyId) {
    if (!user) {
      navigate('/login?redirect=%2Ffavorites')
      return
    }
    void toggleFavorite(propertyId)
  }

  return (
    <div className="home-page">
      <section className="home-hero" style={{ '--hero-image': `url(${heroImage})` }}>
        <div className="page-container home-hero__inner">
          <h1>Property for sale and rent in Lahore</h1>
          <p className="home-hero__lead">
            Houses, apartments, plots, and commercial space from DHA to Bahria Town.
            Every listing is checked before it goes live.
          </p>
          <SearchBar />
          <div className="home-hero__quick">
            <span>Popular:</span>
            {['DHA Phase 6', 'Gulberg', 'Bahria Town', 'Johar Town'].map((area) => (
              <Link key={area} to={`/properties?location=${encodeURIComponent(area)}`}>{area}</Link>
            ))}
          </div>
        </div>
      </section>

      {stats && (
        <div className="home-stats page-container" aria-label="Listing summary">
          <div><strong>{stats.total}</strong><span>live listings</span></div>
          <div><strong>{Object.keys(stats.areas).length}</strong><span>areas covered</span></div>
          <div>
            <strong>{stats.types.filter(({ purpose }) => purpose === 'rent').reduce((sum, { count }) => sum + count, 0)}</strong>
            <span>for rent</span>
          </div>
          <div><strong>100%</strong><span>reviewed by our team</span></div>
        </div>
      )}

      <section className="home-section page-container" aria-labelledby="browse-heading">
        <div className="home-section__head">
          <h2 id="browse-heading">Browse properties</h2>
        </div>
        <div className="browse-card">
          <div className="browse-card__tabs" role="tablist" aria-label="Property groups">
            {browseTabs.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={browseTab === key}
                className={browseTab === key ? 'is-active' : ''}
                onClick={() => setBrowseTab(key)}
              >
                <Icon size={17} aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
          <div className="browse-card__body" role="tabpanel">
            <div className="browse-card__group">
              <h3>By type</h3>
              {activeTab.types.flatMap((type) => ['sale', 'rent'].map((purpose) => (
                <Link key={`${type}-${purpose}`} to={`/properties?purpose=${purpose}&type=${type}`}>
                  {typePlurals[type]} for {purpose === 'rent' ? 'rent' : 'sale'}
                  <span>{countFor(purpose, type)}</span>
                </Link>
              )))}
            </div>
            <div className="browse-card__group">
              <h3>By area</h3>
              {areasByCount.slice(0, 6).map((area) => (
                <Link
                  key={area}
                  to={`/properties?location=${encodeURIComponent(area)}&type=${activeTab.types[0]}`}
                >
                  {typePlurals[activeTab.types[0]]} in {area}
                </Link>
              ))}
            </div>
            <div className="browse-card__group">
              <h3>By budget</h3>
              {budgets.sale.map((price) => (
                <Link key={`sale-${price}`} to={`/properties?purpose=sale&type=${activeTab.types[0]}&maxPrice=${price}`}>
                  Buy under {formatAmount(price)}
                </Link>
              ))}
              {activeTab.key !== 'plots' && budgets.rent.map((price) => (
                <Link key={`rent-${price}`} to={`/properties?purpose=rent&type=${activeTab.types[0]}&maxPrice=${price}`}>
                  Rent under {formatAmount(price)} a month
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="home-section page-container" aria-labelledby="latest-heading">
        <div className="home-section__head">
          <h2 id="latest-heading">Recently added</h2>
          <Link className="home-section__link" to="/properties">
            View all {stats ? stats.total : ''} properties <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        {isLoading ? (
          <div className="property-grid" aria-busy="true">
            {Array.from({ length: 4 }, (_, index) => <div key={index} className="card-skeleton" />)}
          </div>
        ) : error ? (
          <EmptyState
            title="Listings could not be loaded"
            description={apiErrorMessage(error)}
            action={<Button variant="outline" onClick={refetch}>Try again</Button>}
          />
        ) : (
          <PropertyGrid
            properties={latest}
            favoriteIds={favoriteIds}
            onFavoriteToggle={handleFavoriteToggle}
            emptyTitle="No listings yet"
            emptyDescription="New properties appear here as soon as they are approved."
          />
        )}
        {favoriteError && <p className="form-alert" role="alert">{favoriteError}</p>}
      </section>

      <section className="home-section page-container" aria-labelledby="map-heading">
        <div className="home-map">
          <div className="home-map__copy">
            <span className="home-map__icon"><MapIcon size={20} aria-hidden="true" /></span>
            <h2 id="map-heading">See where every listing is</h2>
            <p>
              Prices are pinned on a street map of Lahore. Open any property to see the
              schools, hospitals, markets, mosques, and bus stops around it, with walking distances.
            </p>
            <Button as="link" to="/properties?view=map">
              Open map search <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </div>
          <div className="home-map__frame">
            <Suspense fallback={<div className="map-placeholder">Loading map…</div>}>
              <PropertyMap properties={pinData?.pins || []} scrollWheelZoom={false} />
            </Suspense>
          </div>
        </div>
      </section>

      <section className="home-section page-container" aria-labelledby="areas-heading">
        <div className="home-section__head">
          <h2 id="areas-heading">Popular areas</h2>
        </div>
        <div className="area-grid">
          {areasByCount.map((area) => (
            <Link key={area} className="area-tile" to={`/properties?location=${encodeURIComponent(area)}`}>
              <strong>{area}</strong>
              <span>
                {stats?.areas[area]
                  ? `${stats.areas[area]} listing${stats.areas[area] === 1 ? '' : 's'}`
                  : 'No listings yet'}
              </span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      <section className="home-section page-container" aria-labelledby="tools-heading">
        <div className="home-section__head">
          <h2 id="tools-heading">Help with your search</h2>
        </div>
        <div className="tool-grid">
          <article className="tool-card">
            <Bot size={22} aria-hidden="true" />
            <h3>Ask the property assistant</h3>
            <p>
              Ask about transfer fees, fard and intiqal, rent agreements, or what 2 crore buys in
              DHA. Type or speak in English or Urdu.
            </p>
            <button type="button" className="text-button" onClick={() => openAssistant()}>
              Start a chat <ArrowRight size={14} aria-hidden="true" />
            </button>
          </article>
          <article className="tool-card">
            <Sparkles size={22} aria-hidden="true" />
            <h3>Get matched listings</h3>
            <p>
              Tell us your budget, areas, and must-haves. We score every listing against them and
              show the best fits first.
            </p>
            <Link className="text-button" to="/recommendations">
              Set my preferences <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </article>
          <article className="tool-card">
            <BellRing size={22} aria-hidden="true" />
            <h3>Hear about price drops</h3>
            <p>
              Save a listing and we’ll tell you when its price falls or it goes off the market,
              plus new listings that match what you want.
            </p>
            <Link className="text-button" to={user ? '/favorites' : '/register'}>
              {user ? 'See saved listings' : 'Create a free account'} <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </article>
        </div>
      </section>

      {(!user ||
        (user.role === 'user' && user.signupType === 'seller') ||
        (user.role === 'seller' && user.accountStatus === 'active')) && (
        <section className="page-container">
          <div className="home-seller">
            <div>
              <h2>
                {user?.role === 'seller'
                  ? 'Manage your listings'
                  : user
                    ? 'Your seller application'
                    : 'Selling or renting out a property?'}
              </h2>
              <p>
                {user?.role === 'seller'
                  ? 'Add a property, update prices, and reply to verified inquiries.'
                  : user
                    ? 'You can post listings as soon as an administrator approves your application.'
                    : 'Create a seller account, get approved, and reach buyers searching in Lahore. Listing is free.'}
              </p>
            </div>
            <Button
              as="link"
              to={user?.role === 'seller'
                ? '/seller'
                : user
                  ? '/seller/application'
                  : '/register'}
              variant="light"
            >
              {user?.role === 'seller'
                ? 'Open seller dashboard'
                : user
                  ? 'View application'
                  : 'Post your property'} <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </div>
        </section>
      )}
    </div>
  )
}
