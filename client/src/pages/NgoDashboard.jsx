import { useEffect, useState } from 'react';
import { apiFetch, formatDateTime, formatTimeLeft } from '../api';
import { CheckIcon, ClockIcon, CloseIcon, MapPinIcon, SparkleIcon } from '../components/Icons';

function toLocalInput(dateStr) {
  const d = new Date(dateStr);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function NgoDashboard({ onLogout }) {
  const [tab, setTab] = useState('browse');
  const [matches, setMatches] = useState([]);
  const [pickups, setPickups] = useState([]);
  const [stats, setStats] = useState(null);
  const [unverifiedMsg, setUnverifiedMsg] = useState('');
  const [claimTarget, setClaimTarget] = useState(null);
  const [scheduledTime, setScheduledTime] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  async function loadAll() {
    setLoading(true);
    setErr('');
    try {
      const [pRes, sRes] = await Promise.all([
        apiFetch('/api/pickups/mine'),
        apiFetch('/api/analytics/ngo'),
      ]);
      setPickups(pRes);
      setStats(sRes);

      try {
        const mRes = await apiFetch('/api/listings/available');
        setMatches(mRes);
        setUnverifiedMsg('');
      } catch (e) {
        if (e.status === 403) {
          setUnverifiedMsg(e.message);
          setMatches([]);
        } else {
          throw e;
        }
      }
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

  function openClaimModal(listing) {
    setClaimTarget(listing);
    const now = Date.now();
    const start = Math.max(now, new Date(listing.pickup_start).getTime());
    setScheduledTime(toLocalInput(start));
  }

  async function confirmClaim(e) {
    e.preventDefault();
    if (!claimTarget) return;
    setMsg('');
    setErr('');
    try {
      const res = await apiFetch(`/api/listings/${claimTarget.id}/claim`, {
        method: 'POST',
        body: JSON.stringify({ scheduled_time: new Date(scheduledTime).toISOString() }),
      });
      setMsg(`Successfully requested "${claimTarget.title}"! Scheduled pickup: ${formatDateTime(res.scheduled_time)}.`);
      setClaimTarget(null);
      setTab('tracking');
      loadAll();
    } catch (e2) {
      setErr(e2.message);
    }
  }

  async function markPickedUp(pickupId) {
    setMsg('');
    setErr('');
    try {
      await apiFetch(`/api/pickups/${pickupId}/picked-up`, { method: 'PATCH' });
      setMsg('Marked as picked up! Waiting for donor handover confirmation.');
      loadAll();
    } catch (e) {
      setErr(e.message);
    }
  }

  const activePickups = pickups.filter((p) => ['claimed', 'picked_up'].includes(p.status));
  const historyPickups = pickups.filter((p) => ['completed', 'no_show'].includes(p.status));

  return (
    <div className="container page">
      <div className="section-head mb-4">
        <div>
          <span className="badge badge-green mb-2">
            <SparkleIcon size={13} /> NGO Module · Expiry-Aware Priority Matching
          </span>
          <h1 className="section-title" style={{ fontSize: 32 }}>
            {stats?.ngo?.org_name || 'NGO Food Rescue Portal'}
          </h1>
          <p className="section-sub">
            Listings are ranked automatically by food expiry urgency, travel distance, and your NGO&apos;s meal capacity.
          </p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={loadAll}>
          Refresh Matches
        </button>
      </div>

      {unverifiedMsg && (
        <div className="alert alert-warning mb-4">
          <span><strong>Pending Verification:</strong> {unverifiedMsg}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-4 mb-6">
        <div className="kpi-card" style={{ borderTop: '4px solid var(--green)' }}>
          <div className="kpi-value" style={{ color: 'var(--green)' }}>{stats?.meals_received ?? 0}</div>
          <div className="kpi-label">Meals Collected</div>
          <div className="kpi-note">{stats?.co2_saved_kg ?? 0} kg CO₂ saved</div>
        </div>
        <div className="kpi-card" style={{ borderTop: '4px solid var(--primary)' }}>
          <div className="kpi-value">{matches.length}</div>
          <div className="kpi-label">Collectable Matches Now</div>
          <div className="kpi-note">Unreachable batches auto-filtered</div>
        </div>
        <div className="kpi-card" style={{ borderTop: '4px solid var(--amber)' }}>
          <div className="kpi-value">{activePickups.length}</div>
          <div className="kpi-label">Active Pickups</div>
          <div className="kpi-note">Capacity: {stats?.ngo?.capacity_meals ?? 50} meals</div>
        </div>
        <div className="kpi-card" style={{ borderTop: '4px solid var(--plum)' }}>
          <div className="kpi-value">{stats?.completed ?? 0}</div>
          <div className="kpi-label">Completed Collections</div>
          <div className="kpi-note">{stats?.no_shows ?? 0} missed</div>
        </div>
      </div>

      <div className="tabs">
        {[
          { id: 'browse', label: `Browse Priority Donations (${matches.length})` },
          { id: 'tracking', label: `Pickup Tracking (${activePickups.length})` },
          { id: 'history', label: `Donation History (${historyPickups.length})` },
        ].map((t) => (
          <button key={t.id} className={`tab-btn ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {err && <div className="alert alert-error">{err}</div>}

      {/* TAB 1: PRIORITY-MATCHED BROWSE */}
      {tab === 'browse' && (
        loading ? (
          <p className="text-muted">Running expiry-aware priority matching...</p>
        ) : matches.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: 48 }}>
            <h3>No collectable surplus donations available right now</h3>
            <p className="text-muted text-sm mt-2">
              {unverifiedMsg
                ? 'An Admin must verify your NGO account first.'
                : 'Any donations that would expire before your team can travel there are automatically hidden for food safety.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-2">
            {matches.map((m, idx) => (
              <div key={m.id} className="card card-hover" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
                <div>
                  <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                    <div className="flex items-center gap-2">
                      <span className={`badge ${m.priority_level === 'Critical' ? 'badge-danger' : m.priority_level === 'High' ? 'badge-amber' : 'badge-green'}`}>
                        #{idx + 1} {m.priority_level} Priority
                      </span>
                      <span className="badge badge-neutral">{m.category}</span>
                    </div>
                    <strong style={{ color: 'var(--green)', fontSize: 15 }}>Match {m.score}/100</strong>
                  </div>

                  <h3 style={{ fontSize: 19, marginBottom: 4 }}>{m.title}</h3>
                  <div className="flex items-center gap-3 text-sm mb-2">
                    <strong style={{ color: 'var(--primary)', fontSize: 17 }}>{m.quantity} {m.unit}</strong>
                    <span className="text-muted">•</span>
                    <span className="flex items-center gap-1" style={{ color: m.hours_left <= 3 ? 'var(--danger)' : 'var(--amber)', fontWeight: 700 }}>
                      <ClockIcon size={13} /> {formatTimeLeft(m.expiry_time)}
                    </span>
                  </div>

                  {m.description && <p className="text-muted text-sm mb-3">{m.description}</p>}

                  {/* Priority Breakdown Meter */}
                  <div style={{ background: 'var(--surface-tint)', border: '1px solid var(--border)', borderRadius: 12, padding: 12, marginBottom: 12 }}>
                    <div className="flex justify-between text-xs text-muted mb-2">
                      <span>Expiry Urgency: <strong>{m.urgency_score}</strong>/50</span>
                      <span>Distance: <strong>{m.distance_score}</strong>/30</span>
                      <span>Demand Fit: <strong>{m.demand_score}</strong>/20</span>
                    </div>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${Math.min(100, m.score)}%` }} />
                    </div>
                  </div>

                  <div className="text-xs text-muted form-grid" style={{ gap: 4 }}>
                    <div className="flex items-center gap-1">
                      <MapPinIcon size={12} /> <strong>{m.donor}</strong> · {m.address} ({m.distance_km} km, ~{m.travel_minutes} min travel)
                    </div>
                    <div>Pickup Window: {formatDateTime(m.pickup_start)} → {formatDateTime(m.pickup_end)}</div>
                  </div>
                </div>

                <button className="btn btn-green" onClick={() => openClaimModal(m)}>
                  Request & Schedule Pickup →
                </button>
              </div>
            ))}
          </div>
        )
      )}

      {/* TAB 2: PICKUP TRACKING */}
      {tab === 'tracking' && (
        activePickups.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: 40 }}>
            <h3>No active pickups in progress</h3>
            <p className="text-muted text-sm mt-2 mb-4">Claim a priority-matched surplus batch to track collection here.</p>
            <button className="btn btn-green btn-sm" onClick={() => setTab('browse')}>Browse Surplus Donations</button>
          </div>
        ) : (
          <div className="grid grid-2">
            {activePickups.map((p) => (
              <div key={p.id} className="card">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className={`badge ${p.status === 'picked_up' ? 'badge-green' : 'badge-amber'}`}>
                    {p.status === 'claimed' ? 'Ready for Collection' : 'Picked Up — Awaiting Donor Confirmation'}
                  </span>
                  <span className="text-xs" style={{ color: 'var(--danger)', fontWeight: 700 }}>
                    {formatTimeLeft(p.expiry_time)}
                  </span>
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
                    <span className="step-dot">3</span> Handover Confirmed
                  </div>
                </div>

                <div className="text-xs text-muted form-grid mb-4" style={{ gap: 4, background: 'var(--surface-tint)', padding: 12, borderRadius: 10 }}>
                  <div><strong>Collect From:</strong> {p.business_name}</div>
                  <div><strong>Address:</strong> {p.address}</div>
                  {p.donor_phone && <div><strong>Donor Phone:</strong> {p.donor_phone}</div>}
                  <div><strong>Scheduled Pickup:</strong> {formatDateTime(p.scheduled_time)}</div>
                </div>

                {p.status === 'claimed' ? (
                  <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => markPickedUp(p.id)}>
                    Mark Food as Picked Up
                  </button>
                ) : (
                  <p className="text-xs text-muted">
                    Collected! Waiting for {p.business_name} to confirm handover.
                  </p>
                )}
              </div>
            ))}
          </div>
        )
      )}

      {/* TAB 3: DONATION HISTORY */}
      {tab === 'history' && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Food Item</th>
                <th>Quantity</th>
                <th>Donor</th>
                <th>Collected / Completed</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {historyPickups.length === 0 ? (
                <tr><td colSpan={5} className="text-muted">No past collections yet.</td></tr>
              ) : (
                historyPickups.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.title}</strong></td>
                    <td>{p.quantity} {p.unit}</td>
                    <td>{p.business_name}<div className="text-xs text-muted">{p.address}</div></td>
                    <td>{formatDateTime(p.completed_at || p.scheduled_time)}</td>
                    <td>
                      <span className={`badge ${p.status === 'completed' ? 'badge-green' : 'badge-danger'}`}>
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* CLAIM / SCHEDULE MODAL */}
      {claimTarget && (
        <div className="modal-backdrop" onClick={() => setClaimTarget(null)}>
          <div className="modal" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h3 style={{ fontSize: 20 }}>Request & Schedule Pickup</h3>
              <button className="btn-icon" onClick={() => setClaimTarget(null)}><CloseIcon /></button>
            </div>
            <p className="text-sm text-muted mb-4">
              Confirm your arrival time for <strong>{claimTarget.title}</strong> ({claimTarget.quantity} {claimTarget.unit}) from <strong>{claimTarget.donor}</strong>.
            </p>
            <div className="alert alert-info text-xs mb-4">
              Pickup window: {formatDateTime(claimTarget.pickup_start)} → {formatDateTime(claimTarget.pickup_end)}
            </div>
            <form className="form-grid" onSubmit={confirmClaim}>
              <div className="field">
                <label>Planned Pickup Time</label>
                <input
                  className="input"
                  type="datetime-local"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  required
                />
              </div>
              <div className="flex gap-2 justify-between mt-2">
                <button type="button" className="btn btn-outline" onClick={() => setClaimTarget(null)}>Cancel</button>
                <button type="submit" className="btn btn-green">Confirm Claim & Schedule</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
