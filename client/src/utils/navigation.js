const publicLinks = [
  { to: '/properties?purpose=sale', label: 'Buy' },
  { to: '/properties?purpose=rent', label: 'Rent' },
]

const sellerApplicationLink = {
  to: '/seller/apply',
  label: 'List your property',
}

const roleLinks = {
  user: [
    { to: '/favorites', label: 'Favorites' },
    { to: '/inquiries', label: 'My inquiries' },
    sellerApplicationLink,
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
    return [...publicLinks, sellerApplicationLink]
  }

  if (user.role === 'seller' && user.accountStatus !== 'active') {
    return publicLinks
  }

  return [...publicLinks, ...(roleLinks[user.role] ?? [])]
}
