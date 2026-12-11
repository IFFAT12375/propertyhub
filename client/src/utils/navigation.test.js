import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { getNavigationLinks } from './navigation.js'

describe('role-based navigation', () => {
  it('shows public browsing and seller application links to guests', () => {
    assert.deepEqual(
      getNavigationLinks(null).map(({ label }) => label),
      ['Buy', 'Rent', 'List your property'],
    )
  })

  it('shows account features and seller application to regular users', () => {
    assert.deepEqual(
      getNavigationLinks({ role: 'user' }).map(({ label }) => label),
      ['Buy', 'Rent', 'Favorites', 'My inquiries', 'List your property'],
    )
  })

  it('shows listing and inquiry workspaces to active sellers', () => {
    assert.deepEqual(
      getNavigationLinks({ role: 'seller', accountStatus: 'active' }).map(({ label }) => label),
      ['Buy', 'Rent', 'My listings', 'Inquiries'],
    )
  })

  it('hides seller workspace links from suspended sellers', () => {
    assert.deepEqual(
      getNavigationLinks({ role: 'seller', accountStatus: 'suspended' }).map(({ label }) => label),
      ['Buy', 'Rent'],
    )
  })

  it('shows administration modules only to administrators', () => {
    assert.deepEqual(
      getNavigationLinks({ role: 'admin' }).map(({ label }) => label),
      ['Buy', 'Rent', 'Applications', 'Listings', 'Users'],
    )
  })
})
