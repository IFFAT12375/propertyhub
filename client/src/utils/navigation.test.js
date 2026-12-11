import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { getNavigationLinks } from './navigation.js'

describe('role-based navigation', () => {
  it('shows only public browsing links to guests', () => {
    assert.deepEqual(
      getNavigationLinks(null).map(({ label }) => label),
      ['Buy', 'Rent'],
    )
  })

  it('shows account features but no seller listing link to regular users', () => {
    assert.deepEqual(
      getNavigationLinks({ role: 'user', signupType: 'user' }).map(({ label }) => label),
      ['Buy', 'Rent', 'Favorites', 'My inquiries'],
    )
  })

  it('shows application status to pending seller applicants', () => {
    assert.deepEqual(
      getNavigationLinks({ role: 'user', signupType: 'seller' }).map(({ label }) => label),
      ['Buy', 'Rent', 'Favorites', 'My inquiries', 'Seller application'],
    )
  })

  it('shows seller workspace links after a seller application is approved', () => {
    assert.deepEqual(
      getNavigationLinks({
        role: 'seller',
        signupType: 'seller',
        accountStatus: 'active',
      }).map(({ label }) => label),
      ['Buy', 'Rent', 'My listings', 'Inquiries'],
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
