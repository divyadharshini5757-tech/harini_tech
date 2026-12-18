import { useEffect, useState } from 'react';
import { apiFetch, formatDateTime } from '../api';
import { BellIcon, BrandLogoIcon, HeartIcon, UserIcon } from './Icons';

export default function Navbar({ user, page, onNavigate, onLogout, favoritesCount }) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState([]);
  const [unread, setUnread] = useState(0);

  async function loadNotifications() {
    if (!user) return;
    try {
      const data = await apiFetch('/api/notifications');
      setNotifs(data.notifications || []);
      setUnread(data.unread || 0);
    } catch {
      // ignore transient errors
    }
  }

  useEffect(() => {
    loadNotifications();
    if (!user) return;
    const id = setInterval(loadNotifications, 25000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function markAllRead() {
    try {
      await apiFetch('/api/notifications/read-all', { method: 'PATCH' });
      setUnread(0);
      setNotifs((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      // ignore
    }
  }

  const navItems = (() => {
    if (!user || user.role === 'diner') {
      return [
        { id: 'home', label: 'Home' },
        { id: 'discover', label: 'Mood & Cravings' },
        { id: 'home-food', label: 'Home Food' },
        { id: 'restaurants', label: 'Restaurants' },
        { id: 'surplus', label: 'Surplus Rescue' },
        { id: 'impact', label: 'Impact Report' },
      ];
    }
    if (user.role === 'donor') {
      return [
        { id: 'donor', label: 'Donor Portal' },
        { id: 'discover', label: 'Food Discovery' },
        { id: 'restaurants', label: 'Restaurants' },
        { id: 'impact', label: 'Impact Report' },
      ];
    }
    if (user.role === 'ngo') {
      return [
        { id: 'ngo', label: 'NGO Portal' },
        { id: 'surplus', label: 'Live Surplus' },
        { id: 'discover', label: 'Food Discovery' },
        { id: 'impact', label: 'Impact Report' },
      ];
    }
    if (user.role === 'admin') {
      return [
        { id: 'admin', label: 'Admin Console' },
        { id: 'discover', label: 'Discovery' },
        { id: 'surplus', label: 'Surplus Board' },
        { id: 'impact', label: 'Public Impact' },
      ];
    }
    return [];
  })();

  const roleBadge = {
    diner: 'Customer',
    donor: 'Food Donor',
    ngo: 'NGO Partner',
    admin: 'Admin',
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <button className="brand" onClick={() => onNavigate(user?.role === 'admin' ? 'admin' : user?.role === 'donor' ? 'donor' : user?.role === 'ngo' ? 'ngo' : 'home')}>
          <span className="brand-mark">
            <BrandLogoIcon size={20} />
          </span>
          <span>
            <span className="brand-name">TECHFOOD</span>
            <span className="brand-tag">FoodBridge · FreshRoute</span>
          </span>
        </button>

        <nav className="nav-links" aria-label="Main navigation">
          {navItems.map((item) => (
            <button
              key={item.id}
              className={`nav-link ${page === item.id ? 'active' : ''}`}
              onClick={() => onNavigate(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="nav-actions">
          {(!user || user.role === 'diner') && (
            <button
              className="btn-icon"
              title="Favorites"
              onClick={() => onNavigate('favorites')}
              style={page === 'favorites' ? { borderColor: 'var(--primary)', color: 'var(--primary)' } : undefined}
            >
              <HeartIcon filled={page === 'favorites'} size={17} />
              {favoritesCount > 0 && <span className="notif-badge" style={{ background: 'var(--primary)' }}>{favoritesCount}</span>}
            </button>
          )}

          {user && (
            <div style={{ position: 'relative' }}>
              <button
                className="btn-icon"
                title="Notifications"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  if (!notifOpen) loadNotifications();
                }}
              >
                <BellIcon size={17} />
                {unread > 0 && <span className="notif-badge">{unread}</span>}
              </button>

              {notifOpen && (
                <div className="notif-popover">
                  <div className="flex items-center justify-between" style={{ padding: '12px 14px', borderBottom: '1px solid var(--border)' }}>
                    <strong style={{ fontSize: 14 }}>Notifications</strong>
                    {unread > 0 && (
                      <button className="btn btn-soft btn-sm" onClick={markAllRead}>
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div style={{ maxHeight: 320, overflowY: 'auto' }}>
                    {notifs.length === 0 ? (
                      <p className="text-muted text-sm" style={{ padding: 18, textAlign: 'center' }}>
                        No notifications yet.
                      </p>
                    ) : (
                      notifs.map((n) => (
                        <div
                          key={n.id}
                          style={{
                            padding: '12px 14px',
                            borderBottom: '1px solid var(--border)',
                            background: n.is_read ? '#fff' : '#fdf7f3',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <strong style={{ fontSize: 13 }}>{n.title}</strong>
                            <span className={`badge ${n.type === 'urgent' ? 'badge-danger' : n.type === 'success' ? 'badge-green' : 'badge-neutral'}`}>
                              {n.type}
                            </span>
                          </div>
                          <p className="text-muted text-xs mt-2">{n.message}</p>
                          <div className="text-xs" style={{ color: 'var(--text-subtle)', marginTop: 4 }}>
                            {formatDateTime(n.created_at)}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {user ? (
            <>
              <button
                className={`btn btn-sm ${page === 'profile' ? 'btn-dark' : 'btn-outline'}`}
                onClick={() => onNavigate('profile')}
              >
                <UserIcon size={14} />
                <span>{user.name?.split(' ')[0] || roleBadge[user.role]}</span>
                <span className="badge badge-green" style={{ padding: '2px 7px', fontSize: 11 }}>
                  {roleBadge[user.role]}
                </span>
              </button>
              <button className="btn btn-soft btn-sm" onClick={onLogout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <button className="btn btn-outline btn-sm" onClick={() => onNavigate('auth-login')}>
                Sign in
              </button>
              <button className="btn btn-primary btn-sm" onClick={() => onNavigate('auth-register')}>
                Join TECHFOOD
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
