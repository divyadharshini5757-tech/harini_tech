import { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import { ClockIcon, HeartIcon, MapPinIcon, SearchIcon, StarIcon } from '../components/Icons';

export default function RestaurantsPage({ onOpenRestaurant, isRestaurantFav, onToggleFavorite }) {
  const [restaurants, setRestaurants] = useState([]);
  const [q, setQ] = useState('');
  const [food, setFood] = useState('');
  const [homeOnly, setHomeOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadRestaurants(overrides = {}) {
    setLoading(true);
    setError('');
    const qv = overrides.q !== undefined ? overrides.q : q;
    const fv = overrides.food !== undefined ? overrides.food : food;
    const hv = overrides.homeOnly !== undefined ? overrides.homeOnly : homeOnly;

    const params = new URLSearchParams();
    if (qv.trim()) params.set('q', qv.trim());
    if (fv.trim()) params.set('food', fv.trim());
    if (hv) params.set('homeOnly', 'true');

    try {
      const data = await apiFetch(`/api/discovery/restaurants?${params.toString()}`);
      setRestaurants(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRestaurants();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [homeOnly]);

  return (
    <div className="container page">
      <div className="section-head mb-6">
        <div>
          <span className="badge badge-primary mb-2">Restaurant Finder</span>
          <h1 className="section-title" style={{ fontSize: 34 }}>Find Restaurants & Home Kitchens by Food</h1>
          <p className="section-sub">
            Search by dish name, cuisine, neighborhood, or filter verified Home Food kitchens.
          </p>
        </div>
      </div>

      <form
        className="card mb-6 flex flex-wrap items-center gap-3"
        style={{ padding: 18 }}
        onSubmit={(e) => {
          e.preventDefault();
          loadRestaurants();
        }}
      >
        <input
          className="input"
          style={{ flex: '1 1 220px' }}
          placeholder="Search restaurant, cuisine, or area..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <input
          className="input"
          style={{ flex: '1 1 200px' }}
          placeholder="Filter by dish or craving (e.g. Dosa, Khichdi, Brownie)..."
          value={food}
          onChange={(e) => setFood(e.target.value)}
        />
        <label className="flex items-center gap-2 text-sm font-bold" style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={homeOnly} onChange={(e) => setHomeOnly(e.target.checked)} />
          Home Kitchens Only
        </label>
        <button className="btn btn-primary" type="submit">
          <SearchIcon size={15} /> Search
        </button>
      </form>

      {error && <div className="alert alert-error">{error}</div>}
      {loading && <p className="text-muted">Loading restaurants...</p>}

      {!loading && restaurants.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 40 }}>
          <h3>No matching restaurants found</h3>
          <p className="text-muted text-sm mt-2">Try broadening your search terms.</p>
        </div>
      ) : (
        <div className="grid grid-2">
          {restaurants.map((r) => {
            const fav = isRestaurantFav(r.id);
            return (
              <div key={r.id} className="card card-hover" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="badge badge-primary">{r.cuisine}</span>
                      {r.is_home_kitchen && <span className="badge badge-green">Home Food Kitchen</span>}
                      <span className="badge badge-neutral">{r.price_range || '₹₹'}</span>
                    </div>
                    <button
                      className="btn-icon"
                      style={{ width: 32, height: 32, color: fav ? 'var(--primary)' : 'var(--text-subtle)' }}
                      onClick={() => onToggleFavorite('restaurant', r.id)}
                      title="Save restaurant"
                    >
                      <HeartIcon filled={fav} size={15} />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <h3 style={{ fontSize: 20, cursor: 'pointer' }} onClick={() => onOpenRestaurant(r.id)}>
                      {r.name}
                    </h3>
                    <span className="badge badge-amber">
                      <StarIcon size={12} /> {r.rating}
                    </span>
                  </div>

                  <p className="text-muted text-sm mt-2 mb-3">{r.description}</p>

                  <div className="flex flex-wrap gap-3 text-xs text-muted mb-3">
                    <span className="flex items-center gap-1"><MapPinIcon size={12} /> {r.address}</span>
                    <span className="flex items-center gap-1"><ClockIcon size={12} /> {r.opening_hours || '09:00 AM - 10:30 PM'}</span>
                  </div>

                  {Array.isArray(r.signature_dishes) && r.signature_dishes.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {r.signature_dishes.slice(0, 3).map((d) => (
                        <span key={d} className="badge badge-neutral" style={{ fontSize: 11.5 }}>{d}</span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between" style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                  <span className="text-xs text-muted">
                    {r.dish_count} menu items · Avg ₹{r.avg_price}
                  </span>
                  <button className="btn btn-dark btn-sm" onClick={() => onOpenRestaurant(r.id)}>
                    View Menu & Details →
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
