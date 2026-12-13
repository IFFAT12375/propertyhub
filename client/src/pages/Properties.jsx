import { lazy, Suspense, useMemo, useState } from 'react'
import { useSelector } from 'react-redux'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, LayoutList, Map as MapIcon, RotateCcw } from 'lucide-react'
import Button from '../components/common/Button.jsx'
import EmptyState from '../components/common/EmptyState.jsx'
import PropertyGrid from '../components/property/PropertyGrid.jsx'
import { lahoreAreas } from '../data/locations.js'
import { useGetPropertiesQuery, useGetPropertyPinsQuery } from '../services/api/propertiesApi.js'
import useFavoriteActions from '../hooks/useFavoriteActions.js'
import { apiErrorMessage } from '../utils/apiErrors.js'
import { formatAmount, pricePresets, typeLabels, typePlurals, typesByCategory } from '../utils/properties.js'

const PropertyMap = lazy(() => import('../components/map/PropertyMap.jsx'))

const pageSize = 10
const filterKeys = ['purpose', 'location', 'category', 'type', 'minPrice', 'maxPrice', 'minBedrooms']
const sortOptions = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
]

function readFilters(params) {
  return Object.fromEntries(filterKeys.map((key) => [key, params.get(key) || '']))
}

function pageTitle({ purpose, location, category, type }) {
  const what = type
    ? typePlurals[type]
    : category === 'commercial'
      ? 'Commercial properties'
      : category === 'residential'
        ? 'Homes and plots'
        : 'Properties'
  const forWhat = purpose === 'rent' ? ' for rent' : purpose === 'sale' ? ' for sale' : ' for sale and rent'
  return `${what}${forWhat} in ${location || 'Lahore'}`
}

function priceOptions(purpose, current) {
  const presets = purpose ? pricePresets[purpose] : [...pricePresets.rent, ...pricePresets.sale]
  const values = new Set(presets)
  if (current) values.add(Number(current))
  return [...values].sort((a, b) => a - b)
}

export default function Properties() {
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = readFilters(searchParams)
  const view = searchParams.get('view') === 'map' ? 'map' : 'list'
  const sort = sortOptions.some(({ value }) => value === searchParams.get('sort'))
    ? searchParams.get('sort')
    : 'newest'
  const currentPage = Math.max(1, Number(searchParams.get('page')) || 1)
  const user = useSelector((state) => state.auth.user)
  const navigate = useNavigate()
  const { favoriteIds, error: favoriteError, toggleFavorite } = useFavoriteActions()
  const [activeId, setActiveId] = useState(null)

  const invalidPriceRange =
    filters.minPrice && filters.maxPrice && Number(filters.minPrice) > Number(filters.maxPrice)
  const apiFilters = useMemo(() => ({
    area: filters.location,
    purpose: filters.purpose,
    category: filters.category,
    type: filters.type,
    minPrice: filters.minPrice,
    maxPrice: filters.maxPrice,
    minBedrooms: filters.minBedrooms,
  }), [filters.category, filters.location, filters.maxPrice, filters.minBedrooms, filters.minPrice, filters.purpose, filters.type])

  const listQuery = useGetPropertiesQuery(
    { ...apiFilters, page: currentPage, limit: pageSize, sort },
    { skip: Boolean(invalidPriceRange) || view === 'map' },
  )
  const pinQuery = useGetPropertyPinsQuery(apiFilters, { skip: Boolean(invalidPriceRange) || view !== 'map' })

  const pins = useMemo(() => {
    const list = [...(pinQuery.data?.pins || [])]
    if (sort === 'price_asc') list.sort((a, b) => a.price - b.price)
    if (sort === 'price_desc') list.sort((a, b) => b.price - a.price)
    return list
  }, [pinQuery.data, sort])

  const { data, error, isLoading, isFetching, refetch } = view === 'map' ? pinQuery : listQuery
  const results = view === 'map' ? pins : (listQuery.data?.properties || [])
  const totalItems = view === 'map' ? pins.length : (listQuery.data?.pagination?.totalItems ?? 0)
  const totalPages = Math.max(1, listQuery.data?.pagination?.totalPages || 1)
  const safePage = Math.min(currentPage, totalPages)
  const activeFilterCount = filterKeys.filter((key) => filters[key]).length

  function updateParams(changes, { keepPage = false } = {}) {
    const params = new URLSearchParams(searchParams)
    Object.entries(changes).forEach(([key, value]) => {
      if (value) params.set(key, value)
      else params.delete(key)
    })
    if (!keepPage) params.delete('page')
    setSearchParams(params)
  }

  function setFilter(name, value) {
    const changes = { [name]: value }
    if (name === 'purpose') {
      // Sale and rent budgets are on different scales.
      changes.minPrice = ''
      changes.maxPrice = ''
    }
    if (name === 'type') changes.category = ''
    updateParams(changes)
  }

  function changePage(page) {
    updateParams({ page: page > 1 ? String(page) : '' }, { keepPage: true })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function resetFilters() {
    const params = new URLSearchParams()
    if (view === 'map') params.set('view', 'map')
    setSearchParams(params)
  }

  function handleFavoriteToggle(propertyId) {
    if (!user) {
      navigate('/login?redirect=%2Ffavorites')
      return
    }
    void toggleFavorite(propertyId)
  }

  const resultsList = invalidPriceRange ? (
    <EmptyState
      title="Check your price range"
      description="The minimum price is higher than the maximum."
      action={<Button variant="outline" onClick={() => updateParams({ minPrice: '', maxPrice: '' })}>Clear prices</Button>}
    />
  ) : error ? (
    <EmptyState
      title="Properties could not be loaded"
      description={apiErrorMessage(error)}
      action={<Button variant="outline" onClick={refetch}>Try again</Button>}
    />
  ) : isLoading ? (
    <div className={`property-grid property-grid--${view === 'map' ? 'grid' : 'list'}`} aria-busy="true">
      {Array.from({ length: 4 }, (_, index) => <div key={index} className="card-skeleton card-skeleton--row" />)}
    </div>
  ) : (
    <PropertyGrid
      className={isFetching ? 'is-refreshing' : ''}
      properties={results}
      variant={view === 'map' ? 'grid' : 'list'}
      activeId={activeId}
      onHover={view === 'map' ? setActiveId : undefined}
      favoriteIds={favoriteIds}
      onFavoriteToggle={handleFavoriteToggle}
      emptyAction={activeFilterCount > 0 && <Button variant="outline" onClick={resetFilters}>Clear filters</Button>}
    />
  )

  return (
    <div className={`search-page search-page--${view}`}>
      <div className="filter-bar">
        <div className="filter-bar__inner page-container">
          <div className="segmented" role="group" aria-label="Purpose">
            {[['', 'All'], ['sale', 'Buy'], ['rent', 'Rent']].map(([value, label]) => (
              <button
                key={label}
                type="button"
                aria-pressed={filters.purpose === value}
                className={filters.purpose === value ? 'is-active' : ''}
                onClick={() => setFilter('purpose', value)}
              >
                {label}
              </button>
            ))}
          </div>
          <FilterSelect label="Area" value={filters.location} onChange={(value) => setFilter('location', value)}>
            <option value="">All areas</option>
            {lahoreAreas.map((area) => <option key={area} value={area}>{area}</option>)}
          </FilterSelect>
          <FilterSelect
            label="Type"
            value={filters.type || (filters.category ? `category:${filters.category}` : '')}
            onChange={(value) => {
              if (value.startsWith('category:')) updateParams({ category: value.slice(9), type: '' })
              else setFilter('type', value)
            }}
          >
            <option value="">All types</option>
            {Object.entries(typesByCategory).map(([category, types]) => (
              <optgroup key={category} label={category === 'residential' ? 'Residential' : 'Commercial'}>
                <option value={`category:${category}`}>All {category}</option>
                {types.map((type) => <option key={type} value={type}>{typeLabels[type]}</option>)}
              </optgroup>
            ))}
          </FilterSelect>
          <FilterSelect label="Min price" value={filters.minPrice} onChange={(value) => setFilter('minPrice', value)}>
            <option value="">No min</option>
            {priceOptions(filters.purpose, filters.minPrice).map((price) => (
              <option key={price} value={price}>{formatAmount(price)}</option>
            ))}
          </FilterSelect>
          <FilterSelect label="Max price" value={filters.maxPrice} onChange={(value) => setFilter('maxPrice', value)}>
            <option value="">No max</option>
            {priceOptions(filters.purpose, filters.maxPrice).map((price) => (
              <option key={price} value={price}>{formatAmount(price)}</option>
            ))}
          </FilterSelect>
          <FilterSelect label="Beds" value={filters.minBedrooms} onChange={(value) => setFilter('minBedrooms', value)}>
            <option value="">Any</option>
            {[1, 2, 3, 4, 5].map((count) => <option key={count} value={count}>{count}+</option>)}
          </FilterSelect>
          {activeFilterCount > 0 && (
            <button type="button" className="filter-bar__reset" onClick={resetFilters}>
              <RotateCcw size={14} aria-hidden="true" /> Reset
            </button>
          )}
        </div>
      </div>

      <div className="search-page__body page-container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <span aria-hidden="true">›</span>
          <Link to="/properties">Lahore</Link>
          {filters.location && (
            <>
              <span aria-hidden="true">›</span>
              <span aria-current="page">{filters.location}</span>
            </>
          )}
        </nav>
        <div className="search-page__head">
          <div>
            <h1>{pageTitle(filters)}</h1>
            <p aria-live="polite">
              {isLoading ? 'Searching…' : `${totalItems} ${totalItems === 1 ? 'result' : 'results'}`}
              {view === 'map' && pinQuery.data?.truncated && ' (showing the newest 300 on the map)'}
            </p>
          </div>
          <div className="search-page__tools">
            <label className="sort-select">
              <span>Sort</span>
              <select value={sort} onChange={(event) => updateParams({ sort: event.target.value === 'newest' ? '' : event.target.value })}>
                {sortOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <div className="segmented segmented--icons" role="group" aria-label="View">
              <button
                type="button"
                aria-pressed={view === 'list'}
                className={view === 'list' ? 'is-active' : ''}
                onClick={() => updateParams({ view: '' })}
              >
                <LayoutList size={16} aria-hidden="true" /> List
              </button>
              <button
                type="button"
                aria-pressed={view === 'map'}
                className={view === 'map' ? 'is-active' : ''}
                onClick={() => updateParams({ view: 'map' })}
              >
                <MapIcon size={16} aria-hidden="true" /> Map
              </button>
            </div>
          </div>
        </div>
        {favoriteError && <p className="form-alert" role="alert">{favoriteError}</p>}

        {view === 'map' ? (
          <div className="map-split">
            <div className="map-split__list">{resultsList}</div>
            <div className="map-split__map">
              <Suspense fallback={<div className="map-placeholder">Loading map…</div>}>
                <PropertyMap
                  properties={data && !invalidPriceRange ? pins : []}
                  activeId={activeId}
                  onActiveChange={setActiveId}
                />
              </Suspense>
            </div>
          </div>
        ) : (
          <>
            {resultsList}
            {totalPages > 1 && !error && (
              <nav className="pagination pagination--numbered" aria-label="Result pages">
                <Button variant="outline" size="small" disabled={safePage === 1 || isFetching} onClick={() => changePage(safePage - 1)}>
                  <ChevronLeft size={16} aria-hidden="true" /> Previous
                </Button>
                {Array.from({ length: totalPages }, (_, index) => index + 1)
                  .filter((page) => page === 1 || page === totalPages || Math.abs(page - safePage) <= 1)
                  .map((page, index, pages) => (
                    <span key={page} className="pagination__pages">
                      {index > 0 && page - pages[index - 1] > 1 && <span aria-hidden="true">…</span>}
                      <button
                        type="button"
                        className={page === safePage ? 'is-active' : ''}
                        aria-current={page === safePage ? 'page' : undefined}
                        onClick={() => changePage(page)}
                      >
                        {page}
                      </button>
                    </span>
                  ))}
                <Button variant="outline" size="small" disabled={safePage === totalPages || isFetching} onClick={() => changePage(safePage + 1)}>
                  Next <ChevronRight size={16} aria-hidden="true" />
                </Button>
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function FilterSelect({ label, value, onChange, children }) {
  return (
    <label className={`filter-select${value ? ' has-value' : ''}`}>
      <span className="filter-select__label">{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
    </label>
  )
}
