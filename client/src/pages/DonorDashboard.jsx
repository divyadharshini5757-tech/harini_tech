import { useEffect, useState } from 'react';
import { apiFetch, formatDateTime, formatTimeLeft } from '../api';
import { CheckIcon, ClockIcon } from '../components/Icons';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toLocalInput(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function defaultForm() {
  const now = new Date();
  return {
    title: '',
    category: 'cooked',
    description: '',
    is_veg: true,
    quantity: '25',
    unit: 'meals',
    pickup_start: toLocalInput(now),
    pickup_end: toLocalInput(new Date(now.getTime() + 3 * 3600000)),
    expiry_time: toLocalInput(new Date(now.getTime() + 4 * 3600000)),
  };
}

export default function DonorDashboard({ onLogout }) {
  const [tab, setTab] = useState('dashboard');
  const [listings, setListings] = useState([]);
  const [pickups, setPickups] = useState([]);
  const [stats, setStats] = useState(null);
  const [form, setForm] = useState(defaultForm);
  const [editingId, setEditingId] = useState(null);
  const [editQty, setEditQty] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  async function loadAll() {
    setLoading(true);
    try {
      const [l, p, s] = await Promise.all([
        apiFetch('/api/listings/mine'),
        apiFetch('/api/pickups/incoming'),
        apiFetch('/api/analytics/donor'),
      ]);
      setListings(l);
      setPickups(p);
      setStats(s);
    } catch (e) {
      if (e.status === 401) return onLogout();
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function applyQuickWindow(hoursToExpiry) {
    const now = new Date();
    setForm((prev) => ({
      ...prev,
      pickup_start: toLocalInput(now),
      pickup_end: toLocalInput(new Date(now.getTime() + Math.max(1, hoursToExpiry - 0.5) * 3600000)),
      expiry_time: toLocalInput(new Date(now.getTime() + hoursToExpiry * 3600000)),
    }));
  }

  async function createListing(e) {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      await apiFetch('/api/listings', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          quantity: Number(form.quantity),
          pickup_start: new Date(form.pickup_start).toISOString(),
          pickup_end: new Date(form.pickup_end).toISOString(),
          expiry_time: new Date(form.expiry_time).toISOString(),
        }),
      });
      setMsg('Surplus food listed! Nearby verified NGOs have been notified.');
      setForm(defaultForm());
      setTab('manage');
      loadAll();
    } catch (e2) {
      setErr(e2.message);
    }
  }

  async function saveQuantity(id) {
    setMsg('');
    setErr('');
    try {
      await apiFetch(`/api/listings/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ quantity: Number(editQty) }),
      });
      setEditingId(null);
      setMsg('Listing quantity updated.');
      loadAll();
    } catch (e) {
      setErr(e.message);
    }
  }

  async function cancelListing(id) {
    setMsg('');
    setErr('');
    try {
      await apiFetch(`/api/listings/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'cancelled' }),
      });
      setMsg('Listing cancelled.');
      loadAll();
    } catch (e) {
      setErr(e.message);
    }
  }

  async function confirmHandover(pickupId) {
    setMsg('');
    setErr('');
    try {
      const res = await apiFetch(`/api/pickups/${pickupId}/complete`, { method: 'PATCH' });
      setMsg(`Handover confirmed! ${res.meals_rescued} meals added to your waste-reduction impact.`);
      loadAll();
    } catch (e) {
      setErr(e.message);
    }
  }

  const activePickups = pickups.filter((p) => ['claimed', 'picked_up'].includes(p.status));
  const completedHistory = pickups.filter((p) => ['completed', 'no_show'].includes(p.status));
  const activeListings = listings.filter((l) => ['listed', 'claimed', 'picked_up'].includes(l.status));

  const statusBadge = (s) => {
    if (s === 'completed') return 'badge-green';
    if (s === 'listed') return 'badge-primary';
    if (s === 'claimed' || s === 'picked_up') return 'badge-amber';
    return 'badge-danger';
  };

  return (
    <div className="container page">
      <div className="section-head mb-4">
        <div>
          <span className="badge badge-amber mb-2">Restaurant / Food Donor Module</span>
          <h1 className="section-title" style={{ fontSize: 32 }}>Food Donor Operations Portal</h1>
          <p className="section-sub">
            List surplus food, manage quantities, coordinate NGO pickups, and measure food-waste reduction.
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setTab('add')}>
          + List Surplus Food
        </button>
      </div>

      <div className="tabs">
        {[
          { id: 'dashboard', label: 'Donor Dashboard' },
          { id: 'add', label: 'Add Surplus Food' },
          { id: 'manage', label: `Food Management (${activeListings.length})` },
          { id: 'requests', label: `Donation Requests & Pickups (${activePickups.length})` },
          { id: 'history', label: `Donation History (${completedHistory.length})` },
        ].map((t) => (
          <button key={t.id} className={`tab-btn ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {err && <div className="alert alert-error">{err}</div>}

      {/* TAB 1: DASHBOARD */}
      {tab === 'dashboard' && (
        <>
          <div className="grid grid-4 mb-6">
            <div className="kpi-card" style={{ borderTop: '4px solid var(--green)' }}>
              <div className="kpi-value" style={{ color: 'var(--green)' }}>{stats?.summary?.meals_donated ?? 0}</div>
              <div className="kpi-label">Meals Donated</div>
              <div className="kpi-note">{stats?.summary?.food_saved_kg ?? 0} kg rescued</div>
            </div>
            <div className="kpi-card" style={{ borderTop: '4px solid var(--primary)' }}>
              <div className="kpi-value">{stats?.summary?.active_listings ?? 0}</div>
              <div className="kpi-label">Live Surplus Batches</div>
              <div className="kpi-note">{stats?.summary?.in_progress ?? 0} pickups in progress</div>
            </div>
            <div className="kpi-card" style={{ borderTop: '4px solid var(--amber)' }}>
              <div className="kpi-value">{stats?.summary?.co2_saved_kg ?? 0} kg</div>
              <div className="kpi-label">CO₂ Emissions Saved</div>
              <div className="kpi-note">{stats?.summary?.completed ?? 0} handovers completed</div>
            </div>
            <div className="kpi-card" style={{ borderTop: '4px solid var(--danger)' }}>
              <div className="kpi-value">{stats?.summary?.expired ?? 0}</div>
              <div className="kpi-label">Expired Unclaimed</div>
              <div className="kpi-note">Out of {stats?.summary?.total_listings ?? 0} total listed</div>
            </div>
          </div>

          {activePickups.length > 0 && (
            <div className="alert alert-warning mb-6">
              <span>
                You have <strong>{activePickups.length} active NGO pickup(s)</strong> requiring attention or handover confirmation.
              </span>
              <button className="btn btn-dark btn-sm" onClick={() => setTab('requests')}>
                Manage Pickups →
              </button>
            </div>
          )}

          <div className="grid grid-2">
            <div className="card">
              <h3 style={{ fontSize: 17, marginBottom: 14 }}>Surplus Meals by Category</h3>
              {(stats?.by_category || []).length === 0 ? (
                <p className="text-muted text-sm">Post your first surplus batch to see category analytics.</p>
              ) : (
                stats.by_category.map((row) => {
                  const max = Math.max(1, ...stats.by_category.map((r) => r.meals));
                  return (
                    <div key={row.category} className="bar-row">
                      <span style={{ fontWeight: 600, textTransform: 'capitalize' }}>{row.category.replace('_', ' ')}</span>
                      <div className="bar-track">
                        <div className="bar-fill" style={{ width: `${(row.meals / max) * 100}%` }} />
                      </div>
                      <span className="text-sm font-bold" style={{ textAlign: 'right' }}>{row.meals} meals</span>
                    </div>
                  );
                })
              )}
            </div>

            <div className="card">
              <h3 style={{ fontSize: 17, marginBottom: 14 }}>Surplus Trend by Day of Week</h3>
              {(stats?.by_day_of_week || []).length === 0 ? (
                <p className="text-muted text-sm">No daily history yet.</p>
              ) : (
                stats.by_day_of_week.map((row) => {
                  const max = Math.max(1, ...stats.by_day_of_week.map((r) => r.meals));
                  return (
                    <div key={row.day_of_week} className="bar-row">
                      <span style={{ fontWeight: 600 }}>{DAYS[row.day_of_week]}</span>
                      <div className="bar-track">
                        <div className="bar-fill warm" style={{ width: `${(row.meals / max) * 100}%` }} />
                      </div>
                      <span className="text-sm font-bold" style={{ textAlign: 'right' }}>{row.meals} meals</span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}

      {/* TAB 2: ADD SURPLUS FOOD */}
      {tab === 'add' && (
        <form className="card form-grid" style={{ maxWidth: 680 }} onSubmit={createListing}>
          <div>
            <h3 style={{ fontSize: 20 }}>List Surplus Food for Priority NGO Matching</h3>
            <p className="text-muted text-sm mt-2">
              Once posted, our expiry-aware engine notifies nearby verified NGOs ranked by urgency and capacity.
            </p>
          </div>

          <div className="grid grid-2" style={{ gap: 14 }}>
            <div className="field">
              <label>Food Title</label>
              <input
                className="input"
                placeholder="e.g. Fresh Veg Pulao & Raita Trays"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>Category</label>
              <select className="select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="cooked">Cooked Meals</option>
                <option value="bakery">Bakery & Breads</option>
                <option value="home_food">Home Food</option>
                <option value="produce">Fresh Produce</option>
                <option value="packaged">Packaged / Sealed</option>
              </select>
            </div>
          </div>

          <div className="grid grid-3" style={{ gap: 12 }}>
            <div className="field">
              <label>Quantity</label>
              <input
                className="input"
                type="number"
                min="1"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>Unit</label>
              <select className="select" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
                <option value="meals">meals</option>
                <option value="packs">packs</option>
                <option value="kg">kg</option>
                <option value="trays">trays</option>
              </select>
            </div>
            <div className="field">
              <label>Dietary Type</label>
              <select className="select" value={String(form.is_veg)} onChange={(e) => setForm({ ...form, is_veg: e.target.value === 'true' })}>
                <option value="true">Vegetarian</option>
                <option value="false">Non-Veg</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label>Description & Storage Notes</label>
            <textarea
              className="textarea"
              rows={2}
              placeholder="Packaging details, allergens, or heating instructions..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div>
            <div className="text-xs font-bold text-muted mb-2">Quick Expiry & Pickup Presets</div>
            <div className="flex flex-wrap gap-2">
              {[2, 4, 6, 12].map((h) => (
                <button key={h} type="button" className="btn btn-soft btn-sm" onClick={() => applyQuickWindow(h)}>
                  <ClockIcon size={12} /> Safe for {h} hours
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-3" style={{ gap: 12 }}>
            <div className="field">
              <label>Pickup Starts</label>
              <input className="input" type="datetime-local" value={form.pickup_start} onChange={(e) => setForm({ ...form, pickup_start: e.target.value })} required />
            </div>
            <div className="field">
              <label>Pickup Deadline</label>
              <input className="input" type="datetime-local" value={form.pickup_end} onChange={(e) => setForm({ ...form, pickup_end: e.target.value })} required />
            </div>
            <div className="field">
              <label>Food Expiry Time</label>
              <input className="input" type="datetime-local" value={form.expiry_time} onChange={(e) => setForm({ ...form, expiry_time: e.target.value })} required />
            </div>
          </div>

          <button className="btn btn-green mt-2" type="submit">
            Publish Surplus Listing
          </button>
        </form>
      )}

      {/* TAB 3: FOOD MANAGEMENT */}
      {tab === 'manage' && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Food Item</th>
                <th>Category</th>
                <th>Quantity</th>
                <th>Expiry & Window</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="text-muted">Loading your listings...</td></tr>
              ) : listings.length === 0 ? (
                <tr><td colSpan={6} className="text-muted">No surplus listings posted yet.</td></tr>
              ) : (
                listings.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <strong>{l.title}</strong>
                      {l.claimed_by && <div className="text-xs text-muted">Claimed by: {l.claimed_by}</div>}
                    </td>
                    <td><span className="badge badge-neutral">{l.category}</span></td>
                    <td>
                      {editingId === l.id ? (
                        <div className="flex items-center gap-2">
                          <input
                            className="input"
                            type="number"
                            min="1"
                            style={{ width: 80, padding: '5px 8px' }}
                            value={editQty}
                            onChange={(e) => setEditQty(e.target.value)}
                          />
                          <button className="btn btn-green btn-sm" onClick={() => saveQuantity(l.id)}>Save</button>
                          <button className="btn btn-soft btn-sm" onClick={() => setEditingId(null)}>×</button>
                        </div>
                      ) : (
                        <strong>{l.quantity} {l.unit}</strong>
                      )}
                    </td>
                    <td>
                      <div className="text-sm">{formatDateTime(l.expiry_time)}</div>
                      {l.status === 'listed' && (
                        <span className="text-xs" style={{ color: 'var(--primary)', fontWeight: 600 }}>
                          {formatTimeLeft(l.expiry_time)}
                        </span>
                      )}
                    </td>
                    <td><span className={`badge ${statusBadge(l.status)}`}>{l.status.replace('_', ' ')}</span></td>
                    <td>
                      {l.status === 'listed' ? (
                        <div className="flex gap-2">
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setEditingId(l.id);
                              setEditQty(String(l.quantity));
                            }}
                          >
                            Edit Qty
                          </button>
                          <button className="btn btn-danger-soft btn-sm" onClick={() => cancelListing(l.id)}>
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 4: DONATION REQUESTS & PICKUP MANAGEMENT */}
      {tab === 'requests' && (
        activePickups.length === 0 ? (
          <div className="card" style={{ padding: 36, textAlign: 'center' }}>
            <h3>No pending NGO pickup requests</h3>
            <p className="text-muted text-sm mt-2">When a verified NGO claims your surplus listing, it will appear here for live pickup tracking.</p>
          </div>
        ) : (
          <div className="grid grid-2">
            {activePickups.map((p) => (
              <div key={p.id} className="card">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className={`badge ${p.status === 'picked_up' ? 'badge-green' : 'badge-amber'}`}>
                    {p.status === 'picked_up' ? 'Collected by NGO — Confirm Handover' : 'Waiting for NGO Arrival'}
                  </span>
                  <span className="text-xs text-muted">Pickup #{p.id}</span>
                </div>
                <h3 style={{ fontSize: 18 }}>{p.title}</h3>
                <div className="text-sm font-bold mt-2" style={{ color: 'var(--green)' }}>
                  {p.quantity} {p.unit}
                </div>

                <div className="stepper">
                  <div className="step done"><span className="step-dot"><CheckIcon /></span> Claimed</div>
                  <div className={`step-line ${p.status === 'picked_up' ? 'done' : ''}`} />
                  <div className={`step ${p.status === 'picked_up' ? 'done' : 'current'}`}>
                    <span className="step-dot">{p.status === 'picked_up' ? <CheckIcon /> : '2'}</span> Picked Up
                  </div>
                  <div className="step-line" />
                  <div className={`step ${p.status === 'picked_up' ? 'current' : ''}`}>
                    <span className="step-dot">3</span> Confirmed
                  </div>
                </div>

                <div className="text-xs text-muted form-grid mb-4" style={{ gap: 4, background: 'var(--surface-tint)', padding: 12, borderRadius: 10 }}>
                  <div><strong>NGO:</strong> {p.org_name} ({p.registration_no})</div>
                  <div><strong>Contact:</strong> {p.phone || 'Not provided'}</div>
                  <div><strong>Scheduled Pickup:</strong> {formatDateTime(p.scheduled_time)}</div>
                </div>

                {p.status === 'picked_up' ? (
                  <button className="btn btn-green" style={{ width: '100%' }} onClick={() => confirmHandover(p.id)}>
                    Confirm Handover Complete
                  </button>
                ) : (
                  <p className="text-xs text-muted">
                    Once {p.org_name} arrives and marks the food as picked up, you can confirm final handover here.
                  </p>
                )}
              </div>
            ))}
          </div>
        )
      )}

      {/* TAB 5: DONATION HISTORY */}
      {tab === 'history' && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Food Item</th>
                <th>Quantity</th>
                <th>NGO Partner</th>
                <th>Completed At</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {completedHistory.length === 0 ? (
                <tr><td colSpan={5} className="text-muted">No completed donations yet.</td></tr>
              ) : (
                completedHistory.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.title}</strong></td>
                    <td>{p.quantity} {p.unit}</td>
                    <td>{p.org_name}</td>
                    <td>{formatDateTime(p.completed_at || p.scheduled_time)}</td>
                    <td><span className={`badge ${statusBadge(p.status)}`}>{p.status}</span></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
