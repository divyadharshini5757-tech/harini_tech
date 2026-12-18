import { useState } from 'react';
import { apiFetch } from '../api';
import { BrandLogoIcon, MapPinIcon, SparkleIcon } from '../components/Icons';

const LOCATION_PRESETS = [
  { label: 'Sholinganallur, Chennai', lat: '12.9010', lng: '80.2279' },
  { label: 'Perungudi, Chennai', lat: '12.9650', lng: '80.2460' },
  { label: 'Adyar, Chennai', lat: '13.0012', lng: '80.2565' },
  { label: 'Velachery, Chennai', lat: '12.9756', lng: '80.2207' },
  { label: 'T. Nagar, Chennai', lat: '13.0418', lng: '80.2341' },
];

const DEMO_ACCOUNTS = [
  { role: 'Diner / Customer', email: 'diner@techfood.app', pass: 'demo1234', color: 'badge-primary' },
  { role: 'Restaurant Donor', email: 'donor@techfood.app', pass: 'demo1234', color: 'badge-amber' },
  { role: 'Verified NGO', email: 'ngo@techfood.app', pass: 'demo1234', color: 'badge-green' },
  { role: 'Platform Admin', email: 'admin@techfood.app', pass: 'demo1234', color: 'badge-plum' },
];

export default function AuthPage({ initialTab = 'login', onAuthSuccess }) {
  const [tab, setTab] = useState(initialTab);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  const [reg, setReg] = useState({
    role: 'diner',
    name: '',
    email: '',
    password: '',
    phone: '',
    dietary_pref: 'all',
    business_name: '',
    business_type: 'restaurant',
    cuisine: '',
    org_name: '',
    registration_no: '',
    capacity_meals: '60',
    address: 'Sholinganallur, Chennai',
    latitude: '12.9010',
    longitude: '80.2279',
  });

  function updateReg(key, val) {
    setReg((prev) => ({ ...prev, [key]: val }));
  }

  async function submitLogin(e, overrideEmail, overridePass) {
    if (e) e.preventDefault();
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const data = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: overrideEmail || email,
          password: overridePass || password,
        }),
      });
      onAuthSuccess(data.token, data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported in this browser. Pick a neighborhood preset instead.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        updateReg('latitude', pos.coords.latitude.toFixed(5));
        updateReg('longitude', pos.coords.longitude.toFixed(5));
      },
      () => setError('Could not read GPS location. Select a neighborhood preset below.')
    );
  }

  async function submitRegister(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const payload = {
        name: reg.name,
        email: reg.email,
        password: reg.password,
        role: reg.role,
        phone: reg.phone,
        dietary_pref: reg.dietary_pref,
      };
      if (reg.role !== 'diner') {
        payload.address = reg.address;
        payload.latitude = Number(reg.latitude);
        payload.longitude = Number(reg.longitude);
      }
      if (reg.role === 'donor') {
        payload.business_name = reg.business_name;
        payload.business_type = reg.business_type;
        payload.cuisine = reg.cuisine;
      }
      if (reg.role === 'ngo') {
        payload.org_name = reg.org_name;
        payload.registration_no = reg.registration_no;
        payload.capacity_meals = Number(reg.capacity_meals) || 50;
      }

      const data = await apiFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (data.token) {
        onAuthSuccess(data.token, data.user);
      } else {
        setSuccess('Registered! You can sign in now.');
        setTab('login');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container page">
      <div className="grid grid-2" style={{ maxWidth: 980, margin: '12px auto', alignItems: 'start', gap: 28 }}>
        {/* Left showcase */}
        <div
          className="card"
          style={{
            background: 'linear-gradient(155deg, #211c17 0%, #2d261f 58%, #1a4132 100%)',
            color: '#faf7f2',
            padding: 32,
            border: 'none',
          }}
        >
          <div className="flex items-center gap-3 mb-4">
            <span className="brand-mark">
              <BrandLogoIcon size={20} />
            </span>
            <div>
              <strong style={{ fontSize: 18, fontFamily: 'var(--font-display)' }}>TECHFOOD</strong>
              <div style={{ fontSize: 12, opacity: 0.75 }}>Smart Food Discovery & Surplus Redistribution</div>
            </div>
          </div>

          <h2 className="display-font" style={{ color: '#fff', fontSize: 30, marginBottom: 14 }}>
            Crave smarter. Rescue surplus before it expires.
          </h2>
          <p style={{ color: 'rgba(250,247,242,0.82)', marginBottom: 24 }}>
            One unified platform connecting mood-based dining, comforting home kitchens, and expiry-aware surplus food
            redistribution between restaurants and verified NGOs.
          </p>

          <div className="form-grid" style={{ gap: 10 }}>
            <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: 12, padding: 14 }}>
              <strong style={{ color: '#f9b99e', fontSize: 13 }}>For Diners & Customers</strong>
              <p style={{ fontSize: 13, opacity: 0.85, marginTop: 4 }}>
                Match foods to moods, periods care, wellness & home food. Save favorites and explore top kitchens.
              </p>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: 12, padding: 14 }}>
              <strong style={{ color: '#9ee6c8', fontSize: 13 }}>For Hotels, Restaurants & Bakeries</strong>
              <p style={{ fontSize: 13, opacity: 0.85, marginTop: 4 }}>
                Post surplus food in seconds, coordinate safe pickups with NGOs, and track CO2 waste reduction.
              </p>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: 12, padding: 14 }}>
              <strong style={{ color: '#f6d186', fontSize: 13 }}>For Verified NGOs</strong>
              <p style={{ fontSize: 13, opacity: 0.85, marginTop: 4 }}>
                Automatic priority matching ranked by food expiry urgency, distance, and community meal demand.
              </p>
            </div>
          </div>

          <div className="mt-6" style={{ borderTop: '1px solid rgba(255,255,255,0.14)', paddingTop: 18 }}>
            <div className="flex items-center gap-2 mb-3" style={{ fontSize: 13, fontWeight: 600, color: '#f9d5a7' }}>
              <SparkleIcon size={15} />
              <span>Quick Demo Sign-In (Password: demo1234)</span>
            </div>
            <div className="grid grid-2" style={{ gap: 8 }}>
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={busy}
                  onClick={() => submitLogin(null, acc.email, acc.pass)}
                  style={{
                    background: 'rgba(255,255,255,0.1)',
                    border: '1px solid rgba(255,255,255,0.18)',
                    borderRadius: 10,
                    padding: '9px 11px',
                    color: '#fff',
                    textAlign: 'left',
                    fontSize: 12.5,
                  }}
                >
                  <div style={{ fontWeight: 700 }}>{acc.role}</div>
                  <div style={{ opacity: 0.72, fontSize: 11.5 }}>{acc.email}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Form Card */}
        <div className="card" style={{ padding: 28 }}>
          <div className="tabs" style={{ marginBottom: 20 }}>
            <button className={`tab-btn ${tab === 'login' ? 'active' : ''}`} onClick={() => { setTab('login'); setError(''); }}>
              Sign In
            </button>
            <button className={`tab-btn ${tab === 'register' ? 'active' : ''}`} onClick={() => { setTab('register'); setError(''); }}>
              Create Account
            </button>
          </div>

          {error && <div className="alert alert-error">{error}</div>}
          {success && <div className="alert alert-success">{success}</div>}

          {tab === 'login' ? (
            <form className="form-grid" onSubmit={submitLogin}>
              <div className="field">
                <label>Email address</label>
                <input
                  className="input"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label>Password</label>
                <input
                  className="input"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <button className="btn btn-primary mt-2" type="submit" disabled={busy}>
                {busy ? 'Signing in...' : 'Sign in to TECHFOOD'}
              </button>
              <p className="text-muted text-sm" style={{ textAlign: 'center', marginTop: 8 }}>
                New to TECHFOOD?{' '}
                <button
                  type="button"
                  onClick={() => setTab('register')}
                  style={{ background: 'none', border: 'none', color: 'var(--primary)', fontWeight: 700, padding: 0 }}
                >
                  Register as Diner, Donor, or NGO
                </button>
              </p>
            </form>
          ) : (
            <form className="form-grid" onSubmit={submitRegister}>
              <div className="field">
                <label>Account Type</label>
                <select className="select" value={reg.role} onChange={(e) => updateReg('role', e.target.value)}>
                  <option value="diner">Customer / Diner (Food Discovery)</option>
                  <option value="donor">Food Donor (Restaurant, Hotel, Bakery, Grocer)</option>
                  <option value="ngo">NGO / Community Organisation</option>
                </select>
              </div>

              <div className="grid grid-2" style={{ gap: 12 }}>
                <div className="field">
                  <label>Full Name</label>
                  <input className="input" value={reg.name} onChange={(e) => updateReg('name', e.target.value)} required />
                </div>
                <div className="field">
                  <label>Phone</label>
                  <input className="input" placeholder="+91 98400..." value={reg.phone} onChange={(e) => updateReg('phone', e.target.value)} />
                </div>
              </div>

              <div className="grid grid-2" style={{ gap: 12 }}>
                <div className="field">
                  <label>Email</label>
                  <input className="input" type="email" value={reg.email} onChange={(e) => updateReg('email', e.target.value)} required />
                </div>
                <div className="field">
                  <label>Password (min 6 chars)</label>
                  <input className="input" type="password" minLength={6} value={reg.password} onChange={(e) => updateReg('password', e.target.value)} required />
                </div>
              </div>

              {reg.role === 'diner' && (
                <div className="field">
                  <label>Dietary Preference</label>
                  <select className="select" value={reg.dietary_pref} onChange={(e) => updateReg('dietary_pref', e.target.value)}>
                    <option value="all">No preference (Veg & Non-Veg)</option>
                    <option value="veg">Vegetarian</option>
                    <option value="wellness">Wellness & Clean Eating</option>
                    <option value="home_food">Home Food Lover</option>
                  </select>
                </div>
              )}

              {reg.role === 'donor' && (
                <div className="grid grid-2" style={{ gap: 12 }}>
                  <div className="field">
                    <label>Business / Restaurant Name</label>
                    <input className="input" value={reg.business_name} onChange={(e) => updateReg('business_name', e.target.value)} required />
                  </div>
                  <div className="field">
                    <label>Business Type</label>
                    <select className="select" value={reg.business_type} onChange={(e) => updateReg('business_type', e.target.value)}>
                      <option value="restaurant">Restaurant</option>
                      <option value="hotel">Hotel / Banquet</option>
                      <option value="bakery">Bakery / Cafe</option>
                      <option value="grocery">Grocery Store</option>
                      <option value="home_kitchen">Home Kitchen</option>
                    </select>
                  </div>
                </div>
              )}

              {reg.role === 'ngo' && (
                <>
                  <div className="grid grid-2" style={{ gap: 12 }}>
                    <div className="field">
                      <label>NGO / Organisation Name</label>
                      <input className="input" value={reg.org_name} onChange={(e) => updateReg('org_name', e.target.value)} required />
                    </div>
                    <div className="field">
                      <label>Registration Number</label>
                      <input className="input" placeholder="e.g. TN-NGO-2026-102" value={reg.registration_no} onChange={(e) => updateReg('registration_no', e.target.value)} required />
                    </div>
                  </div>
                  <div className="field">
                    <label>Daily Meal Distribution Capacity</label>
                    <input className="input" type="number" min="10" max="5000" value={reg.capacity_meals} onChange={(e) => updateReg('capacity_meals', e.target.value)} />
                  </div>
                </>
              )}

              {reg.role !== 'diner' && (
                <>
                  <div className="field">
                    <label>Pickup / Organisation Address</label>
                    <input className="input" value={reg.address} onChange={(e) => updateReg('address', e.target.value)} required />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {LOCATION_PRESETS.map((loc) => (
                      <button
                        key={loc.label}
                        type="button"
                        className="btn btn-soft btn-sm"
                        onClick={() => {
                          updateReg('address', loc.label);
                          updateReg('latitude', loc.lat);
                          updateReg('longitude', loc.lng);
                        }}
                      >
                        <MapPinIcon size={12} /> {loc.label.split(',')[0]}
                      </button>
                    ))}
                    <button type="button" className="btn btn-outline btn-sm" onClick={useMyLocation}>
                      Use GPS
                    </button>
                  </div>
                  <div className="grid grid-2" style={{ gap: 12 }}>
                    <div className="field">
                      <label>Latitude</label>
                      <input className="input" type="number" step="any" value={reg.latitude} onChange={(e) => updateReg('latitude', e.target.value)} required />
                    </div>
                    <div className="field">
                      <label>Longitude</label>
                      <input className="input" type="number" step="any" value={reg.longitude} onChange={(e) => updateReg('longitude', e.target.value)} required />
                    </div>
                  </div>
                </>
              )}

              <button className="btn btn-green mt-2" type="submit" disabled={busy}>
                {busy ? 'Creating account...' : `Create ${reg.role.toUpperCase()} Account`}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
