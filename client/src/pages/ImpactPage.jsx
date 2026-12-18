import { useEffect, useState } from 'react';
import { apiFetch, downloadCsv } from '../api';
import { DownloadIcon, SparkleIcon } from '../components/Icons';

export default function ImpactPage() {
  const [impact, setImpact] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/api/analytics/impact')
      .then(setImpact)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  function exportCsv() {
    if (!impact) return;
    downloadCsv('techfood-impact-report.csv', [
      {
        meals_rescued: impact.meals_rescued,
        food_saved_kg: impact.food_saved_kg,
        estimated_co2_saved_kg: impact.estimated_co2_saved_kg,
        completed_pickups: impact.completed_pickups,
        expired_listings: impact.expired_listings,
        success_rate_percent: impact.success_rate_percent,
        avg_minutes_to_claim: impact.avg_minutes_to_claim ?? 'N/A',
      },
    ]);
  }

  if (loading) {
    return (
      <div className="container page">
        <p className="text-muted">Generating real-time impact report...</p>
      </div>
    );
  }

  if (!impact) {
    return (
      <div className="container page">
        <div className="alert alert-error">Could not load impact data. Is the backend server running?</div>
      </div>
    );
  }

  const maxCatMeals = Math.max(1, ...(impact.by_category || []).map((c) => c.total_meals));

  return (
    <div className="container page">
      <div className="section-head mb-6">
        <div>
          <span className="badge badge-green mb-2">
            <SparkleIcon size={13} /> Food-Waste Reduction Report
          </span>
          <h1 className="section-title" style={{ fontSize: 34 }}>TECHFOOD Sustainability & Impact Report</h1>
          <p className="section-sub">
            Live transparency into surplus meals redistributed, emissions prevented, and community rescue velocity.
          </p>
        </div>
        <div className="flex gap-2 no-print">
          <button className="btn btn-outline btn-sm" onClick={exportCsv}>
            <DownloadIcon /> Export CSV
          </button>
          <button className="btn btn-dark btn-sm" onClick={() => window.print()}>
            Print Report
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-4 mb-6">
        <div className="kpi-card" style={{ borderTop: '4px solid var(--green)' }}>
          <div className="kpi-value" style={{ color: 'var(--green)' }}>{impact.meals_rescued}</div>
          <div className="kpi-label">Meals Rescued</div>
          <div className="kpi-note">{impact.food_saved_kg} kg of food diverted</div>
        </div>
        <div className="kpi-card" style={{ borderTop: '4px solid var(--primary)' }}>
          <div className="kpi-value" style={{ color: 'var(--primary)' }}>{impact.estimated_co2_saved_kg} kg</div>
          <div className="kpi-label">Est. CO₂e Prevented</div>
          <div className="kpi-note">~1.0 kg CO₂e saved per meal</div>
        </div>
        <div className="kpi-card" style={{ borderTop: '4px solid var(--amber)' }}>
          <div className="kpi-value">{impact.success_rate_percent ?? 100}%</div>
          <div className="kpi-label">Rescue Success Rate</div>
          <div className="kpi-note">{impact.completed_pickups} completed / {impact.expired_listings} expired</div>
        </div>
        <div className="kpi-card" style={{ borderTop: '4px solid var(--plum)' }}>
          <div className="kpi-value">
            {impact.avg_minutes_to_claim !== null ? `${impact.avg_minutes_to_claim}m` : 'Fast'}
          </div>
          <div className="kpi-label">Avg. Time to NGO Claim</div>
          <div className="kpi-note">Powered by expiry-priority matching</div>
        </div>
      </div>

      {/* Breakdown & Ecosystem */}
      <div className="grid grid-2">
        <div className="card">
          <h3 style={{ fontSize: 18, marginBottom: 14 }}>Surplus Food Volume by Category</h3>
          {(impact.by_category || []).length === 0 ? (
            <p className="text-muted text-sm">No surplus categories recorded yet.</p>
          ) : (
            impact.by_category.map((row) => (
              <div key={row.category} className="bar-row">
                <span style={{ fontWeight: 600, textTransform: 'capitalize' }}>{row.category.replace('_', ' ')}</span>
                <div className="bar-track">
                  <div className="bar-fill" style={{ width: `${(row.total_meals / maxCatMeals) * 100}%` }} />
                </div>
                <span className="text-sm font-bold" style={{ textAlign: 'right' }}>{row.total_meals} meals</span>
              </div>
            ))
          )}
        </div>

        <div className="card">
          <h3 style={{ fontSize: 18, marginBottom: 14 }}>Platform Network Reach</h3>
          <div className="grid grid-2" style={{ gap: 12 }}>
            <div style={{ background: 'var(--surface-tint)', padding: 16, borderRadius: 12 }}>
              <div className="kpi-value" style={{ fontSize: 26 }}>{impact.partners?.donors_count ?? 0}</div>
              <div className="kpi-label">Partner Food Donors</div>
            </div>
            <div style={{ background: 'var(--surface-tint)', padding: 16, borderRadius: 12 }}>
              <div className="kpi-value" style={{ fontSize: 26 }}>{impact.partners?.verified_ngos ?? 0}</div>
              <div className="kpi-label">Verified NGOs</div>
            </div>
            <div style={{ background: 'var(--surface-tint)', padding: 16, borderRadius: 12 }}>
              <div className="kpi-value" style={{ fontSize: 26 }}>{impact.partners?.restaurants_count ?? 0}</div>
              <div className="kpi-label">Discovery Kitchens</div>
            </div>
            <div style={{ background: 'var(--surface-tint)', padding: 16, borderRadius: 12 }}>
              <div className="kpi-value" style={{ fontSize: 26 }}>{impact.active_meals ?? 0}</div>
              <div className="kpi-label">Meals Live Right Now</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
