import { useEffect, useState } from 'react';
import { apiFetch, decodeToken, getToken } from './api';
import Navbar from './components/Navbar';
import DishDetailModal from './components/DishDetailModal';
import RestaurantDetailModal from './components/RestaurantDetailModal';
import HomePage from './pages/HomePage';
import DiscoverPage from './pages/DiscoverPage';
import RestaurantsPage from './pages/RestaurantsPage';
import SurplusPublicPage from './pages/SurplusPublicPage';
import FavoritesPage from './pages/FavoritesPage';
import ProfilePage from './pages/ProfilePage';
import ImpactPage from './pages/ImpactPage';
import AuthPage from './pages/AuthPage';
import DonorDashboard from './pages/DonorDashboard';
import NgoDashboard from './pages/NgoDashboard';
import AdminDashboard from './pages/AdminDashboard';

const GUEST_FAVS_KEY = 'techfood_guest_favs';

function loadGuestFavs() {
  try {
    return JSON.parse(localStorage.getItem(GUEST_FAVS_KEY)) || { dishIds: [], restaurantIds: [] };
  } catch {
    return { dishIds: [], restaurantIds: [] };
  }
}

export default function App() {
  const [user, setUser] = useState(() => {
    const token = getToken();
    return token ? decodeToken(token) : null;
  });

  const [page, setPage] = useState(() => {
    const token = getToken();
    const u = token ? decodeToken(token) : null;
    if (u?.role === 'admin') return 'admin';
    if (u?.role === 'donor') return 'donor';
    if (u?.role === 'ngo') return 'ngo';
    return 'home';
  });

  const [discoveryPreset, setDiscoveryPreset] = useState({ mood: '', craving: '' });
  const [selectedDish, setSelectedDish] = useState(null);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState(null);

  // Favorites state (DB-synced for logged-in users, localStorage for guests)
  const [favDishes, setFavDishes] = useState([]);
  const [favRestaurants, setFavRestaurants] = useState([]);
  const [guestFavIds, setGuestFavIds] = useState(loadGuestFavs);

  async function refreshUserAndFavs(activeUser = user) {
    if (activeUser) {
      try {
        const [me, favs] = await Promise.all([
          apiFetch('/api/auth/me'),
          apiFetch('/api/users/favorites'),
        ]);
        setUser((prev) => ({ ...prev, ...me }));
        setFavDishes(favs.dishes || []);
        setFavRestaurants(favs.restaurants || []);
      } catch (e) {
        if (e.status === 401) handleLogout();
      }
    } else {
      // hydrate guest favorites from public endpoints
      const ids = loadGuestFavs();
      setGuestFavIds(ids);
      if (ids.dishIds.length || ids.restaurantIds.length) {
        Promise.all([
          apiFetch('/api/discovery/search').catch(() => []),
          apiFetch('/api/discovery/restaurants').catch(() => []),
        ]).then(([allDishes, allRests]) => {
          setFavDishes(allDishes.filter((d) => ids.dishIds.includes(d.dish_id)));
          setFavRestaurants(allRests.filter((r) => ids.restaurantIds.includes(r.id)));
        });
      } else {
        setFavDishes([]);
        setFavRestaurants([]);
      }
    }
  }

  useEffect(() => {
    refreshUserAndFavs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(user)]);

  function handleAuthSuccess(token, loggedInUser) {
    localStorage.setItem('token', token);
    const decoded = { ...decodeToken(token), ...loggedInUser };
    setUser(decoded);
    if (decoded.role === 'admin') setPage('admin');
    else if (decoded.role === 'donor') setPage('donor');
    else if (decoded.role === 'ngo') setPage('ngo');
    else setPage('home');
    refreshUserAndFavs(decoded);
  }

  function handleLogout() {
    localStorage.removeItem('token');
    setUser(null);
    setPage('home');
  }

  function handleNavigate(target) {
    if (target === 'discover') setDiscoveryPreset({ mood: '', craving: '' });
    setPage(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleLaunchDiscovery({ mood = '', craving = '' }) {
    setDiscoveryPreset({ mood, craving });
    setPage('discover');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const isDishFav = (dishId) =>
    user
      ? favDishes.some((d) => d.dish_id === dishId)
      : guestFavIds.dishIds.includes(dishId);

  const isRestaurantFav = (restId) =>
    user
      ? favRestaurants.some((r) => r.id === restId)
      : guestFavIds.restaurantIds.includes(restId);

  async function handleToggleFavorite(itemType, itemId) {
    if (user) {
      try {
        await apiFetch('/api/users/favorites', {
          method: 'POST',
          body: JSON.stringify({ item_type: itemType, item_id: itemId }),
        });
        const favs = await apiFetch('/api/users/favorites');
        setFavDishes(favs.dishes || []);
        setFavRestaurants(favs.restaurants || []);
      } catch {
        // ignore
      }
    } else {
      const next = { ...guestFavIds };
      if (itemType === 'dish') {
        next.dishIds = next.dishIds.includes(itemId)
          ? next.dishIds.filter((x) => x !== itemId)
          : [...next.dishIds, itemId];
      } else {
        next.restaurantIds = next.restaurantIds.includes(itemId)
          ? next.restaurantIds.filter((x) => x !== itemId)
          : [...next.restaurantIds, itemId];
      }
      localStorage.setItem(GUEST_FAVS_KEY, JSON.stringify(next));
      setGuestFavIds(next);
      refreshUserAndFavs(null);
    }
  }

  const favoritesCount = user
    ? favDishes.length + favRestaurants.length
    : guestFavIds.dishIds.length + guestFavIds.restaurantIds.length;

  return (
    <>
      <Navbar
        user={user}
        page={page}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
        favoritesCount={favoritesCount}
      />

      <main style={{ flex: 1 }}>
        {page === 'home' && (
          <HomePage
            onNavigate={handleNavigate}
            onLaunchDiscovery={handleLaunchDiscovery}
            onSelectDish={setSelectedDish}
            isDishFav={isDishFav}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {page === 'discover' && (
          <DiscoverPage
            initialMood={discoveryPreset.mood}
            initialCraving={discoveryPreset.craving}
            onSelectDish={setSelectedDish}
            onOpenRestaurant={setSelectedRestaurantId}
            isDishFav={isDishFav}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {page === 'home-food' && (
          <DiscoverPage
            homeFoodOnly
            onSelectDish={setSelectedDish}
            onOpenRestaurant={setSelectedRestaurantId}
            isDishFav={isDishFav}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {page === 'restaurants' && (
          <RestaurantsPage
            onOpenRestaurant={setSelectedRestaurantId}
            isRestaurantFav={isRestaurantFav}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {page === 'surplus' && (
          <SurplusPublicPage user={user} onNavigate={handleNavigate} />
        )}

        {page === 'favorites' && (
          <FavoritesPage
            user={user}
            favDishes={favDishes}
            favRestaurants={favRestaurants}
            onSelectDish={setSelectedDish}
            onOpenRestaurant={setSelectedRestaurantId}
            onToggleFavorite={handleToggleFavorite}
            onNavigate={handleNavigate}
          />
        )}

        {page === 'impact' && <ImpactPage />}

        {page === 'profile' && (
          <ProfilePage
            user={user}
            onProfileUpdated={(updated) => setUser((prev) => ({ ...prev, ...updated }))}
          />
        )}

        {(page === 'auth-login' || page === 'auth-register') && (
          <AuthPage
            initialTab={page === 'auth-register' ? 'register' : 'login'}
            onAuthSuccess={handleAuthSuccess}
          />
        )}

        {page === 'donor' && user?.role === 'donor' && (
          <DonorDashboard onLogout={handleLogout} />
        )}

        {page === 'ngo' && user?.role === 'ngo' && (
          <NgoDashboard onLogout={handleLogout} />
        )}

        {page === 'admin' && user?.role === 'admin' && (
          <AdminDashboard onLogout={handleLogout} />
        )}
      </main>

      <footer className="footer">
        <div className="container flex items-center justify-between flex-wrap gap-3">
          <div>
            <strong style={{ fontFamily: 'var(--font-display)', color: 'var(--text)' }}>TECHFOOD</strong> · Smart Food
            Discovery (FreshRoute) &amp; Expiry-Aware Surplus Redistribution (FoodBridge)
          </div>
          <div className="flex gap-3 text-xs">
            <span>Mood &amp; Cravings</span>
            <span>•</span>
            <span>Home Food</span>
            <span>•</span>
            <span>NGO Priority Matching</span>
            <span>•</span>
            <span>Zero Food Waste</span>
          </div>
        </div>
      </footer>

      <DishDetailModal
        dish={selectedDish}
        isFavorite={selectedDish ? isDishFav(selectedDish.dish_id) : false}
        onToggleFavorite={handleToggleFavorite}
        onOpenRestaurant={setSelectedRestaurantId}
        onClose={() => setSelectedDish(null)}
      />

      <RestaurantDetailModal
        restaurantId={selectedRestaurantId}
        isRestaurantFavorite={selectedRestaurantId ? isRestaurantFav(selectedRestaurantId) : false}
        onToggleFavorite={handleToggleFavorite}
        onSelectDish={setSelectedDish}
        onClose={() => setSelectedRestaurantId(null)}
      />
    </>
  );
}
