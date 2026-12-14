import { useEffect, useState } from 'react'
import DonorPickups from './DonorPickups'
import MyStats from './MyStats'

const API = 'http://localhost:5000'

const emptyForm = {
  title: '',
  category: '',
  quantity: '',
  unit: 'meals',
  expiry_time: '',
  pickup_start: '',
  pickup_end: '',
}

function fmt(value) {
  return new Date(value).toLocaleString()
}

export default function DonorPanel({ onLogout }) {
  const [form, setForm] = useState(emptyForm)
  const [listings, setListings] = useState([])
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(true)

  const token = localStorage.getItem('token')
  const authHeader = { Authorization: `Bearer ${token}` }

  function update(field, value) {
    setForm({ ...form, [field]: value })
  }

  async function loadMine() {
    setLoading(true)
    try {
      const res = await fetch(`${API}/api/listings/mine`, { headers: authHeader })
      if (res.status === 401) {
        onLogout()
        return
      }
      const data = await res.json()
      if (!res.ok) {
        setError(data.message || 'Could not load your listings')
        return
      }
      setListings(data)
    } catch {
      setError('Cannot reach the server. Is the backend running on port 5000?')
    } finally {
      setLoading(false)
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadMine() }, [])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSuccess('')

    const expiry = new Date(form.expiry_time)
    const start = new Date(form.pickup_start)
    const end = new Date(form.pickup_end)

    if (expiry <= new Date()) return setError('Expiry time must be in the future')
    if (end <= start) return setError('Pickup end must be after pickup start')
    if (end > expiry) return setError('Pickup window must end before the food expires')

    try {
      const res = await fetch(`${API}/api/listings`, {
        method: 'POST',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: form.title,
          category: form.category || undefined,
          quantity: Number(form.quantity),
          unit: form.unit || undefined,
          expiry_time: expiry.toISOString(),
          pickup_start: start.toISOString(),
          pickup_end: end.toISOString(),
        }),
      })
      if (res.status === 401) {
        onLogout()
        return
      }
      const data = await res.json()
      if (!res.ok) {
        setError(data.message || 'Could not post the listing')
        return
      }
      setSuccess('Listing posted')
      setForm(emptyForm)
      loadMine()
    } catch {
      setError('Cannot reach the server.')
    }
  }

  const cell = { border: '1px solid #ccc', padding: '6px 10px', textAlign: 'left' }
  const field = { display: 'grid', gap: 4 }

  return (
    <div style={{ maxWidth: 900, margin: '40px auto', fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Donor: Post Surplus Food</h2>