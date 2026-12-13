import { useEffect, useRef, useState } from 'react'
import { Bell, BellRing, CheckCheck, Heart, Home, MessageSquare, TrendingDown } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import {
  useGetNotificationsQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
} from '../../services/api/notificationsApi.js'

const icons = {
  new_match: Home,
  price_drop: TrendingDown,
  saved_listing: Heart,
  inquiry_update: MessageSquare,
  new_inquiry: BellRing,
}

function timeAgo(date) {
  const seconds = Math.round((Date.now() - new Date(date).getTime()) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.round(hours / 24)}d ago`
}

export default function NotificationBell({ onNavigate }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)
  const navigate = useNavigate()
  // Poll every minute while the tab is open; RTK Query pauses when unfocused.
  const { data } = useGetNotificationsQuery(undefined, {
    pollingInterval: 60_000,
    skipPollingIfUnfocused: true,
    refetchOnFocus: true,
  })
  const [markRead] = useMarkNotificationReadMutation()
  const [markAllRead, { isLoading: markingAll }] = useMarkAllNotificationsReadMutation()
  const notifications = data?.notifications ?? []
  const unreadCount = data?.unreadCount ?? 0

  useEffect(() => {
    if (!open) return undefined
    function handleOutside(event) {
      if (!containerRef.current?.contains(event.target)) setOpen(false)
    }
    function handleEscape(event) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [open])

  function openNotification(notification) {
    if (!notification.readAt) void markRead(notification.id)
    setOpen(false)
    onNavigate?.()
    if (notification.link) navigate(notification.link)
  }

  return (
    <div className="notifications" ref={containerRef}>
      <button
        type="button"
        className="notifications__trigger"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
      >
        <Bell size={19} />
        {unreadCount > 0 && <span className="notifications__count">{unreadCount > 9 ? '9+' : unreadCount}</span>}
      </button>
      {open && (
        <div className="notifications__panel">
          <div className="notifications__header">
            <strong>Notifications</strong>
            {unreadCount > 0 && (
              <button type="button" onClick={() => void markAllRead()} disabled={markingAll}>
                <CheckCheck size={15} /> Mark all read
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="notifications__empty">
              No notifications yet. Set your preferences under <strong>For you</strong> to get alerts for new matches and price drops.
            </p>
          ) : (
            <ul className="notifications__list">
              {notifications.map((notification) => {
                const Icon = icons[notification.type] ?? Bell
                return (
                  <li key={notification.id}>
                    <button
                      type="button"
                      className={`notifications__item${notification.readAt ? '' : ' notifications__item--unread'}`}
                      onClick={() => openNotification(notification)}
                    >
                      <span className={`notifications__icon notifications__icon--${notification.type}`}><Icon size={16} /></span>
                      <span className="notifications__text">
                        <strong>{notification.title}</strong>
                        <span>{notification.message}</span>
                        <small>{timeAgo(notification.createdAt)}</small>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
