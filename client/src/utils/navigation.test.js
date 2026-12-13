import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { getAccountTypeLabel, getNavigationLinks } from './navigation.js'

describe('role-based navigation', () => {
  it('identifies buyer, pending seller, approved seller, and admin accounts', () => {
    assert.equal(getAccountTypeLabel({ role: 'user', signupType: 'user' }), 'Buyer account')
    assert.equal(getAccountTypeLabel({ role: 'user', signupType: 'seller' }), 'Seller account')
    assert.equal(getAccountTypeLabel({ role: 'seller' }), 'Seller account')
    assert.equal(getAccountTypeLabel({ role: 'admin' }), 'Admin account')
  })

  it('shows only public browsing links to guests', () => {
    assert.deepEqual(
      getNavigationLinks(null).map(({ label }) => label),
      ['Buy', 'Rent', 'Map search'],
    )
  })

  it('shows account features but no seller listing link to regular users', () => {
    assert.deepEqual(
      getNavigationLinks({ role: 'user', signupType: 'user' }).map(({ label }) => label),
      ['Buy', 'Rent', 'Map search', 'For you', 'Favorites', 'My inquiries'],
    )
  })

  it('shows application status to pending seller applicants', () => {
    assert.deepEqual(
      getNavigationLinks({ role: 'user', signupType: 'seller' }).map(({ label }) => label),
      ['Buy', 'Rent', 'Map search', 'For you', 'Favorites', 'My inquiries', 'Seller application'],
    )
  })

  it('shows seller workspace links after a seller application is approved', () => {
    assert.deepEqual(
      getNavigationLinks({
        role: 'seller',
        signupType: 'seller',
        accountStatus: 'active',
      }).map(({ label }) => label),
      ['Buy', 'Rent', 'Map search', 'My listings', 'Inquiries'],
    )
  })

  it('shows listing and inquiry workspaces to active sellers', () => {
    assert.deepEqual(
      getNavigationLinks({ role: 'seller', accountStatus: 'active' }).map(({ label }) => label),
      ['Buy', 'Rent', 'Map search', 'My listings', 'Inquiries'],
    )
  })

  it('hides seller workspace links from suspended sellers', () => {
    assert.deepEqual(
      getNavigationLinks({ role: 'seller', accountStatus: 'suspended' }).map(({ label }) => label),
      ['Buy', 'Rent', 'Map search'],
    )
  })

  it('shows administration modules only to administrators', () => {
    assert.deepEqual(
      getNavigationLinks({ role: 'admin' }).map(({ label }) => label),
      ['Buy', 'Rent', 'Map search', 'Applications', 'Listings', 'Users'],
    )
  })
})
