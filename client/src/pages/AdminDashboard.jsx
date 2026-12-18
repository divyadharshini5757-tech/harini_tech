import { useEffect, useState } from 'react';
import { apiFetch, downloadCsv, formatDateTime } from '../api';
import { DownloadIcon } from '../components/Icons';

export default function AdminDashboard({ onLogout }) {
  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [ngos, setNgos] = useState([]);
  const [ngoFilter, setNgoFilter] = useState('all');
  const [restData, setRestData] = useState({ donors: [], restaurants: [] });
  const [listings, setListings] = useState([]);
  const [report, setReport] = useState(null);
  const [newRest, setNewRest] = useState({ name: '', cuisine: '', address: 'Chennai', rating: '4.5', is_home_kitchen: false, description: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function loadTab(activeTab = tab) {
    setErr('');
    try {
      if (activeTab === 'overview') {
        setOverview(await apiFetch('/api/admin/overview'));
      } else if (activeTab === 'users') {
        const q = userRoleFilter === 'all' ? '' : `?role=${userRoleFilter}`;
        setUsers(await apiFetch(`/api/admin/users${q}`));
      } else if (activeTab === 'ngos') {
        const q = ngoFilter === 'all' ? '' : `?status=${ngoFilter}`;
        setNgos(await apiFetch(`/api/admin/ngos${q}`));
      } else if (activeTab === 'restaurants') {
        setRestData(await apiFetch('/api/admin/restaurants'));
      } else if (activeTab === 'food') {
        setListings(await apiFetch('/api/admin/listings'));
      } else if (activeTab === 'reports') {
        setReport(await apiFetch('/api/admin/reports'));
      }
    } catch (e) {
      if (e.status === 401) return onLogout();
      setErr(e.message);
    }
  }

  useEffect(() => {
    loadTab(tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, userRoleFilter, ngoFilter]);

  async function toggleUser(id) {
    try {
      await apiFetch(`/api/admin/users/${id}/toggle`, { method: 'PATCH' });
      setMsg('User status updated.');
      loadTab('users');
    } catch (e) {
      setErr(e.message);
    }
  }

  async function actNgo(id, action) {
    try {
      await apiFetch(`/api/admin/ngos/${id}/${action}`, { method: 'PATCH' });
      setMsg(action === 'verify' ? 'NGO approved and notified.' : 'NGO verification revoked.');
      loadTab('ngos');
    } catch (e) {
      setErr(e.message);
    }
  }

  async function actDonor(id, action) {
    try {
      await apiFetch(`/api/admin/donors/${id}/${action}`, { method: 'PATCH' });
      setMsg(action === 'verify' ? 'Donor restaurant verified.' : 'Donor verification paused.');
      loadTab('restaurants');
    } catch (e) {
      setErr(e.message);
    }
  }

  async function addDiscoveryRestaurant(e) {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/restaurants', {
        method: 'POST',
        body: JSON.stringify(newRest),
      });
      setMsg('Restaurant added to TECHFOOD discovery.');
      setNewRest({ name: '', cuisine: '', address: 'Chennai', rating: '4.5', is_home_kitchen: false, description: '' });
      loadTab('restaurants');
    } catch (e2) {
      setErr(e2.message);
    }
  }

  async function cancelListing(id) {
    try {
      await apiFetch(`/api/admin/listings/${id}/cancel`, { method: 'PATCH' });
      setMsg('Surplus listing cancelled by Admin.');
      loadTab('food');
    } catch (e) {
      setErr(e.message);
    }
  }

  function exportAdminCsv() {
    if (!report) return;
    downloadCsv('techfood-admin-report.csv', [
      {
        generated_at: report.generated_at,
        total_listings: report.waste_reduction.total_listings,
        completed_donations: report.waste_reduction.completed,
        expired_listings: report.waste_reduction.expired,
        meals_rescued: report.waste_reduction.meals_rescued,
        meals_wasted: report.waste_reduction.meals_wasted,
        rescue_rate_percent: report.waste_reduction.rescue_rate_percent,
        food_saved_kg: report.waste_reduction.food_saved_kg,
        co2_saved_kg: report.waste_reduction.co2_saved_kg,
      },
    ]);
  }

  return (
    <div className="container page">
      <div className="section-head mb-4">
        <div>
          <span className="badge badge-plum mb-2">Admin Module</span>
          <h1 className="section-title" style={{ fontSize: 32 }}>TECHFOOD Administration & Governance</h1>
          <p className="section-sub">
            Verify NGOs and restaurants, manage registered users, monitor surplus food listings, and generate reports.
          </p>
        </div>
      </div>

      <div className="tabs no-print">
        {[
          { id: 'overview', label: 'Admin Dashboard' },
          { id: 'users', label: 'User Management' },
          { id: 'restaurants', label: 'Restaurant Management' },
          { id: 'ngos', label: 'NGO Management' },
          { id: 'food', label: 'Food Management' },
          { id: 'reports', label: 'Reports' },
        ].map((t) => (
          <button key={t.id} className={`tab-btn ${tab === t.id ? 'active' : ''}`} onClick={() => { setTab(t.id); setMsg(''); }}>
            {t.label}
          </button>
        ))}
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {err && <div className="alert alert-error">{err}</div>}

      {/* 1. OVERVIEW */}
      {tab === 'overview' && overview && (
        <>
          <div className="grid grid-4 mb-6">
            <div className="kpi-card" style={{ borderTop: '4px solid var(--primary)' }}>
              <div className="kpi-value">{overview.total_users}</div>
              <div className="kpi-label">Registered Users</div>
              <div className="kpi-note">{overview.diners} diners · {overview.donors} donors · {overview.total_ngos} NGOs</div>
            </div>
            <div className="kpi-card" style={{ borderTop: '4px solid var(--green)' }}>
              <div className="kpi-value" style={{ color: 'var(--green)' }}>{overview.meals_rescued}</div>
              <div className="kpi-label">Meals Rescued</div>
              <div className="kpi-note">{overview.co2_saved_kg} kg CO₂ saved</div>
            </div>
            <div className="kpi-card" style={{ borderTop: '4px solid var(--amber)' }}>
              <div className="kpi-value">{overview.pending_ngos}</div>
              <div className="kpi-label">Pending NGO Approvals</div>
              <div className="kpi-note">{overview.verified_ngos} verified NGOs active</div>
            </div>
            <div className="kpi-card" style={{ borderTop: '4px solid var(--plum)' }}>
              <div className="kpi-value">{overview.total_searches}</div>
              <div className="kpi-label">Mood/Craving Searches</div>
              <div className="kpi-note">{overview.restaurants} restaurants · {overview.dishes} dishes</div>
            </div>
          </div>

          <div className="grid grid-3">
            <div className="card">
              <h3>Quick Governance Actions</h3>
              <p className="text-muted text-sm mt-2 mb-4">Review pending partner verifications and active surplus batches.</p>
              <div className="flex flex-wrap gap-2">
                <button className="btn btn-primary btn-sm" onClick={() => setTab('ngos')}>Verify NGOs ({overview.pending_ngos})</button>
                <button className="btn btn-outline btn-sm" onClick={() => setTab('restaurants')}>Restaurants</button>
                <button className="btn btn-green btn-sm" onClick={() => setTab('reports')}>View Reports</button>
              </div>
            </div>
            <div className="card">
              <h3>Surplus Redistribution Health</h3>
              <div className="mt-3 text-sm form-grid" style={{ gap: 6 }}>
                <div>Active Surplus Batches: <strong>{overview.active_listings}</strong></div>
                <div>Completed Donations: <strong>{overview.completed_donations}</strong></div>
                <div>Food Diverted: <strong>{overview.food_saved_kg} kg</strong></div>
              </div>
            </div>
            <div className="card">
              <h3>Food Discovery Catalog</h3>
              <div className="mt-3 text-sm form-grid" style={{ gap: 6 }}>
                <div>Curated Kitchens: <strong>{overview.restaurants}</strong></div>
                <div>Mood & Craving Dishes: <strong>{overview.dishes}</strong></div>
                <div>Discovery Searches Logged: <strong>{overview.total_searches}</strong></div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* 2. USER MANAGEMENT */}
      {tab === 'users' && (
        <>
          <div className="flex gap-2 flex-wrap mb-4">
            {['all', 'diner', 'donor', 'ngo', 'admin'].map((r) => (
              <button key={r} className={`chip ${userRoleFilter === r ? 'active' : ''}`} onClick={() => setUserRoleFilter(r)}>
                {r.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Joined</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td><strong>{u.name}</strong></td>
                    <td>{u.email}</td>
                    <td><span className="badge badge-neutral">{u.role}</span></td>
                    <td>{formatDateTime(u.created_at)}</td>
                    <td>
                      <span className={`badge ${u.is_active === false ? 'badge-danger' : 'badge-green'}`}>
                        {u.is_active === false ? 'Suspended' : 'Active'}
                      </span>
                    </td>
                    <td>
                      {u.role !== 'admin' && (
                        <button
                          className={`btn btn-sm ${u.is_active === false ? 'btn-green' : 'btn-danger-soft'}`}
                          onClick={() => toggleUser(u.id)}
                        >
                          {u.is_active === false ? 'Activate' : 'Suspend'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* 3. RESTAURANT MANAGEMENT */}
      {tab === 'restaurants' && (
        <div className="form-grid" style={{ gap: 24 }}>
          <div>
            <h3 style={{ fontSize: 18, marginBottom: 12 }}>Food Donor / Restaurant Accounts ({restData.donors.length})</h3>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Business</th>
                    <th>Type</th>
                    <th>Owner & Email</th>
                    <th>Listings</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {restData.donors.map((d) => (
                    <tr key={d.id}>
                      <td><strong>{d.business_name}</strong><div className="text-xs text-muted">{d.address}</div></td>
                      <td><span className="badge badge-neutral">{d.business_type || 'restaurant'}</span></td>
                      <td>{d.owner_name}<div className="text-xs text-muted">{d.email}</div></td>
                      <td>{d.listing_count}</td>
                      <td><span className={`badge ${d.verified ? 'badge-green' : 'badge-amber'}`}>{d.verified ? 'Verified' : 'Pending'}</span></td>
                      <td>
                        {d.verified ? (
                          <button className="btn btn-danger-soft btn-sm" onClick={() => actDonor(d.id, 'reject')}>Revoke</button>
                        ) : (
                          <button className="btn btn-green btn-sm" onClick={() => actDonor(d.id, 'verify')}>Verify</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-2" style={{ alignItems: 'start' }}>
            <form className="card form-grid" onSubmit={addDiscoveryRestaurant}>
              <h3 style={{ fontSize: 18 }}>Add Discovery Restaurant / Home Kitchen</h3>
              <div className="field">
                <label>Restaurant Name</label>
                <input className="input" value={newRest.name} onChange={(e) => setNewRest({ ...newRest, name: e.target.value })} required />
              </div>
              <div className="grid grid-2" style={{ gap: 10 }}>
                <div className="field">
                  <label>Cuisine</label>
                  <input className="input" placeholder="e.g. Home Food, South Indian" value={newRest.cuisine} onChange={(e) => setNewRest({ ...newRest, cuisine: e.target.value })} required />
                </div>
                <div className="field">
                  <label>Rating</label>
                  <input className="input" type="number" step="0.1" min="1" max="5" value={newRest.rating} onChange={(e) => setNewRest({ ...newRest, rating: e.target.value })} />
                </div>
              </div>
              <div className="field">
                <label>Address</label>
                <input className="input" value={newRest.address} onChange={(e) => setNewRest({ ...newRest, address: e.target.value })} />
              </div>
              <div className="field">
                <label>Description</label>
                <input className="input" value={newRest.description} onChange={(e) => setNewRest({ ...newRest, description: e.target.value })} />
              </div>
              <label className="flex items-center gap-2 text-sm font-bold">
                <input type="checkbox" checked={newRest.is_home_kitchen} onChange={(e) => setNewRest({ ...newRest, is_home_kitchen: e.target.checked })} />
                Home Food Kitchen
              </label>
              <button className="btn btn-primary" type="submit">Add Restaurant</button>
            </form>

            <div className="card">
              <h3 style={{ fontSize: 18, marginBottom: 12 }}>Discovery Restaurants ({restData.restaurants.length})</h3>
              <div className="form-grid" style={{ gap: 10 }}>
                {restData.restaurants.map((r) => (
                  <div key={r.id} className="flex items-center justify-between" style={{ paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
                    <div>
                      <strong>{r.name}</strong>
                      <div className="text-xs text-muted">{r.cuisine} · {r.address}</div>
                    </div>
                    <span className="badge badge-neutral">{r.dish_count} dishes · ★ {r.rating}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. NGO MANAGEMENT */}
      {tab === 'ngos' && (
        <>
          <div className="flex gap-2 mb-4">
            {['all', 'pending', 'verified'].map((f) => (
              <button key={f} className={`chip chip-green ${ngoFilter === f ? 'active' : ''}`} onClick={() => setNgoFilter(f)}>
                {f.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Organisation</th>
                  <th>Reg. No</th>
                  <th>Contact</th>
                  <th>Capacity</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {ngos.length === 0 ? (
                  <tr><td colSpan={6} className="text-muted">No NGOs match this filter.</td></tr>
                ) : (
                  ngos.map((n) => (
                    <tr key={n.id}>
                      <td><strong>{n.org_name}</strong><div className="text-xs text-muted">{n.address}</div></td>
                      <td>{n.registration_no}</td>
                      <td>{n.email}<div className="text-xs text-muted">{n.phone}</div></td>
                      <td>{n.capacity_meals} meals</td>
                      <td><span className={`badge ${n.verified ? 'badge-green' : 'badge-amber'}`}>{n.verified ? 'Verified' : 'Pending'}</span></td>
                      <td>
                        {n.verified ? (
                          <button className="btn btn-danger-soft btn-sm" onClick={() => actNgo(n.id, 'reject')}>Revoke</button>
                        ) : (
                          <button className="btn btn-green btn-sm" onClick={() => actNgo(n.id, 'verify')}>Approve NGO</button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* 5. FOOD LISTINGS MONITORING */}
      {tab === 'food' && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Surplus Food</th>
                <th>Donor</th>
                <th>Quantity</th>
                <th>Expires</th>
                <th>Claimed By</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {listings.map((l) => (
                <tr key={l.id}>
                  <td><strong>{l.title}</strong><div className="text-xs text-muted">{l.category}</div></td>
                  <td>{l.donor_name}</td>
                  <td>{l.quantity} {l.unit}</td>
                  <td>{formatDateTime(l.expiry_time)}</td>
                  <td>{l.claimed_by || '—'}</td>
                  <td><span className={`badge ${l.status === 'completed' ? 'badge-green' : l.status === 'listed' ? 'badge-primary' : 'badge-neutral'}`}>{l.status}</span></td>
                  <td>
                    {l.status === 'listed' ? (
                      <button className="btn btn-danger-soft btn-sm" onClick={() => cancelListing(l.id)}>Cancel</button>
                    ) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 6. REPORTS */}
      {tab === 'reports' && report && (
        <>
          <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
            <p className="text-sm text-muted">Generated at: {formatDateTime(report.generated_at)}</p>
            <div className="flex gap-2 no-print">
              <button className="btn btn-outline btn-sm" onClick={exportAdminCsv}>
                <DownloadIcon /> Export CSV
              </button>
              <button className="btn btn-dark btn-sm" onClick={() => window.print()}>
                Print Report
              </button>
            </div>
          </div>

          <div className="grid grid-4 mb-6">
            <div className="kpi-card">
              <div className="kpi-value" style={{ color: 'var(--green)' }}>{report.waste_reduction.meals_rescued}</div>
              <div className="kpi-label">Meals Rescued</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-value">{report.waste_reduction.rescue_rate_percent}%</div>
              <div className="kpi-label">Waste Rescue Rate</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-value">{report.waste_reduction.food_saved_kg} kg</div>
              <div className="kpi-label">Food Saved</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-value">{report.waste_reduction.co2_saved_kg} kg</div>
              <div className="kpi-label">CO₂e Prevented</div>
            </div>
          </div>

          <div className="grid grid-2 mb-6">
            <div className="card">
              <h3 style={{ fontSize: 17, marginBottom: 14 }}>Top Food Donors</h3>
              {report.top_donors.map((d) => (
                <div key={d.business_name} className="flex justify-between py-2" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                  <span><strong>{d.business_name}</strong> ({d.listings} batches)</span>
                  <span className="badge badge-green">{d.meals_donated} meals</span>
                </div>
              ))}
            </div>
            <div className="card">
              <h3 style={{ fontSize: 17, marginBottom: 14 }}>Top NGO Rescue Partners</h3>
              {report.top_ngos.map((n) => (
                <div key={n.org_name} className="flex justify-between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                  <span><strong>{n.org_name}</strong> ({n.completed} pickups)</span>
                  <span className="badge badge-primary">{n.meals_collected} meals</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <h3 style={{ fontSize: 17, marginBottom: 14 }}>Top Mood & Craving Discovery Trends</h3>
            <div className="flex flex-wrap gap-2">
              {report.top_discovery_tags.length === 0 ? (
                <span className="text-muted text-sm">No discovery searches logged yet.</span>
              ) : (
                report.top_discovery_tags.map((t) => (
                  <span key={t.tag} className="badge badge-primary" style={{ padding: '7px 14px' }}>
                    #{t.tag} · {t.searches} searches
                  </span>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
