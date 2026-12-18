import { useEffect, useState } from 'react'
import StatCard from './StatCard'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000'

export default function ImpactCards() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch(`${API}/api/analytics/impact`)
      .then((r) => r.json())
      .then(setData)
      .catch(() => setError('Could not load impact numbers'))
  }, [])

  if (error) return <p style={{ color: 'crimson', textAlign: 'center' }}>{error}</p>
  if (!data) return null

  return (
    <div style={{ maxWidth: 760, margin: '30px auto', fontFamily: 'sans-serif', textAlign: 'center' }}>
      <h3>Our impact so far</h3>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
        <StatCard label="Meals rescued" value={data.meals_rescued} />
        <StatCard label="Completed pickups" value={data.completed_pickups} />
        <StatCard
          label="Success rate"
          value={data.success_rate_percent === null ? '-' : `${data.success_rate_percent}%`}
        />
        <StatCard
          label="Avg. time to claim"
          value={data.avg_minutes_to_claim === null ? '-' : `${data.avg_minutes_to_claim} min`}
        />
        <StatCard label="Est. CO2 saved" value={`${data.estimated_co2_saved_kg} kg`} note="Rough estimate" />
      </div>
    </div>
  )
}