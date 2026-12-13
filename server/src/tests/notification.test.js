import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { logger } from '../config/logger.js'
import Favorite from '../models/Favorite.js'
import Notification from '../models/Notification.js'
import PropertyPreference from '../models/PropertyPreference.js'
import * as notificationService from '../services/notification.service.js'

const ownerId = '507f191e810c19729de860ea'
const property = {
  _id: '507f1f77bcf86cd799439011',
  owner: ownerId,
  title: 'Family house',
  type: 'house',
  purpose: 'sale',
  price: 25_000_000,
  bedrooms: 4,
  availabilityStatus: 'sold',
  location: { area: 'Gulberg' },
}

describe('smart notifications', () => {
  it('alerts everyone who saved a listing about a price drop, except the owner', async (t) => {
    let inserted
    t.mock.method(Favorite, 'find', () => ({
      select: () => ({ limit: () => ({ lean: async () => [{ user: 'buyer-1' }, { user: ownerId }, { user: 'buyer-2' }] }) }),
    }))
    t.mock.method(PropertyPreference, 'find', () => ({ select: () => ({ lean: async () => [] }) }))
    t.mock.method(Notification, 'insertMany', async (docs) => { inserted = docs })

    const count = await notificationService.notifyPriceDrop(property, 30_000_000)

    assert.equal(count, 2)
    assert.deepEqual(inserted.map(({ user }) => user), ['buyer-1', 'buyer-2'])
    assert.equal(inserted[0].type, 'price_drop')
    assert.match(inserted[0].message, /3 crore to PKR 2\.5 crore/)
    assert.equal(inserted[0].link, `/properties/${property._id}`)
  })

  it('tells savers when a listing is sold', async (t) => {
    let inserted
    t.mock.method(Favorite, 'find', () => ({
      select: () => ({ limit: () => ({ lean: async () => [{ user: 'buyer-1' }] }) }),
    }))
    t.mock.method(Notification, 'insertMany', async (docs) => { inserted = docs })

    await notificationService.notifySavedListingStatus(property)

    assert.equal(inserted[0].type, 'saved_listing')
    assert.match(inserted[0].message, /has been sold/)
  })

  it('never throws when delivery fails, so the triggering action still succeeds', async (t) => {
    t.mock.method(Favorite, 'find', () => { throw new Error('database down') })
    t.mock.method(logger, 'error', () => {})

    assert.equal(await notificationService.notifyPriceDrop(property, 30_000_000), 0)
  })

  it('skips inquiry updates for guest inquiries', async () => {
    assert.equal(await notificationService.notifyInquiryUpdate({ seeker: null, followUpStatus: 'contacted' }), 0)
  })
})
