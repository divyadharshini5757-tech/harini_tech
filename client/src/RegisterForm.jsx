import { useState } from 'react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000'

const empty = {
  name: '', email: '', password: '', role: 'diner',
  business_name: '', business_type: '',
  org_name: '', registration_no: '',
  address: '', latitude: '', longitude: '', phone: '',
}

export default function RegisterForm({ onBack }) {
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  function update(field, value) {
    setForm({ ...form, [field]: value })
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setError('Location is not supported in this browser')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        setForm((f) => ({
          ...f,
          latitude: pos.coords.latitude.toFixed(5),
          longitude: pos.coords.longitude.toFixed(5),
        })),
      () => setError('Could not get your location. Type the coordinates instead.')
    )
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setMessage('')

    const body = {
      name: form.name,
      email: form.email,
      password: form.password,
      role: form.role,
    }

    if (form.role !== 'diner') {
      if (form.latitude === '' || form.longitude === '') {
        setError('Location is required so food can be matched by distance')
        return
      }
      body.address = form.address
      body.latitude = Number(form.latitude)
      body.longitude = Number(form.longitude)
      body.phone = form.phone
    }
    if (form.role === 'donor') {
      body.business_name = form.business_name
      body.business_type = form.business_type
    }
    if (form.role === 'ngo') {
      body.org_name = form.org_name
      body.registration_no = form.registration_no
    }

    try {
      const res = await fetch(`${API}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.message || 'Registration failed')
        return
      }
      setForm(empty)
      setMessage(
        form.role === 'ngo'
          ? 'Registered. An admin must approve your NGO before you can see listings. You can log in now.'
          : 'Registered. You can log in now.'
      )
    } catch {
      setError('Cannot reach the server. Is the backend running on port 5000?')
    }
  }

  const field = { display: 'grid', gap: 4 }

  return (
    <form
      onSubmit={handleSubmit}
      style={{ maxWidth: 400, margin: '40px auto', fontFamily: 'sans-serif', display: 'grid', gap: 12 }}
    >
      <h2>Create an account</h2>

      <label style={field}>
        I am a
        <select value={form.role} onChange={(e) => update('role', e.target.value)}>
          <option value="diner">Diner</option>
          <option value="donor">Food donor (restaurant, bakery, store)</option>
          <option value="ngo">NGO / community organisation</option>
        </select>
      </label>

      <label style={field}>
        Your name
        <input value={form.name} onChange={(e) => update('name', e.target.value)} required />
      </label>
      <label style={field}>
        Email
        <input type="email" value={form.email} onChange={(e) => update('email', e.target.value)} required />
      </label>
      <label style={field}>
        Password
        <input type="password" value={form.password} onChange={(e) => update('password', e.target.value)} required />
      </label>

      {form.role === 'donor' && (
        <>
          <label style={field}>
            Business name
            <input value={form.business_name} onChange={(e) => update('business_name', e.target.value)} required />
          </label>
          <label style={field}>
            Business type
            <input
              placeholder="e.g. bakery, restaurant"
              value={form.business_type}
              onChange={(e) => update('business_type', e.target.value)}
            />
          </label>
        </>
      )}

      {form.role === 'ngo' && (
        <>
          <label style={field}>
            Organisation name
            <input value={form.org_name} onChange={(e) => update('org_name', e.target.value)} required />
          </label>
          <label style={field}>
            Registration number
            <input value={form.registration_no} onChange={(e) => update('registration_no', e.target.value)} required />
          </label>
        </>
      )}

      {form.role !== 'diner' && (
        <>
          <label style={field}>
            Address
            <input value={form.address} onChange={(e) => update('address', e.target.value)} required />
          </label>
          <label style={field}>
            Phone
            <input value={form.phone} onChange={(e) => update('phone', e.target.value)} required />
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <label style={{ ...field, flex: 1 }}>
              Latitude
              <input type="number" step="any" value={form.latitude} onChange={(e) => update('latitude', e.target.value)} />
            </label>
            <label style={{ ...field, flex: 1 }}>
              Longitude
              <input type="number" step="any" value={form.longitude} onChange={(e) => update('longitude', e.target.value)} />
            </label>
          </div>
          <button type="button" onClick={useMyLocation}>Use my current location</button>
        </>
      )}

      <button type="submit">Register</button>
      {error && <p style={{ color: 'crimson' }}>{error}</p>}
      {message && <p style={{ color: 'green' }}>{message}</p>}
      <button type="button" onClick={onBack}>Back to login</button>
    </form>
  )
}