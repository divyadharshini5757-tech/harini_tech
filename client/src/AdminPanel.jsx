import { useEffect, useState } from 'react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000'

export default function AdminPanel({ onLogout }) {
  const [ngos, setNgos] = useState([])
  const [filter, setFilter] = useState('pending')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const token = localStorage.getItem('token')
  const headers = { Authorization: `Bearer ${token}` }

  async function loadNgos() {
    setLoading(true)
    setError('')
    try {
      const query = filter === 'all' ? '' : `?status=${filter}`
      const res = await fetch(`${API}/api/admin/ngos${query}`, { headers })
      if (res.status === 401) {
        onLogout()
        return
      }
      const data = await res.json()
      if (!res.ok) {
        setError(data.message || 'Could not load NGOs')
        return
      }
      setNgos(data)
    } catch {
      setError('Cannot reach the server. Is the backend running on port 5000?')
    } finally {
      setLoading(false)
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadNgos() }, [filter])

  async function act(id, action) {
    setError('')
    try {
      const res = await fetch(`${API}/api/admin/ngos/${id}/${action}`, {
        method: 'PATCH',
        headers,
      })
      if (res.status === 401) {
        onLogout()
        return
      }
      if (!res.ok) {
        const data = await res.json()
        setError(data.message || 'Action failed')
        return
      }
      loadNgos()
    } catch {
      setError('Cannot reach the server.')
    }
  }

  const cell = { border: '1px solid #ccc', padding: '6px 10px', textAlign: 'left' }

  return (
    <div style={{ maxWidth: 900, margin: '40px auto', fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>NGO Verification (Admin)</h2>
        <button onClick={onLogout}>Log out</button>
      </div>

      <div style={{ display: 'flex', gap: 8, margin: '12px 0' }}>
        {['pending', 'verified', 'all'].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            style={{ fontWeight: filter === f ? 'bold' : 'normal' }}
          >
            {f}
          </button>
        ))}
      </div>

      {error && <p style={{ color: 'crimson' }}>{error}</p>}
      {loading && <p>Loading...</p>}
      {!loading && ngos.length === 0 && <p>No NGOs in this list.</p>}

      {ngos.length > 0 && (
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead>
            <tr>
              <th style={cell}>Organisation</th>
              <th style={cell}>Email</th>
              <th style={cell}>Reg. no</th>
              <th style={cell}>Address</th>
              <th style={cell}>Phone</th>
              <th style={cell}>Status</th>
              <th style={cell}>Action</th>
            </tr>
          </thead>
          <tbody>
            {ngos.map((n) => (
              <tr key={n.id}>
                <td style={cell}>{n.org_name}</td>
                <td style={cell}>{n.email}</td>
                <td style={cell}>{n.registration_no}</td>
                <td style={cell}>{n.address}</td>
                <td style={cell}>{n.phone}</td>
                <td style={cell}>{n.verified ? 'Verified' : 'Pending'}</td>
                <td style={cell}>
                  {n.verified ? (
                    <button onClick={() => act(n.id, 'reject')}>Revoke</button>
                  ) : (
                    <button onClick={() => act(n.id, 'verify')}>Approve</button>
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