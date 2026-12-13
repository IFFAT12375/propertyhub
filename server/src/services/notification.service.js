import Favorite from '../models/Favorite.js'
import Notification from '../models/Notification.js'
import Property from '../models/Property.js'
import PropertyPreference from '../models/PropertyPreference.js'
import User from '../models/User.js'
import { logger } from '../config/logger.js'
import AppError from '../utils/AppError.js'
import { sendNotificationEmail } from './email.service.js'

const maxRecipientsPerEvent = 500
const maxEmailsPerEvent = 50

function pagination(page, limit, totalItems) {
  return { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) }
}

function serializeNotification(notification) {
  return {
    id: String(notification._id),
    type: notification.type,
    title: notification.title,
    message: notification.message,
    link: notification.link,
    readAt: notification.readAt,
    createdAt: notification.createdAt,
  }
}

function listingName(property) {
  return property.title || `${property.type} in ${property.location?.area ?? 'Lahore'}`
}

function formatPrice(value) {
  if (value >= 10_000_000) return `PKR ${(value / 10_000_000).toFixed(2).replace(/\.?0+$/, '')} crore`
  if (value >= 100_000) return `PKR ${(value / 100_000).toFixed(2).replace(/\.?0+$/, '')} lakh`
  return `PKR ${value.toLocaleString('en-PK')}`
}

// Notifications are a side effect: a failure is logged but never breaks the
// listing, review, or inquiry action that triggered it.
async function safely(event, task) {
  try {
    return await task()
  } catch (error) {
    logger.error({ message: 'Notification could not be delivered', event, errorName: error.name })
    return 0
  }
}

async function deliver(userIds, notification, { emailUserIds = [] } = {}) {
  const uniqueIds = [...new Set(userIds.map(String))].slice(0, maxRecipientsPerEvent)
  if (!uniqueIds.length) return 0
  await Notification.insertMany(uniqueIds.map((user) => ({ user, ...notification })))

  const emailIds = [...new Set(emailUserIds.map(String))]
    .filter((id) => uniqueIds.includes(id))
    .slice(0, maxEmailsPerEvent)
  if (emailIds.length) {
    const recipients = await User.find({ _id: { $in: emailIds }, accountStatus: 'active' }).select('email').lean()
    await Promise.allSettled(recipients.map(({ email }) => sendNotificationEmail({ email, ...notification })))
  }
  return uniqueIds.length
}

export async function listNotifications(userId, { page, limit, unreadOnly }) {
  const filter = { user: userId }
  if (unreadOnly) filter.readAt = null
  const [notifications, totalItems, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: userId, readAt: null }),
  ])
  return {
    notifications: notifications.map(serializeNotification),
    unreadCount,
    pagination: pagination(page, limit, totalItems),
  }
}

export async function markAsRead(userId, notificationId) {
  const notification = await Notification.findOneAndUpdate(
    { _id: notificationId, user: userId },
    { $set: { readAt: new Date() } },
    { returnDocument: 'after' },
  ).lean()
  if (!notification) throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found.')
  return serializeNotification(notification)
}

export async function markAllAsRead(userId) {
  const result = await Notification.updateMany({ user: userId, readAt: null }, { $set: { readAt: new Date() } })
  return { updated: result.modifiedCount }
}

// New approved listing: alert users whose saved preferences it matches.
export function notifyNewMatchingProperty(property) {
  return safely('new_match', async () => {
    const price = property.price
    const preferences = await PropertyPreference.find({
      alertsEnabled: true,
      user: { $ne: property.owner?._id ?? property.owner },
      $and: [
        { $or: [{ purpose: null }, { purpose: property.purpose }] },
        { $or: [{ areas: { $size: 0 } }, { areas: property.location?.area }] },
        { $or: [{ types: { $size: 0 } }, { types: property.type }] },
        { $or: [{ budgetMax: null }, { budgetMax: { $gte: price / 1.1 } }] },
        { $or: [{ budgetMin: null }, { budgetMin: { $lte: price / 0.9 } }] },
        { $or: [{ minBedrooms: null }, { minBedrooms: { $lte: property.bedrooms } }] },
      ],
      // A preference with nothing set would match every listing; skip those.
      $or: [
        { purpose: { $ne: null } },
        { 'areas.0': { $exists: true } },
        { 'types.0': { $exists: true } },
        { budgetMax: { $ne: null } },
      ],
    }).select('user emailAlerts').limit(maxRecipientsPerEvent).lean()

    return deliver(
      preferences.map(({ user }) => user),
      {
        type: 'new_match',
        title: 'New property matches your preferences',
        message: `${listingName(property)} in ${property.location?.area} for ${formatPrice(price)} was just listed.`,
        link: `/properties/${property._id}`,
      },
      { emailUserIds: preferences.filter(({ emailAlerts }) => emailAlerts).map(({ user }) => user) },
    )
  })
}

async function favoritedBy(propertyId, excludeUserId) {
  const favorites = await Favorite.find({ property: propertyId }).select('user').limit(maxRecipientsPerEvent).lean()
  return favorites.map(({ user }) => user).filter((user) => String(user) !== String(excludeUserId))
}

async function emailOptIns(userIds) {
  const preferences = await PropertyPreference.find({ user: { $in: userIds }, emailAlerts: true }).select('user').lean()
  return preferences.map(({ user }) => user)
}

// Price lowered on a listing people saved.
export function notifyPriceDrop(property, previousPrice) {
  return safely('price_drop', async () => {
    const userIds = await favoritedBy(property._id, property.owner?._id ?? property.owner)
    if (!userIds.length) return 0
    return deliver(
      userIds,
      {
        type: 'price_drop',
        title: 'Price drop on a saved property',
        message: `${listingName(property)} dropped from ${formatPrice(previousPrice)} to ${formatPrice(property.price)}.`,
        link: `/properties/${property._id}`,
      },
      { emailUserIds: await emailOptIns(userIds) },
    )
  })
}

const availabilityMessages = {
  available: 'is available again',
  sold: 'has been sold',
  rented: 'has been rented out',
  inactive: 'is no longer listed',
}

// Availability changed on a listing people saved.
export function notifySavedListingStatus(property) {
  return safely('saved_listing', async () => {
    const userIds = await favoritedBy(property._id, property.owner?._id ?? property.owner)
    return deliver(userIds, {
      type: 'saved_listing',
      title: 'Update on a saved property',
      message: `${listingName(property)} ${availabilityMessages[property.availabilityStatus] ?? 'was updated'}.`,
      link: property.availabilityStatus === 'available' ? `/properties/${property._id}` : '/favorites',
    })
  })
}

const followUpMessages = {
  contacted: 'The seller has marked your inquiry as contacted. Expect to hear from them soon.',
  closed: 'The seller has closed your inquiry.',
  new: 'Your inquiry was reopened by the seller.',
}

// Seller changed the follow-up status of an inquiry from a signed-in user.
export function notifyInquiryUpdate(inquiry) {
  return safely('inquiry_update', async () => {
    if (!inquiry.seeker) return 0
    const property = await Property.findById(inquiry.property).select('title type location').lean()
    return deliver([inquiry.seeker], {
      type: 'inquiry_update',
      title: `Inquiry update${property ? `: ${listingName(property)}` : ''}`,
      message: followUpMessages[inquiry.followUpStatus] ?? 'Your inquiry was updated.',
      link: '/inquiries',
    })
  })
}

// A verified inquiry arrived on one of the seller's listings.
export function notifyNewInquiry(inquiry) {
  return safely('new_inquiry', async () => {
    const property = await Property.findById(inquiry.property).select('owner title type location').lean()
    if (!property) return 0
    return deliver([property.owner], {
      type: 'new_inquiry',
      title: 'New inquiry on your listing',
      message: `${inquiry.name} asked about ${listingName(property)}.`,
      link: '/seller/inquiries',
    })
  })
}
