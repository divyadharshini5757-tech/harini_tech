import { ClockIcon, CloseIcon, HeartIcon, MapPinIcon, SparkleIcon, StarIcon } from './Icons';

export default function DishDetailModal({ dish, isFavorite, onToggleFavorite, onOpenRestaurant, onClose }) {
  if (!dish) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`veg-indicator ${dish.is_veg ? '' : 'non-veg'}`} />
            <span className="badge badge-neutral">{dish.is_veg ? 'Vegetarian' : 'Non-Veg'}</span>
            {dish.is_home_food && <span className="badge badge-green">Home Food</span>}
            {Array.isArray(dish.craving_tags) && dish.craving_tags.includes('periods') && (
              <span className="badge badge-plum">Periods Care</span>
            )}
          </div>
          <button className="btn-icon" onClick={onClose} aria-label="Close details">
            <CloseIcon />
          </button>
        </div>

        <h2 className="display-font" style={{ fontSize: 28, marginBottom: 6 }}>
          {dish.dish || dish.name}
        </h2>

        <div className="flex items-center gap-3 flex-wrap text-sm text-muted mb-4">
          <span className="flex items-center gap-2" style={{ color: '#c7781a', fontWeight: 700 }}>
            <StarIcon /> {dish.rating || '4.5'}
          </span>
          <span>•</span>
          <strong style={{ color: 'var(--text)', fontSize: 18 }}>₹{dish.price}</strong>
          {dish.calories && (
            <>
              <span>•</span>
              <span>{dish.calories} kcal</span>
            </>
          )}
          {dish.prep_time_min && (
            <>
              <span>•</span>
              <span className="flex items-center gap-2">
                <ClockIcon /> {dish.prep_time_min} min prep
              </span>
            </>
          )}
        </div>

        {dish.description && (
          <p style={{ marginBottom: 18, color: 'var(--text)' }}>{dish.description}</p>
        )}

        {dish.wellness_note && (
          <div className="alert alert-success" style={{ marginBottom: 18 }}>
            <div className="flex items-center gap-2">
              <SparkleIcon />
              <span>
                <strong>Wellness & Mood Note:</strong> {dish.wellness_note}
              </span>
            </div>
          </div>
        )}

        {Array.isArray(dish.ingredients) && dish.ingredients.length > 0 && (
          <div className="mb-4">
            <h4 style={{ fontSize: 13, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', marginBottom: 10 }}>
              Key Ingredients
            </h4>
            <div className="flex flex-wrap gap-2">
              {dish.ingredients.map((ing) => (
                <span key={ing} className="badge badge-neutral" style={{ padding: '6px 12px' }}>
                  {ing}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-2 mb-4" style={{ gap: 12 }}>
          {Array.isArray(dish.mood_tags) && dish.mood_tags.length > 0 && (
            <div>
              <div className="text-xs text-muted font-bold mb-2" style={{ textTransform: 'uppercase' }}>Best For Moods</div>
              <div className="flex flex-wrap gap-2">
                {dish.mood_tags.map((m) => (
                  <span key={m} className="badge badge-primary">{m}</span>
                ))}
              </div>
            </div>
          )}
          {Array.isArray(dish.craving_tags) && dish.craving_tags.length > 0 && (
            <div>
              <div className="text-xs text-muted font-bold mb-2" style={{ textTransform: 'uppercase' }}>Craving Match</div>
              <div className="flex flex-wrap gap-2">
                {dish.craving_tags.map((c) => (
                  <span key={c} className={`badge ${c === 'periods' ? 'badge-plum' : c === 'wellness' || c === 'healthy' ? 'badge-green' : 'badge-amber'}`}>
                    {c.replace('_', ' ')}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div
          className="card"
          style={{ background: 'var(--surface-tint)', padding: 16, marginBottom: 20 }}
        >
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <div className="text-xs text-muted">Prepared by</div>
              <strong style={{ fontSize: 16 }}>{dish.restaurant}</strong>
              <div className="flex items-center gap-2 text-xs text-muted mt-2">
                <MapPinIcon /> {dish.address} • {dish.cuisine}
              </div>
            </div>
            {onOpenRestaurant && dish.restaurant_id && (
              <button
                className="btn btn-outline btn-sm"
                onClick={() => {
                  onClose();
                  onOpenRestaurant(dish.restaurant_id);
                }}
              >
                View Restaurant
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <button
            className={`btn ${isFavorite ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => onToggleFavorite('dish', dish.dish_id)}
          >
            <HeartIcon filled={isFavorite} size={16} />
            {isFavorite ? 'Saved in Favorites' : 'Save to Favorites'}
          </button>
          <button className="btn btn-dark" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
