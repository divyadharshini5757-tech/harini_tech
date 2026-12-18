import { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import { ClockIcon, HeartIcon, SearchIcon, SparkleIcon, StarIcon } from '../components/Icons';

const MOOD_OPTIONS = [
  { id: 'happy', emoji: '😊', label: 'Happy', note: 'Joyful & vibrant' },
  { id: 'sad', emoji: '🫂', label: 'Sad', note: 'Warm & soothing' },
  { id: 'stressed', emoji: '🌿', label: 'Stressed', note: 'Calming & light' },
  { id: 'excited', emoji: '🔥', label: 'Excited', note: 'Bold & festive' },
];

const CRAVING_OPTIONS = [
  { id: 'periods', label: 'Periods Care', style: 'chip-plum' },
  { id: 'wellness', label: 'Wellness', style: 'chip-green' },
  { id: 'comfort', label: 'Comfort', style: '' },
  { id: 'home_food', label: 'Home Food', style: 'chip-green' },
  { id: 'spicy', label: 'Spicy', style: '' },
  { id: 'sweet', label: 'Sweet', style: '' },
  { id: 'salty', label: 'Salty', style: '' },
  { id: 'healthy', label: 'Healthy', style: 'chip-green' },
];

export default function DiscoverPage({
  homeFoodOnly = false,
  initialMood = '',
  initialCraving = '',
  onSelectDish,
  onOpenRestaurant,
  isDishFav,
  onToggleFavorite,
}) {
  const [mood, setMood] = useState(initialMood);
  const [craving, setCraving] = useState(homeFoodOnly ? 'home_food' : initialCraving);
  const [q, setQ] = useState('');
  const [veg, setVeg] = useState(false);
  const [maxPrice, setMaxPrice] = useState('');
  const [dishes, setDishes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setMood(initialMood);
    setCraving(homeFoodOnly ? 'home_food' : initialCraving);
  }, [initialMood, initialCraving, homeFoodOnly]);

  async function fetchDishes(overrides = {}) {
    setLoading(true);
    setError('');
    const m = overrides.mood !== undefined ? overrides.mood : mood;
    const c = overrides.craving !== undefined ? overrides.craving : craving;
    const qv = overrides.q !== undefined ? overrides.q : q;
    const vv = overrides.veg !== undefined ? overrides.veg : veg;
    const mp = overrides.maxPrice !== undefined ? overrides.maxPrice : maxPrice;

    const params = new URLSearchParams();
    if (m) params.set('mood', m);
    if (c && !homeFoodOnly) params.set('craving', c);
    if (homeFoodOnly || c === 'home_food') params.set('homeFood', 'true');
    if (qv.trim()) params.set('q', qv.trim());
    if (vv) params.set('veg', 'true');
    if (mp) params.set('maxPrice', mp);

    try {
      const data = await apiFetch(`/api/discovery/search?${params.toString()}`);
      setDishes(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchDishes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mood, craving, veg, homeFoodOnly]);

  function clearFilters() {
    setMood('');
    setCraving(homeFoodOnly ? 'home_food' : '');
    setQ('');
    setVeg(false);
    setMaxPrice('');
    fetchDishes({ mood: '', craving: homeFoodOnly ? 'home_food' : '', q: '', veg: false, maxPrice: '' });
  }

  return (
    <div className="container page">
      <div className="section-head mb-6">
        <div>
          <span className={`badge ${homeFoodOnly ? 'badge-green' : 'badge-primary'} mb-2`}>
            <SparkleIcon size={13} />
            {homeFoodOnly ? 'Wholesome Home Kitchens' : 'Smart Mood & Craving Engine'}
          </span>
          <h1 className="section-title" style={{ fontSize: 34 }}>
            {homeFoodOnly ? 'Home Food — Fresh Tiffins & Comforting Meals' : 'Discover Food by Mood & Craving'}
          </h1>
          <p className="section-sub">
            {homeFoodOnly
              ? 'Low-oil, freshly cooked traditional home meals, khichdi, rasam rice, and wholesome tiffins.'
              : 'Select how you feel and what you crave — Periods Care, Wellness, Comfort, Spicy, Sweet, Salty, Healthy, or Home Food.'}
          </p>
        </div>
        {(mood || craving || q || veg || maxPrice) && (
          <button className="btn btn-outline btn-sm" onClick={clearFilters}>
            Reset filters
          </button>
        )}
      </div>

      {/* Step 1: Mood Selection */}
      <div className="card mb-4" style={{ padding: 20 }}>
        <div className="text-xs font-bold text-muted mb-3" style={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          1. Select Your Mood
        </div>
        <div className="grid grid-4" style={{ gap: 12 }}>
          {MOOD_OPTIONS.map((m) => {
            const active = mood === m.id;
            return (
              <button
                key={m.id}
                type="button"
                className={`mood-tile ${active ? 'active' : ''}`}
                style={{ padding: 13 }}
                onClick={() => setMood(active ? '' : m.id)}
              >
                <div className="flex items-center gap-2">
                  <span style={{ fontSize: 22 }}>{m.emoji}</span>
                  <div>
                    <strong style={{ fontSize: 15, display: 'block' }}>{m.label}</strong>
                    <span className="text-xs text-muted">{m.note}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Step 2: Craving Selection */}
        {!homeFoodOnly && (
          <div className="mt-4">
            <div className="text-xs font-bold text-muted mb-3" style={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              2. Select Your Craving / Wellness Need
            </div>
            <div className="flex flex-wrap gap-2">
              {CRAVING_OPTIONS.map((c) => {
                const active = craving === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`chip ${c.style} ${active ? 'active' : ''}`}
                    onClick={() => setCraving(active ? '' : c.id)}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Search & dietary bar */}
        <form
          className="flex flex-wrap items-center gap-3 mt-4"
          style={{ paddingTop: 14, borderTop: '1px solid var(--border)' }}
          onSubmit={(e) => {
            e.preventDefault();
            fetchDishes();
          }}
        >
          <div style={{ flex: '1 1 240px', position: 'relative' }}>
            <input
              className="input"
              placeholder="Search dish, ingredient (e.g. dark chocolate, ginger, khichdi), or cuisine..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <input
            className="input"
            type="number"
            placeholder="Max price (₹)"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            style={{ width: 145 }}
          />
          <label className="flex items-center gap-2 text-sm font-bold" style={{ cursor: 'pointer' }}>
            <input type="checkbox" checked={veg} onChange={(e) => setVeg(e.target.checked)} />
            Veg Only
          </label>
          <button className="btn btn-primary" type="submit">
            <SearchIcon size={15} /> Find Food
          </button>
        </form>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="flex items-center justify-between mb-4">
        <p className="text-muted text-sm">
          {loading ? 'Finding best matches...' : `Showing ${dishes.length} recommended ${dishes.length === 1 ? 'dish' : 'dishes'}`}
        </p>
      </div>

      {!loading && dishes.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 48 }}>
          <h3 style={{ marginBottom: 8 }}>No exact match for this filter combination</h3>
          <p className="text-muted text-sm mb-4">Try clearing one filter or switching moods to see more delicious options.</p>
          <button className="btn btn-primary" onClick={clearFilters}>Show All Recommended Dishes</button>
        </div>
      ) : (
        <div className="grid grid-auto">
          {dishes.map((d) => {
            const fav = isDishFav(d.dish_id);
            return (
              <div key={d.dish_id} className="card card-hover" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`veg-indicator ${d.is_veg ? '' : 'non-veg'}`} />
                      {d.is_home_food && <span className="badge badge-green">Home Food</span>}
                      {Array.isArray(d.craving_tags) && d.craving_tags.includes('periods') && (
                        <span className="badge badge-plum">Periods Care</span>
                      )}
                      {Array.isArray(d.craving_tags) && d.craving_tags.includes('wellness') && !d.craving_tags.includes('periods') && (
                        <span className="badge badge-green">Wellness</span>
                      )}
                    </div>
                    <button
                      className="btn-icon"
                      style={{ width: 32, height: 32, color: fav ? 'var(--primary)' : 'var(--text-subtle)' }}
                      onClick={() => onToggleFavorite('dish', d.dish_id)}
                      aria-label="Toggle favorite"
                    >
                      <HeartIcon filled={fav} size={15} />
                    </button>
                  </div>

                  <h3 style={{ fontSize: 18, marginBottom: 4, cursor: 'pointer' }} onClick={() => onSelectDish(d)}>
                    {d.dish}
                  </h3>

                  <div className="flex items-center gap-2 text-xs text-muted mb-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => onOpenRestaurant(d.restaurant_id)}
                      style={{ background: 'none', border: 'none', padding: 0, color: 'var(--text)', fontWeight: 600 }}
                    >
                      {d.restaurant}
                    </button>
                    <span>•</span>
                    <span className="flex items-center gap-1" style={{ color: '#c7781a', fontWeight: 700 }}>
                      <StarIcon size={12} /> {d.rating || d.restaurant_rating}
                    </span>
                    {d.prep_time_min && (
                      <>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <ClockIcon size={12} /> {d.prep_time_min}m
                        </span>
                      </>
                    )}
                  </div>

                  <p className="text-muted text-sm mb-3">{d.description}</p>

                  {d.wellness_note && (
                    <div
                      className="text-xs"
                      style={{
                        background: 'var(--surface-tint)',
                        border: '1px solid var(--border)',
                        borderRadius: 10,
                        padding: '8px 10px',
                        color: 'var(--green)',
                        marginBottom: 10,
                      }}
                    >
                      ✦ {d.wellness_note}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {(d.mood_tags || []).slice(0, 3).map((tag) => (
                      <span key={tag} className="badge badge-neutral" style={{ fontSize: 11 }}>
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between" style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                  <div>
                    <strong style={{ fontSize: 18 }}>₹{d.price}</strong>
                    {d.calories && <span className="text-xs text-muted"> · {d.calories} kcal</span>}
                  </div>
                  <button className="btn btn-soft btn-sm" onClick={() => onSelectDish(d)}>
                    Ingredients & Details
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
