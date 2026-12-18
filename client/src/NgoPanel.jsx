import { useEffect, useState } from 'react'
import NgoPickups from './NgoPickups'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000'

function fmt(value) {
  return new Date(value).toLocaleString()
}

export default function NgoPanel({ onLogout }) {
  const [listings, setListings] = useState([])
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)

  const token = localStorage.getItem('token')
  const authHeader = { Authorization: `Bearer ${token}` }

  async function loadAvailable() {
    setLoading(true)
    try {
      const res = await fetch(`${API}/api/listings/available`, { headers: authHeader })
      if (res.status === 401) {
        onLogout()
        return
      }
      const data = await res.json()
      if (!res.ok) {
        setError(data.message || 'Could not load listings')
        setListings([])
        return
      }
      setError('')
      setListings(data)
    } catch {
      setError('Cannot reach the server. Is the backend running on port 5000?')
    } finally {
      setLoading(false)
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadAvailable() }, [])

  async function claim(id) {
    setError('')
    setSuccess('')
    try {
      const res = await fetch(`${API}/api/listings/${id}/claim`, {
        method: 'POST',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
      if (res.status === 401) {
        onLogout()
        return
      }
      const data = await res.json()
      if (!res.ok) {
        setError(data.message || 'Could not claim this listing')
        loadAvailable()
        return
      }
      setSuccess(`Claimed. Pickup scheduled for ${fmt(data.scheduled_time)}`)
      setReloadKey((k) => k + 1)
      loadAvailable()
    } catch {
      setError('Cannot reach the server.')
    }
  }

  const cell = { border: '1px solid #ccc', padding: '6px 10px', textAlign: 'left' }

  return (
    <div style={{ maxWidth: 1000, margin: '40px auto', fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>NGO: Available Surplus Food</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={loadAvailable}>Refresh</button>
          <button onClick={onLogout}>Log out</button>
        </div>
      </div>

      <p style={{ color: '#555' }}>
        Listings are ranked best first, based on how soon the food expires, how far away it is,
        and your capacity. Listings you can't reach before they expire are hidden.
      </p>

      {error && <p style={{ color: 'crimson' }}>{error}</p>}
      {success && <p style={{ color: 'green' }}>{success}</p>}
      {loading && <p>Loading...</p>}
      {!loading && !error && listings.length === 0 && <p>No collectable listings right now.</p>}

      {listings.length > 0 && (
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead>
            <tr>
              <th style={cell}>Food</th>
              <th style={cell}>Qty</th>
              <th style={cell}>Donor</th>
              <th style={cell}>Distance</th>
              <th style={cell}>Time left</th>
              <th style={cell}>Pickup window</th>
              <th style={cell}>Score</th>
              <th style={cell}>Action</th>
            </tr>
          </thead>
          <tbody>
            {listings.map((l) => (
              <tr key={l.id}>
                <td style={cell}>{l.title}</td>
                <td style={cell}>{l.quantity} {l.unit}</td>
                <td style={cell}>{l.donor}<br /><small>{l.address}</small></td>
                <td style={cell}>{l.distance_km} km<br /><small>~{l.travel_minutes} min</small></td>
                <td style={cell}>{l.hours_left} h</td>
                <td style={cell}>{fmt(l.pickup_start)}<br />to {fmt(l.pickup_end)}</td>
                <td style={cell}>{l.score}</td>
                <td style={cell}>
                  <button onClick={() => claim(l.id)}>Claim</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <NgoPickups onLogout={onLogout} reloadKey={reloadKey} />
    </div>
  )
}