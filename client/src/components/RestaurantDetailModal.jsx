import { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import { ClockIcon, CloseIcon, HeartIcon, MapPinIcon, StarIcon } from './Icons';

export default function RestaurantDetailModal({
  restaurantId,
  isRestaurantFavorite,
  onToggleFavorite,
  onSelectDish,
  onClose,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!restaurantId) return;
    setLoading(true);
    apiFetch(`/api/discovery/restaurants/${restaurantId}`)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [restaurantId]);

  if (!restaurantId) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 720 }} onClick={(e) => e.stopPropagation()}>
        {loading ? (
          <p className="text-muted">Loading restaurant details...</p>
        ) : !data ? (
          <p className="text-muted">Could not load restaurant details.</p>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="badge badge-primary">{data.cuisine}</span>
                {data.is_home_kitchen && <span className="badge badge-green">Home Food Kitchen</span>}
                {data.verified && <span className="badge badge-neutral">Verified Partner</span>}
              </div>
              <button className="btn-icon" onClick={onClose} aria-label="Close">
                <CloseIcon />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
              <h2 className="display-font" style={{ fontSize: 28 }}>{data.name}</h2>
              <button
                className={`btn btn-sm ${isRestaurantFavorite ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => onToggleFavorite('restaurant', data.id)}
              >
                <HeartIcon filled={isRestaurantFavorite} size={15} />
                {isRestaurantFavorite ? 'Saved' : 'Save Restaurant'}
              </button>
            </div>

            <p className="text-muted mb-4">{data.description}</p>

            <div className="flex flex-wrap gap-4 text-sm text-muted mb-6" style={{ background: 'var(--surface-tint)', padding: 14, borderRadius: 12 }}>
              <span className="flex items-center gap-2" style={{ color: '#c7781a', fontWeight: 700 }}>
                <StarIcon /> {data.rating} Rating
              </span>
              <span className="flex items-center gap-2">
                <MapPinIcon /> {data.address}
              </span>
              <span className="flex items-center gap-2">
                <ClockIcon /> {data.opening_hours || '09:00 AM - 10:30 PM'}
              </span>
              {data.phone && <span>📞 {data.phone}</span>}
            </div>

            <h3 style={{ fontSize: 17, marginBottom: 12 }}>Menu & Recommended Dishes ({data.dishes?.length || 0})</h3>
            <div className="form-grid" style={{ gap: 10 }}>
              {(data.dishes || []).map((d) => (
                <div
                  key={d.dish_id}
                  className="card"
                  style={{ padding: 14, cursor: 'pointer' }}
                  onClick={() => {
                    onClose();
                    onSelectDish({ ...d, restaurant_id: data.id, restaurant: data.name, address: data.address, cuisine: data.cuisine });
                  }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`veg-indicator ${d.is_veg ? '' : 'non-veg'}`} />
                        <strong>{d.dish}</strong>
                        <span className="text-xs" style={{ color: '#c7781a', fontWeight: 700 }}>★ {d.rating}</span>
                      </div>
                      <p className="text-muted text-xs mt-2">{d.description}</p>
                    </div>
                    <strong style={{ fontSize: 16, whiteSpace: 'nowrap' }}>₹{d.price}</strong>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
