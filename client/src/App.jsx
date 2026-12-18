import { useState } from 'react'
import AdminPanel from './AdminPanel'
import DonorPanel from './DonorPanel'
import NgoPanel from './NgoPanel'
import RegisterForm from './RegisterForm'
import ImpactCards from './ImpactCards'
import DiscoverPage from './DiscoverPage'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000'

// Reads the role out of the login token
function decodeToken(token) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(payload))
  } catch {
    return null
  }
}

export default function App() {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [user, setUser] = useState(() => {
    const t = localStorage.getItem('token')
    return t ? decodeToken(t) : null
  })

  async function handleLogin(e) {
    e.preventDefault()
    setError('')
    try {
      const res = await fetch(`${API}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.message || 'Login failed')
        return
      }
      localStorage.setItem('token', data.token)
      setUser(decodeToken(data.token))
      setPassword('')
    } catch {
      setError('Cannot reach the server. Is the backend running on port 5000?')
    }
  }

  function handleLogout() {
    localStorage.removeItem('token')
    setUser(null)
    setMode('login')
  }

  if (user) {
    if (user.role === 'admin') return <AdminPanel onLogout={handleLogout} />
    if (user.role === 'donor') return <DonorPanel onLogout={handleLogout} />
    if (user.role === 'ngo') return <NgoPanel onLogout={handleLogout} />
    return <DiscoverPage onLogout={handleLogout} />
  }

  if (mode === 'register') {
    return <RegisterForm onBack={() => setMode('login')} />
  }

  if (mode === 'discover') {
    return <DiscoverPage onBack={() => setMode('login')} />
  }

  return (
    <>
      <form
        onSubmit={handleLogin}
        style={{ maxWidth: 360, margin: '60px auto 0', fontFamily: 'sans-serif', display: 'grid', gap: 12 }}
      >
        <h2>TECHFOOD Login</h2>
        <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <button type="submit">Log in</button>
        {error && <p style={{ color: 'crimson' }}>{error}</p>}
        <button type="button" onClick={() => setMode('register')}>Create an account</button>
        <button type="button" onClick={() => setMode('discover')}>Discover Food by Mood</button>
      </form>
      <ImpactCards />
    </>
  )
}