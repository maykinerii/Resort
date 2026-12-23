import React, { useCallback, useEffect, useId, useState } from 'react';
import { apiRequest } from '../api.js';
import Icon from './Icon.jsx';

export default function NotificationCenter({ endpoint, className = '' }) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const panelId = useId();

  const refresh = useCallback(async () => {
    try {
      const result = await apiRequest(endpoint);
      if (!Array.isArray(result.notifications) || !Number.isInteger(result.unreadCount)) {
        throw new Error('The notification response was invalid. Please reload the page.');
      }
      setNotifications([...result.notifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      setUnreadCount(result.unreadCount);
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    refresh();
    const interval = window.setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh]);

  async function markAsRead(notificationId) {
    try {
      await apiRequest(`${endpoint}/${encodeURIComponent(notificationId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ read: true }),
      });
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function markAllAsRead() {
    try {
      await apiRequest(`${endpoint}/read-all`, { method: 'PATCH', body: JSON.stringify({ read: true }) });
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return <div className={`notification-center ${className}`.trim()}>
    <button
      className="notification-trigger"
      type="button"
      aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
      aria-expanded={open}
      aria-controls={panelId}
      onClick={() => setOpen((current) => !current)}
    >
      <Icon name="bell" size={19} />
      {unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? '99+' : unreadCount}</span>}
    </button>
    {open && <section className="notification-panel" id={panelId} aria-label="Notifications">
      <div className="notification-panel-heading">
        <strong>Notifications</strong>
        <button type="button" className="text-button" disabled={!unreadCount} onClick={markAllAsRead}>Mark all read</button>
      </div>
      {error && <p className="notification-error" role="alert">{error}</p>}
      {loading
        ? <p className="notification-empty">Loading notifications…</p>
        : notifications.length
          ? <div className="notification-list">{notifications.map((notification) => <button
            type="button"
            className={`notification-item${notification.readAt ? '' : ' unread'}`}
            key={notification.id}
            onClick={() => !notification.readAt && markAsRead(notification.id)}
          >
            <strong>{notification.title}</strong>
            <span>{notification.message}</span>
            {notification.note && <small>Note: {notification.note}</small>}
            <time dateTime={notification.createdAt}>{new Intl.DateTimeFormat('en', {
              dateStyle: 'medium',
              timeStyle: 'short',
            }).format(new Date(notification.createdAt))}</time>
          </button>)}</div>
          : <p className="notification-empty">You’re all caught up.</p>}
    </section>}
  </div>;
}
