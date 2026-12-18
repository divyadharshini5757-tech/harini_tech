import { HeartIcon, MapPinIcon, StarIcon } from '../components/Icons';

export default function FavoritesPage({
  user,
  favDishes,
  favRestaurants,
  onSelectDish,
  onOpenRestaurant,
  onToggleFavorite,
  onNavigate,
}) {
  return (
    <div className="container page">
      <div className="section-head mb-6">
        <div>
          <span className="badge badge-primary mb-2">Saved Collection</span>
          <h1 className="section-title" style={{ fontSize: 34 }}>Your Favourite Foods & Restaurants</h1>
          <p className="section-sub">
            {user
              ? 'Synced to your TECHFOOD profile so your comfort foods and favorite kitchens are always one tap away.'
              : 'Saved locally in your browser. Sign in to sync favorites across devices.'}
          </p>
        </div>
        {!user && (
          <button className="btn btn-primary btn-sm" onClick={() => onNavigate('auth-login')}>
            Sign in to Sync
          </button>
        )}
      </div>

      {/* Favorite Dishes */}
      <section className="mb-6">
        <h2 style={{ fontSize: 20, marginBottom: 14 }}>Favourite Dishes ({favDishes.length})</h2>
        {favDishes.length === 0 ? (
          <div className="card" style={{ padding: 28, textAlign: 'center' }}>
            <p className="text-muted mb-3">You haven&apos;t saved any dishes yet.</p>
            <button className="btn btn-primary btn-sm" onClick={() => onNavigate('discover')}>
              Explore Mood & Craving Dishes
            </button>
          </div>
        ) : (
          <div className="grid grid-3">
            {favDishes.map((d) => (
              <div key={d.dish_id} className="card card-hover" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className={`veg-indicator ${d.is_veg ? '' : 'non-veg'}`} />
                    <button
                      className="btn-icon"
                      style={{ width: 32, height: 32, color: 'var(--primary)' }}
                      onClick={() => onToggleFavorite('dish', d.dish_id)}
                      title="Remove from favorites"
                    >
                      <HeartIcon filled size={15} />
                    </button>
                  </div>
                  <h3 style={{ fontSize: 17, cursor: 'pointer' }} onClick={() => onSelectDish(d)}>
                    {d.dish}
                  </h3>
                  <div className="text-xs text-muted mt-2 flex items-center gap-2">
                    <span>{d.restaurant}</span>
                    <span>•</span>
                    <span className="flex items-center gap-1" style={{ color: '#c7781a', fontWeight: 700 }}>
                      <StarIcon size={12} /> {d.rating}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between" style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
                  <strong>₹{d.price}</strong>
                  <button className="btn btn-soft btn-sm" onClick={() => onSelectDish(d)}>View Details</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Favorite Restaurants */}
      <section>
        <h2 style={{ fontSize: 20, marginBottom: 14 }}>Favourite Restaurants ({favRestaurants.length})</h2>
        {favRestaurants.length === 0 ? (
          <div className="card" style={{ padding: 28, textAlign: 'center' }}>
            <p className="text-muted mb-3">No saved restaurants yet.</p>
            <button className="btn btn-outline btn-sm" onClick={() => onNavigate('restaurants')}>
              Browse Restaurants
            </button>
          </div>
        ) : (
          <div className="grid grid-2">
            {favRestaurants.map((r) => (
              <div key={r.id} className="card card-hover flex items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="badge badge-primary">{r.cuisine}</span>
                    <span className="badge badge-amber"><StarIcon size={11} /> {r.rating}</span>
                  </div>
                  <h3 style={{ fontSize: 18, cursor: 'pointer' }} onClick={() => onOpenRestaurant(r.id)}>
                    {r.name}
                  </h3>
                  <div className="text-xs text-muted flex items-center gap-1 mt-2">
                    <MapPinIcon size={12} /> {r.address}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button className="btn btn-dark btn-sm" onClick={() => onOpenRestaurant(r.id)}>Menu</button>
                  <button
                    className="btn-icon"
                    style={{ color: 'var(--primary)' }}
                    onClick={() => onToggleFavorite('restaurant', r.id)}
                  >
                    <HeartIcon filled size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
