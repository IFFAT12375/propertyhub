const publicLinks = [
  { to: '/properties?purpose=sale', label: 'Buy' },
  { to: '/properties?purpose=rent', label: 'Rent' },
  { to: '/properties?view=map', label: 'Map search' },
]

const roleLinks = {
  user: [
    { to: '/recommendations', label: 'For you' },
    { to: '/favorites', label: 'Favorites' },
    { to: '/inquiries', label: 'My inquiries' },
  ],
  seller: [
    { to: '/seller/properties', label: 'My listings' },
    { to: '/seller/inquiries', label: 'Inquiries' },
  ],
  admin: [
    { to: '/admin/seller-applications', label: 'Applications' },
    { to: '/admin/properties', label: 'Listings' },
    { to: '/admin/users', label: 'Users' },
  ],
}

export function getNavigationLinks(user) {
  if (!user) {
    return publicLinks
  }

  if (user.role === 'seller' && user.accountStatus !== 'active') {
    return publicLinks
  }

  if (user.role === 'user' && user.signupType === 'seller') {
    return [
      ...publicLinks,
      ...roleLinks.user,
      { to: '/seller/application', label: 'Seller application' },
    ]
  }

  return [...publicLinks, ...(roleLinks[user.role] ?? [])]
}

export function getAccountTypeLabel(user) {
  if (user.role === 'admin') return 'Admin account'
  if (user.role === 'seller' || user.signupType === 'seller') return 'Seller account'
  return 'Buyer account'
}
