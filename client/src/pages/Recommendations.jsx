import { useState } from 'react'
import { Save, Sparkles } from 'lucide-react'
import Button from '../components/common/Button.jsx'
import EmptyState from '../components/common/EmptyState.jsx'
import FormField from '../components/common/FormField.jsx'
import SectionHeading from '../components/common/SectionHeading.jsx'
import PropertyCard from '../components/property/PropertyCard.jsx'
import { lahoreAreas } from '../data/locations.js'
import useFavoriteActions from '../hooks/useFavoriteActions.js'
import {
  useGetPreferencesQuery,
  useGetRecommendationsQuery,
  useUpdatePreferencesMutation,
} from '../services/api/recommendationsApi.js'
import { apiErrorMessage } from '../utils/apiErrors.js'

const propertyTypes = ['house', 'apartment', 'plot', 'office', 'shop', 'warehouse']
const emptyForm = {
  purpose: '',
  areas: [],
  types: [],
  budgetMin: '',
  budgetMax: '',
  minBedrooms: '',
  requirements: '',
  alertsEnabled: true,
  emailAlerts: false,
}

function toForm(preferences) {
  return {
    purpose: preferences.purpose ?? '',
    areas: preferences.areas,
    types: preferences.types,
    budgetMin: preferences.budgetMin ?? '',
    budgetMax: preferences.budgetMax ?? '',
    minBedrooms: preferences.minBedrooms ?? '',
    requirements: preferences.requirements,
    alertsEnabled: preferences.alertsEnabled,
    emailAlerts: preferences.emailAlerts,
  }
}

function toPayload(form) {
  const amount = (value) => (value === '' ? null : Number(value))
  return {
    purpose: form.purpose || null,
    areas: form.areas,
    types: form.types,
    budgetMin: amount(form.budgetMin),
    budgetMax: amount(form.budgetMax),
    minBedrooms: amount(form.minBedrooms),
    requirements: form.requirements,
    alertsEnabled: form.alertsEnabled,
    emailAlerts: form.emailAlerts,
  }
}

function ChipGroup({ legend, options, selected, onToggle }) {
  return (
    <fieldset className="chip-group">
      <legend>{legend}</legend>
      <div>
        {options.map((option) => (
          <label key={option} className={`chip${selected.includes(option) ? ' chip--selected' : ''}`}>
            <input type="checkbox" checked={selected.includes(option)} onChange={() => onToggle(option)} />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export default function Recommendations() {
  const { data: preferences } = useGetPreferencesQuery()
  const { data, isLoading, isFetching, error: loadError } = useGetRecommendationsQuery(12)
  const [updatePreferences, { isLoading: saving }] = useUpdatePreferencesMutation()
  const { favoriteIds, toggleFavorite } = useFavoriteActions()
  // Unsaved edits live in draft; until the user edits, the form shows saved preferences.
  const [draft, setDraft] = useState(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const form = draft ?? (preferences ? toForm(preferences) : emptyForm)

  function update(field, value) {
    setDraft({ ...form, [field]: value })
    setMessage('')
  }

  function toggle(field, value) {
    update(field, form[field].includes(value)
      ? form[field].filter((item) => item !== value)
      : [...form[field], value])
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    try {
      await updatePreferences(toPayload(form)).unwrap()
      setDraft(null)
      setMessage('Preferences saved. Your matches have been updated.')
    } catch (requestError) {
      setError(apiErrorMessage(requestError))
    }
  }

  const recommendations = data?.recommendations ?? []

  return (
    <div className="recommendations page-container section">
      <SectionHeading
        eyebrow="For you"
        title="Properties matched to you"
        description="Matches are ranked using your preferences, searches, and saved properties. Turn on alerts to hear about new matches and price drops."
      />

      <div className="recommendations__layout">
        <form className="preferences-card" onSubmit={handleSubmit}>
          <h2><Sparkles size={18} /> Your preferences</h2>
          {message && <div className="success-message" role="status">{message}</div>}
          {error && <div className="form-alert" role="alert">{error}</div>}
          <FormField
            as="select"
            label="Looking to"
            value={form.purpose}
            onChange={(event) => update('purpose', event.target.value)}
            options={[
              { value: '', label: 'Buy or rent' },
              { value: 'sale', label: 'Buy' },
              { value: 'rent', label: 'Rent' },
            ]}
          />
          <ChipGroup legend="Preferred areas" options={lahoreAreas} selected={form.areas} onToggle={(value) => toggle('areas', value)} />
          <ChipGroup legend="Property types" options={propertyTypes} selected={form.types} onToggle={(value) => toggle('types', value)} />
          <div className="preferences-card__row">
            <FormField label="Min budget (PKR)" type="number" min="0" value={form.budgetMin} onChange={(event) => update('budgetMin', event.target.value)} />
            <FormField label="Max budget (PKR)" type="number" min="0" value={form.budgetMax} onChange={(event) => update('budgetMax', event.target.value)} />
          </div>
          <FormField label="Minimum bedrooms" type="number" min="0" max="20" value={form.minBedrooms} onChange={(event) => update('minBedrooms', event.target.value)} />
          <FormField
            as="textarea"
            label="Requirements"
            rows={3}
            maxLength={500}
            placeholder="e.g. corner, near park, solar, furnished"
            hint="Listings that mention these words rank higher."
            value={form.requirements}
            onChange={(event) => update('requirements', event.target.value)}
          />
          <label className="toggle-row">
            <input type="checkbox" checked={form.alertsEnabled} onChange={(event) => update('alertsEnabled', event.target.checked)} />
            Notify me about new matching properties
          </label>
          <label className="toggle-row">
            <input type="checkbox" checked={form.emailAlerts} onChange={(event) => update('emailAlerts', event.target.checked)} />
            Also send matches and price drops by email
          </label>
          <Button type="submit" disabled={saving}>
            <Save size={16} /> {saving ? 'Saving…' : 'Save preferences'}
          </Button>
        </form>

        <section className="recommendations__results" aria-busy={isFetching}>
          {!data?.personalized && !isLoading && (
            <p className="recommendations__hint">
              Showing the newest listings. Save preferences, search, or favorite properties to personalise these matches.
            </p>
          )}
          {loadError && <div className="form-alert" role="alert">{apiErrorMessage(loadError)}</div>}
          {isLoading ? (
            <p role="status">Finding your matches…</p>
          ) : recommendations.length === 0 ? (
            <EmptyState title="No matches yet" description="Try widening your areas, types, or budget." />
          ) : (
            <div className="property-grid">
              {recommendations.map(({ property, matchScore, reasons }) => (
                <div key={property.id} className="match-card">
                  <span className="match-card__score">{matchScore}% match</span>
                  <PropertyCard
                    property={property}
                    isFavorite={favoriteIds.includes(property.id)}
                    onFavoriteToggle={(id) => void toggleFavorite(id)}
                  />
                  <ul className="match-card__reasons">
                    {reasons.map((reason) => <li key={reason}>{reason}</li>)}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
