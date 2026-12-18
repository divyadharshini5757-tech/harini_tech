import { useEffect, useState } from 'react';
import { apiFetch } from '../api';

const DEMAND_CATS = ['cooked', 'bakery', 'home_food', 'produce', 'packaged'];

export default function ProfilePage({ user, onProfileUpdated }) {
  const [data, setData] = useState(null);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    dietary_pref: 'all',
    bio: '',
    business_name: '',
    business_type: '',
    cuisine: '',
    description: '',
    address: '',
    org_name: '',
    capacity_meals: 50,
    demand_categories: DEMAND_CATS,
  });
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    apiFetch('/api/users/profile')
      .then((res) => {
        setData(res);
        setForm({
          name: res.name || '',
          phone: res.phone || res.profile?.phone || '',
          dietary_pref: res.dietary_pref || 'all',
          bio: res.bio || '',
          business_name: res.profile?.business_name || '',
          business_type: res.profile?.business_type || 'restaurant',
          cuisine: res.profile?.cuisine || '',
          description: res.profile?.description || '',
          address: res.profile?.address || '',
          org_name: res.profile?.org_name || '',
          capacity_meals: res.profile?.capacity_meals || 50,
          demand_categories: res.profile?.demand_categories || DEMAND_CATS,
        });
      })
      .catch((e) => setErr(e.message));
  }, [user]);

  async function handleSave(e) {
    e.preventDefault();
    setMsg('');
    setErr('');
    setSaving(true);
    try {
      const res = await apiFetch('/api/users/profile', {
        method: 'PATCH',
        body: JSON.stringify(form),
      });
      setMsg('Profile saved successfully.');
      if (onProfileUpdated && res.user) onProfileUpdated(res.user);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setSaving(false);
    }
  }

  async function handlePassword(e) {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      await apiFetch('/api/users/password', {
        method: 'PATCH',
        body: JSON.stringify(pwForm),
      });
      setMsg('Password updated successfully.');
      setPwForm({ current_password: '', new_password: '' });
    } catch (e2) {
      setErr(e2.message);
    }
  }

  function toggleCategory(cat) {
    setForm((prev) => {
      const exists = prev.demand_categories.includes(cat);
      return {
        ...prev,
        demand_categories: exists
          ? prev.demand_categories.filter((c) => c !== cat)
          : [...prev.demand_categories, cat],
      };
    });
  }

  if (!user) {
    return (
      <div className="container page">
        <div className="card">Please sign in to manage your profile.</div>
      </div>
    );
  }

  return (
    <div className="container page">
      <div className="section-head mb-6">
        <div>
          <span className="badge badge-neutral mb-2">{user.role.toUpperCase()} ACCOUNT</span>
          <h1 className="section-title" style={{ fontSize: 32 }}>Profile & Preferences</h1>
          <p className="section-sub">Manage your personal information, food preferences, and account settings.</p>
        </div>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {err && <div className="alert alert-error">{err}</div>}

      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <form className="card form-grid" onSubmit={handleSave}>
          <h3 style={{ fontSize: 18 }}>Account Details</h3>
          <div className="field">
            <label>Full Name</label>
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="field">
            <label>Email</label>
            <input className="input" value={data?.email || user.email || ''} disabled style={{ opacity: 0.7 }} />
          </div>
          <div className="grid grid-2" style={{ gap: 12 }}>
            <div className="field">
              <label>Phone</label>
              <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="field">
              <label>Dietary Preference</label>
              <select className="select" value={form.dietary_pref} onChange={(e) => setForm({ ...form, dietary_pref: e.target.value })}>
                <option value="all">All foods</option>
                <option value="veg">Vegetarian</option>
                <option value="wellness">Wellness / Low-oil</option>
                <option value="home_food">Home Food</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label>Bio / Food Notes</label>
            <textarea className="textarea" rows={2} placeholder="Tell us your favorite moods, comfort foods, or dietary notes..." value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
          </div>

          {user.role === 'donor' && (
            <>
              <h4 style={{ marginTop: 8 }}>Donor / Kitchen Profile</h4>
              <div className="grid grid-2" style={{ gap: 12 }}>
                <div className="field">
                  <label>Business Name</label>
                  <input className="input" value={form.business_name} onChange={(e) => setForm({ ...form, business_name: e.target.value })} />
                </div>
                <div className="field">
                  <label>Cuisine</label>
                  <input className="input" value={form.cuisine} onChange={(e) => setForm({ ...form, cuisine: e.target.value })} />
                </div>
              </div>
              <div className="field">
                <label>Pickup Address</label>
                <input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
            </>
          )}

          {user.role === 'ngo' && (
            <>
              <h4 style={{ marginTop: 8 }}>NGO Matching Preferences</h4>
              <div className="grid grid-2" style={{ gap: 12 }}>
                <div className="field">
                  <label>Organisation Name</label>
                  <input className="input" value={form.org_name} onChange={(e) => setForm({ ...form, org_name: e.target.value })} />
                </div>
                <div className="field">
                  <label>Meal Capacity (per pickup)</label>
                  <input className="input" type="number" min="10" value={form.capacity_meals} onChange={(e) => setForm({ ...form, capacity_meals: Number(e.target.value) })} />
                </div>
              </div>
              <div className="field">
                <label>Address</label>
                <input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
              <div className="field">
                <label>Preferred Surplus Food Categories (used by Priority Matcher)</label>
                <div className="flex flex-wrap gap-2 mt-2">
                  {DEMAND_CATS.map((cat) => {
                    const active = form.demand_categories.includes(cat);
                    return (
                      <button
                        type="button"
                        key={cat}
                        className={`chip chip-green ${active ? 'active' : ''}`}
                        onClick={() => toggleCategory(cat)}
                      >
                        {cat.replace('_', ' ')}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          <button className="btn btn-primary mt-2" type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>

        {/* Security Card */}
        <form className="card form-grid" onSubmit={handlePassword}>
          <h3 style={{ fontSize: 18 }}>Update Password</h3>
          <p className="text-muted text-sm">Keep your TECHFOOD account secure by updating your password periodically.</p>
          <div className="field">
            <label>Current Password</label>
            <input
              className="input"
              type="password"
              value={pwForm.current_password}
              onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
              required
            />
          </div>
          <div className="field">
            <label>New Password (min 6 chars)</label>
            <input
              className="input"
              type="password"
              minLength={6}
              value={pwForm.new_password}
              onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
              required
            />
          </div>
          <button className="btn btn-dark mt-2" type="submit">
            Change Password
          </button>
        </form>
      </div>
    </div>
  );
}
