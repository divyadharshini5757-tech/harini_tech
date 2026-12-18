import { useEffect, useState } from 'react';
import { apiFetch, formatDateTime, formatTimeLeft } from '../api';
import { ClockIcon, MapPinIcon, SparkleIcon } from '../components/Icons';

export default function SurplusPublicPage({ user, onNavigate }) {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('all');

  async function load() {
    setLoading(true);
    try {
      const data = await apiFetch('/api/listings/public');
      setListings(Array.isArray(data) ? data : []);
    } catch {
      setListings([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const filtered = category === 'all' ? listings : listings.filter((l) => l.category === category);

  return (
    <div className="container page">
      <div
        className="card mb-6"
        style={{
          background: 'linear-gradient(135deg, #174031 0%, #1e7f5c 100%)',
          color: '#fff',
          padding: 32,
          border: 'none',
        }}
      >
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div style={{ maxWidth: 660 }}>
            <span className="badge" style={{ background: 'rgba(255,255,255,0.18)', color: '#fff', marginBottom: 10 }}>
              <SparkleIcon size={13} /> FoodBridge · Expiry-Aware Priority Matching
            </span>
            <h1 className="display-font" style={{ color: '#fff', fontSize: 34, marginBottom: 10 }}>
              Live Surplus Food Availability
            </h1>
            <p style={{ color: 'rgba(255,255,255,0.88)' }}>
              Restaurants, hotels, bakeries, and home kitchens post safe surplus meals here. Verified NGOs receive
              automatic priority scores based on expiry countdown, travel distance, and meal demand.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {user?.role === 'ngo' ? (
              <button className="btn btn-primary" onClick={() => onNavigate('ngo')}>
                Open NGO Priority Matching →
              </button>
            ) : user?.role === 'donor' ? (
              <button className="btn btn-primary" onClick={() => onNavigate('donor')}>
                Post Surplus Food →
              </button>
            ) : (
              <>
                <button className="btn btn-primary" onClick={() => onNavigate('auth-register')}>
                  Register as NGO / Donor
                </button>
                <button className="btn btn-outline" onClick={() => onNavigate('auth-login')}>
                  Partner Sign In
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
        <div className="flex flex-wrap gap-2">
          {['all', 'cooked', 'bakery', 'home_food', 'produce', 'packaged'].map((cat) => (
            <button
              key={cat}
              className={`chip chip-green ${category === cat ? 'active' : ''}`}
              onClick={() => setCategory(cat)}
            >
              {cat === 'all' ? 'All Surplus' : cat.replace('_', ' ')}
            </button>
          ))}
        </div>
        <button className="btn btn-outline btn-sm" onClick={load}>
          Refresh Board
        </button>
      </div>

      {loading ? (
        <p className="text-muted">Loading live surplus food listings...</p>
      ) : filtered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 48 }}>
          <h3>No active surplus listings in this category right now</h3>
          <p className="text-muted text-sm mt-2">
            Either everything has already been rescued by our NGO partners, or new batches are being prepared.
          </p>
        </div>
      ) : (
        <div className="grid grid-3">
          {filtered.map((item) => (
            <div key={item.id} className="card card-hover" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className={`badge ${item.urgency === 'Critical' ? 'badge-danger' : item.urgency === 'High' ? 'badge-amber' : 'badge-green'}`}>
                    <ClockIcon size={12} /> {formatTimeLeft(item.expiry_time)}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className={`veg-indicator ${item.is_veg !== false ? '' : 'non-veg'}`} />
                    <span className="badge badge-neutral">{item.category}</span>
                  </div>
                </div>

                <h3 style={{ fontSize: 18, marginBottom: 4 }}>{item.title}</h3>
                <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--green)', marginBottom: 6 }}>
                  {item.quantity} {item.unit}
                </div>
                {item.description && <p className="text-muted text-sm mb-3">{item.description}</p>}

                <div className="text-xs text-muted form-grid" style={{ gap: 5, background: 'var(--surface-tint)', padding: 12, borderRadius: 10 }}>
                  <div className="flex items-center gap-1">
                    <MapPinIcon size={12} /> <strong>{item.donor}</strong> · {item.address}
                  </div>
                  <div>Pickup window: {formatDateTime(item.pickup_start)} → {formatDateTime(item.pickup_end)}</div>
                  <div>Expires at: <strong>{formatDateTime(item.expiry_time)}</strong></div>
                </div>
              </div>

              <button
                className="btn btn-green btn-sm"
                onClick={() => onNavigate(user?.role === 'ngo' ? 'ngo' : 'auth-login')}
              >
                {user?.role === 'ngo' ? 'Claim in NGO Priority Queue →' : 'Sign in as Verified NGO to Claim'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
