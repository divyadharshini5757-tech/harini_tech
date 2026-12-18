import { useEffect, useState } from 'react'
import StatCard from './StatCard'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000'
const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function Bars({ rows, labelOf, valueOf }) {
  const max = Math.max(1, ...rows.map(valueOf))
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      {rows.map((r, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 90 }}>{labelOf(r)}</span>
          <div style={{ background: '#4caf50', height: 16, width: `${(valueOf(r) / max) * 240}px`, minWidth: 2 }} />
          <span>{valueOf(r)}</span>
        </div>
      ))}
    </div>
  )
}

export default function MyStats({ role, onLogout, reloadKey }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const token = localStorage.getItem('token')
    fetch(`${API}/api/analytics/${role}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (res) => {
        if (res.status === 401) {
          onLogout()
          return null
        }
        const body = await res.json()
        if (!res.ok) throw new Error(body.message || 'Could not load your stats')
        return body
      })
      .then((body) => {
        if (body) setData(body)
      })
      .catch((err) => setError(err.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, reloadKey])

  if (error) return <p style={{ color: 'crimson' }}>{error}</p>
  if (!data) return null

  return (
    <div style={{ marginTop: 40 }}>
      <h3>My impact</h3>

      {role === 'donor' && (
        <>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <StatCard label="Meals donated" value={data.summary.meals_donated} />
            <StatCard label="Listings posted" value={data.summary.total_listings} />
            <StatCard label="Completed" value={data.summary.completed} />
            <StatCard label="Expired unclaimed" value={data.summary.expired} />
          </div>
          {data.by_category.length > 0 && (
            <>
              <h4>Meals by category</h4>
              <Bars rows={data.by_category} labelOf={(r) => r.category} valueOf={(r) => r.meals} />
            </>
          )}
          {data.by_day_of_week.length > 0 && (
            <>
              <h4>Meals posted by day of week</h4>
              <Bars rows={data.by_day_of_week} labelOf={(r) => days[r.day_of_week]} valueOf={(r) => r.meals} />
            </>
          )}
        </>
      )}

      {role === 'ngo' && (
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <StatCard label="Meals received" value={data.meals_received} />
          <StatCard label="Claims made" value={data.claims} />
          <StatCard label="Completed" value={data.completed} />
          <StatCard label="No-shows" value={data.no_shows} />
        </div>
      )}
    </div>
  )
}