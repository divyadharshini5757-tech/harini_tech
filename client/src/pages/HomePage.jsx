import { useEffect, useState } from 'react';
import { apiFetch, formatTimeLeft } from '../api';
import { ClockIcon, HeartIcon, MapPinIcon, SparkleIcon, StarIcon } from '../components/Icons';

const MOODS = [
  { id: 'happy', emoji: '😊', label: 'Happy', desc: 'Vibrant & joyful dishes', bg: '#fff5e6' },
  { id: 'sad', emoji: '🫂', label: 'Feeling Low', desc: 'Warm comfort & serotonin boosters', bg: '#f5effa' },
  { id: 'stressed', emoji: '🌿', label: 'Stressed', desc: 'Calming, gut-friendly & light', bg: '#e8f5ee' },
  { id: 'excited', emoji: '🔥', label: 'Excited', desc: 'Bold spices & celebration bites', bg: '#fdeee8' },
];

const CRAVING_PILLARS = [
  { id: 'periods', title: 'Periods Care', subtitle: 'Magnesium, iron, warm ginger & 70% dark cacao relief', tag: 'Care & Relief', badge: 'badge-plum' },
  { id: 'wellness', title: 'Wellness Bowls', subtitle: 'Anti-inflammatory broths, millets & clean nutrition', tag: 'Balanced Health', badge: 'badge-green' },
  { id: 'comfort', title: 'Comfort Classics', subtitle: 'Soul-warming khichdi, warm brownies & cozy favorites', tag: 'Warm & Cozy', badge: 'badge-amber' },
  { id: 'home_food', title: 'Home Food Kitchens', subtitle: 'Low-oil homestyle dal, phulkas, rasam & curd rice', tag: 'Just Like Home', badge: 'badge-primary' },
];

export default function HomePage({
  onNavigate,
  onLaunchDiscovery,
  onSelectDish,
  isDishFav,
  onToggleFavorite,
}) {
  const [impact, setImpact] = useState(null);
  const [featuredDishes, setFeaturedDishes] = useState([]);
  const [surplus, setSurplus] = useState([]);

  useEffect(() => {
    apiFetch('/api/analytics/impact').then(setImpact).catch(() => {});
    apiFetch('/api/discovery/search').then((list) => setFeaturedDishes((list || []).slice(0, 6))).catch(() => {});
    apiFetch('/api/listings/public').then((list) => setSurplus((list || []).slice(0, 3))).catch(() => {});
  }, []);

  return (
    <div className="container page">
      {/* Hero */}
      <section className="hero">
        <div>
          <span className="badge badge-green">
            <SparkleIcon size={13} /> FoodBridge + FreshRoute Unified Platform
          </span>
          <h1>
            Discover food for your <span style={{ color: 'var(--primary)' }}>mood</span>. Rescue surplus before it{' '}
            <span style={{ color: 'var(--green)' }}>expires</span>.
          </h1>
          <p className="hero-sub">
            TECHFOOD pairs craving-intelligent food discovery — including Periods Care, Wellness, Comfort, and Home Food —
            with expiry-aware surplus redistribution linking hotels & restaurants to verified NGOs.
          </p>
          <div className="flex flex-wrap gap-3">
            <button className="btn btn-primary" onClick={() => onNavigate('discover')}>
              Explore by Mood & Craving
            </button>
            <button className="btn btn-green" onClick={() => onNavigate('surplus')}>
              Live Surplus Food Bridge
            </button>
            <button className="btn btn-outline" onClick={() => onNavigate('home-food')}>
              Browse Home Food
            </button>
          </div>
        </div>

        {/* Live Impact Card inside Hero */}
        <div className="card" style={{ padding: 24, background: 'rgba(255,255,255,0.92)' }}>
          <div className="flex items-center justify-between mb-4">
            <strong style={{ fontSize: 15 }}>Live Platform Pulse</strong>
            <span className="badge badge-green">● Real-time</span>
          </div>
          <div className="grid grid-2" style={{ gap: 12 }}>
            <div style={{ background: 'var(--green-soft)', borderRadius: 12, padding: 14 }}>
              <div className="kpi-value" style={{ color: 'var(--green)', fontSize: 28 }}>
                {impact ? impact.meals_rescued : '—'}
              </div>
              <div className="kpi-label">Meals Rescued</div>
            </div>
            <div style={{ background: 'var(--primary-soft)', borderRadius: 12, padding: 14 }}>
              <div className="kpi-value" style={{ color: 'var(--primary)', fontSize: 28 }}>
                {impact ? impact.active_meals : '—'}
              </div>
              <div className="kpi-label">Active Surplus Meals</div>
            </div>
            <div style={{ background: 'var(--surface-warm)', borderRadius: 12, padding: 14 }}>
              <div className="kpi-value" style={{ fontSize: 24 }}>
                {impact ? `${impact.estimated_co2_saved_kg} kg` : '—'}
              </div>
              <div className="kpi-label">Est. CO₂ Prevented</div>
            </div>
            <div style={{ background: 'var(--plum-soft)', borderRadius: 12, padding: 14 }}>
              <div className="kpi-value" style={{ color: 'var(--plum)', fontSize: 24 }}>
                {impact?.partners ? `${impact.partners.verified_ngos} NGOs` : '—'}
              </div>
              <div className="kpi-label">Verified Rescue Partners</div>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-muted">
            <span>Expiry-aware automatic priority matching</span>
            <button
              className="btn btn-soft btn-sm"
              onClick={() => onNavigate('impact')}
            >
              Full Report →
            </button>
          </div>
        </div>
      </section>

      {/* Mood Selector Quick Launch */}
      <section className="mb-6">
        <div className="section-head">
          <div>
            <h2 className="section-title">How are you feeling right now?</h2>
            <p className="section-sub">Pick your mood and TECHFOOD recommends dishes crafted for that exact moment.</p>
          </div>
          <button className="btn btn-outline btn-sm" onClick={() => onNavigate('discover')}>
            All Moods & Filters →
          </button>
        </div>

        <div className="grid grid-4">
          {MOODS.map((m) => (
            <button
              key={m.id}
              className="mood-tile"
              style={{ background: m.bg }}
              onClick={() => onLaunchDiscovery({ mood: m.id })}
            >
              <span style={{ fontSize: 28 }}>{m.emoji}</span>
              <strong style={{ fontSize: 17 }}>{m.label}</strong>
              <span className="text-muted text-sm">{m.desc}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Craving & Care Pillars (Periods, Wellness, Comfort, Home Food) */}
      <section className="mb-6">
        <div className="section-head">
          <div>
            <h2 className="section-title">Curated by Craving & Care</h2>
            <p className="section-sub">From Periods Care & Wellness nutrition to comforting Home Food kitchens.</p>
          </div>
        </div>

        <div className="grid grid-4">
          {CRAVING_PILLARS.map((c) => (
            <div
              key={c.id}
              className="card card-hover"
              style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}
              onClick={() => (c.id === 'home_food' ? onNavigate('home-food') : onLaunchDiscovery({ craving: c.id }))}
            >
              <div>
                <span className={`badge ${c.badge} mb-3`}>{c.tag}</span>
                <h3 style={{ fontSize: 18, marginBottom: 6 }}>{c.title}</h3>
                <p className="text-muted text-sm">{c.subtitle}</p>
              </div>
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--primary)' }}>Explore dishes →</span>
            </div>
          ))}
        </div>
      </section>

      {/* Featured Recommendations */}
      <section className="mb-6">
        <div className="section-head">
          <div>
            <h2 className="section-title">Top Recommended Dishes</h2>
            <p className="section-sub">Highly rated dishes across our curated restaurants & home kitchens.</p>
          </div>
          <button className="btn btn-outline btn-sm" onClick={() => onNavigate('restaurants')}>
            Find Restaurants →
          </button>
        </div>

        <div className="grid grid-3">
          {featuredDishes.map((d) => {
            const fav = isDishFav(d.dish_id);
            return (
              <div key={d.dish_id} className="card card-hover" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span className={`veg-indicator ${d.is_veg ? '' : 'non-veg'}`} />
                      {d.is_home_food && <span className="badge badge-green">Home Food</span>}
                      {Array.isArray(d.craving_tags) && d.craving_tags.includes('periods') && (
                        <span className="badge badge-plum">Periods Care</span>
                      )}
                    </div>
                    <button
                      className="btn-icon"
                      style={{ width: 32, height: 32, color: fav ? 'var(--primary)' : 'var(--text-subtle)' }}
                      onClick={() => onToggleFavorite('dish', d.dish_id)}
                      title="Save favorite"
                    >
                      <HeartIcon filled={fav} size={15} />
                    </button>
                  </div>

                  <h3
                    style={{ fontSize: 17, marginBottom: 4, cursor: 'pointer' }}
                    onClick={() => onSelectDish(d)}
                  >
                    {d.dish}
                  </h3>
                  <div className="text-xs text-muted flex items-center gap-2 mb-2">
                    <span>{d.restaurant}</span>
                    <span>•</span>
                    <span className="flex items-center gap-1" style={{ color: '#c7781a', fontWeight: 700 }}>
                      <StarIcon size={12} /> {d.rating}
                    </span>
                  </div>
                  <p className="text-muted text-sm">{d.description}</p>
                </div>

                <div className="flex items-center justify-between pt-2" style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                  <strong style={{ fontSize: 17 }}>₹{d.price}</strong>
                  <button className="btn btn-soft btn-sm" onClick={() => onSelectDish(d)}>
                    View Details
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Live Surplus Bridge Preview */}
      <section>
        <div
          className="card"
          style={{
            background: 'linear-gradient(135deg, #edf7f2 0%, #f8f5ef 100%)',
            borderColor: '#cde4d8',
            padding: 28,
          }}
        >
          <div className="section-head">
            <div>
              <span className="badge badge-green mb-2">Smart Surplus Food Redistribution</span>
              <h2 className="section-title">Available Surplus Food Ready for NGO Pickup</h2>
              <p className="section-sub">
                Hotels, bakeries & restaurants list safe surplus food. Verified NGOs are automatically priority-matched by
                expiry deadline, travel time, and community capacity.
              </p>
            </div>
            <div className="flex gap-2 flex-wrap">
              <button className="btn btn-green btn-sm" onClick={() => onNavigate('auth-register')}>
                Join as Donor or NGO
              </button>
              <button className="btn btn-outline btn-sm" onClick={() => onNavigate('surplus')}>
                View All Live Surplus →
              </button>
            </div>
          </div>

          {surplus.length === 0 ? (
            <p className="text-muted text-sm">All current surplus donations have been rescued! Check back soon or donate surplus food.</p>
          ) : (
            <div className="grid grid-3">
              {surplus.map((item) => (
                <div key={item.id} className="card" style={{ padding: 18 }}>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className={`badge ${item.urgency === 'Critical' ? 'badge-danger' : item.urgency === 'High' ? 'badge-amber' : 'badge-green'}`}>
                      <ClockIcon size={12} /> {formatTimeLeft(item.expiry_time)}
                    </span>
                    <span className="badge badge-neutral">{item.category}</span>
                  </div>
                  <h3 style={{ fontSize: 16, marginBottom: 4 }}>{item.title}</h3>
                  <div className="text-sm font-bold" style={{ color: 'var(--green)', marginBottom: 6 }}>
                    {item.quantity} {item.unit} available
                  </div>
                  <div className="text-xs text-muted flex items-center gap-1">
                    <MapPinIcon size={12} /> {item.donor} · {item.address}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
