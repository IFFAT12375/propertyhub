import * as notificationService from '../services/notification.service.js'

export async function listNotifications(req, res) {
  const result = await notificationService.listNotifications(req.user._id, req.validated.query)
  res.status(200).json({ success: true, data: result })
}

export async function markAsRead(req, res) {
  const notification = await notificationService.markAsRead(req.user._id, req.validated.params.id)
  res.status(200).json({ success: true, data: { notification } })
}

export async function markAllAsRead(req, res) {
  const result = await notificationService.markAllAsRead(req.user._id)
  res.status(200).json({ success: true, data: result })
}
