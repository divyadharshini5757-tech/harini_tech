import { useEffect, useState } from 'react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000'

function fmt(value) {
  return new Date(value).toLocaleString()
}

const labels = {
  claimed: 'Waiting for the NGO to collect',
  picked_up: 'Collected by NGO, please confirm',
  completed: 'Completed',
  no_show: 'No-show',
}

export default function DonorPickups({ onLogout, onChanged }) {
  const [pickups, setPickups] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const token = localStorage.getItem('token')
  const authHeader = { Authorization: `Bearer ${token}` }

  async function load() {
    setLoading(true)
    try {
      const res = await fetch(`${API}/api/pickups/incoming`, { headers: authHeader })
      if (res.status === 401) {
        onLogout()
        return
      }
      const data = await res.json()
      if (!res.ok) {
        setError(data.message || 'Could not load pickups')
        return
      }
      setPickups(data)
    } catch {
      setError('Cannot reach the server.')
    } finally {
      setLoading(false)
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [])

  async function confirm(id) {
    setError('')
    try {
      const res = await fetch(`${API}/api/pickups/${id}/complete`, {
        method: 'PATCH',
        headers: authHeader,
      })
      if (res.status === 401) {
        onLogout()
        return
      }
      const data = await res.json()
      if (!res.ok) {
        setError(data.message || 'Could not confirm the handover')
        return
      }
      load()
      if (onChanged) onChanged()
    } catch {
      setError('Cannot reach the server.')
    }
  }

  const cell = { border: '1px solid #ccc', padding: '6px 10px', textAlign: 'left' }

  return (
    <div style={{ marginTop: 40 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3>Incoming pickups</h3>
        <button onClick={load}>Refresh</button>
      </div>

      {error && <p style={{ color: 'crimson' }}>{error}</p>}
      {loading && <p>Loading...</p>}
      {!loading && pickups.length === 0 && <p>No NGO has claimed your food yet.</p>}

      {pickups.length > 0 && (
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead>
            <tr>
              <th style={cell}>Food</th>
              <th style={cell}>Qty</th>
              <th style={cell}>NGO</th>
              <th style={cell}>Scheduled</th>
              <th style={cell}>Status</th>
              <th style={cell}>Action</th>
            </tr>
          </thead>
          <tbody>
            {pickups.map((p) => (
              <tr key={p.id}>
                <td style={cell}>{p.title}</td>
                <td style={cell}>{p.quantity} {p.unit}</td>
                <td style={cell}>{p.org_name}<br /><small>{p.phone}</small></td>
                <td style={cell}>{fmt(p.scheduled_time)}</td>
                <td style={cell}>{labels[p.status] || p.status}</td>
                <td style={cell}>
                  {p.status === 'picked_up' && (
                    <button onClick={() => confirm(p.id)}>Confirm handover</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}