import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import request from 'supertest'
import app from '../app.js'
import { buildProfile, scoreProperty } from '../services/recommendation.service.js'
import { updatePreferencesBodySchema } from '../validators/recommendation.validators.js'

const listing = (overrides = {}) => ({
  title: 'Corner house with garden',
  description: 'Spacious corner house near park with solar panels',
  type: 'house',
  purpose: 'sale',
  price: 30_000_000,
  bedrooms: 4,
  location: { area: 'DHA Phase 6' },
  ...overrides,
})

describe('property matching', () => {
  it('ranks a listing that fits explicit preferences above one that does not', () => {
    const profile = buildProfile({
      purpose: 'sale',
      areas: ['DHA Phase 6'],
      types: ['house'],
      budgetMin: 20_000_000,
      budgetMax: 35_000_000,
      minBedrooms: 3,
      requirements: 'solar garden',
    })

    const good = scoreProperty(listing(), profile)
    const poor = scoreProperty(listing({ type: 'plot', price: 90_000_000, bedrooms: 0, location: { area: 'Gulberg' }, description: '', title: '' }), profile)

    assert.ok(good.score >= 90, `expected a strong match, got ${good.score}`)
    assert.ok(poor.score < 30, `expected a weak match, got ${poor.score}`)
    assert.ok(good.reasons.some((reason) => reason.includes('DHA Phase 6')))
    assert.ok(good.reasons.some((reason) => reason.includes('budget')))
    assert.ok(good.reasons.some((reason) => reason.includes('solar')))
  })

  it('infers interests from search history and favorites when no preferences are saved', () => {
    const profile = buildProfile(
      null,
      [{ filters: { area: 'Johar Town', type: 'apartment', purpose: 'rent', maxPrice: 100_000 } }],
      [{ location: { area: 'Johar Town' }, type: 'apartment', purpose: 'rent' }],
    )

    assert.equal(profile.hasSignals, true)
    assert.equal(profile.inferredPurpose, 'rent')
    assert.equal(profile.budgetMax, 100_000)

    const match = scoreProperty(listing({ type: 'apartment', purpose: 'rent', price: 90_000, location: { area: 'Johar Town' } }), profile)
    const other = scoreProperty(listing(), profile)
    assert.ok(match.score > other.score)
  })

  it('reports no signals for a brand-new account', () => {
    assert.equal(buildProfile(null, [], []).hasSignals, false)
  })

  it('validates preference updates', () => {
    assert.equal(updatePreferencesBodySchema.safeParse({ areas: ['Gulberg'], budgetMax: 5_000_000 }).success, true)
    assert.equal(updatePreferencesBodySchema.safeParse({ areas: ['Karachi'] }).success, false)
    assert.equal(updatePreferencesBodySchema.safeParse({ budgetMin: 10, budgetMax: 5 }).success, false)
    assert.equal(updatePreferencesBodySchema.safeParse({ user: 'someone-else' }).success, false)
  })

  it('requires sign-in for recommendations and notifications', async () => {
    assert.equal((await request(app).get('/api/v1/recommendations')).status, 401)
    assert.equal((await request(app).get('/api/v1/notifications')).status, 401)
  })
})
