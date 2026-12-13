import { useState } from 'react'
import { Search } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { lahoreAreas } from '../../data/locations.js'
import { formatAmount, pricePresets, typeLabels } from '../../utils/properties.js'

const tabs = [
  { value: 'sale', label: 'Buy' },
  { value: 'rent', label: 'Rent' },
]

// Home page search: purpose tabs over location, type, budget, and bedrooms.
export default function SearchBar() {
  const [values, setValues] = useState({
    purpose: 'sale',
    location: '',
    type: '',
    maxPrice: '',
    minBedrooms: '',
  })
  const navigate = useNavigate()

  function update(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    const query = new URLSearchParams()
    Object.entries(values).forEach(([key, value]) => {
      if (value) query.set(key, value)
    })
    navigate(`/properties?${query}`)
  }

  return (
    <form className="hero-search" onSubmit={handleSubmit} role="search">
      <div className="hero-search__tabs" role="tablist" aria-label="Buy or rent">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={values.purpose === tab.value}
            className={values.purpose === tab.value ? 'is-active' : ''}
            onClick={() => setValues((current) => ({ ...current, purpose: tab.value, maxPrice: '' }))}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div className="hero-search__fields">
        <label className="hero-search__field hero-search__field--location">
          <span>Location</span>
          <select name="location" value={values.location} onChange={update}>
            <option value="">All of Lahore</option>
            {lahoreAreas.map((area) => <option key={area} value={area}>{area}</option>)}
          </select>
        </label>
        <label className="hero-search__field">
          <span>Property type</span>
          <select name="type" value={values.type} onChange={update}>
            <option value="">Any type</option>
            {Object.entries(typeLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <label className="hero-search__field">
          <span>{values.purpose === 'rent' ? 'Monthly budget' : 'Budget'}</span>
          <select name="maxPrice" value={values.maxPrice} onChange={update}>
            <option value="">No limit</option>
            {pricePresets[values.purpose].map((price) => (
              <option key={price} value={price}>Up to {formatAmount(price)}</option>
            ))}
          </select>
        </label>
        <label className="hero-search__field">
          <span>Bedrooms</span>
          <select name="minBedrooms" value={values.minBedrooms} onChange={update}>
            <option value="">Any</option>
            {[1, 2, 3, 4, 5].map((count) => <option key={count} value={count}>{count}+</option>)}
          </select>
        </label>
        <button type="submit" className="hero-search__submit">
          <Search size={18} aria-hidden="true" /> Find
        </button>
      </div>
    </form>
  )
}
