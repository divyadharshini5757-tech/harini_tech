import { useEffect, useState } from 'react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000'

export default function DiscoverPage({ onLogout, onBack }) {
  const [moods, setMoods] = useState([])
  const [selectedMood, setSelectedMood] = useState('')
  const [q, setQ] = useState('')
  const [veg, setVeg] = useState(false)
  const [maxPrice, setMaxPrice] = useState('')
  const [dishes, setDishes] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch(`${API}/api/discovery/moods`)
      .then((res) => res.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : data.moods || []
        setMoods(list)
      })
      .catch(() => {})
  }, [])

  async function searchDishes(overrides = {}) {
    setLoading(true)
    setError('')
    const moodVal = overrides.mood !== undefined ? overrides.mood : selectedMood
    const qVal = overrides.q !== undefined ? overrides.q : q
    const vegVal = overrides.veg !== undefined ? overrides.veg : veg
    const priceVal = overrides.maxPrice !== undefined ? overrides.maxPrice : maxPrice

    const params = new URLSearchParams()
    if (moodVal) params.append('mood', moodVal)
    if (qVal.trim()) params.append('q', qVal.trim())
    if (vegVal) params.append('veg', 'true')
    if (priceVal) params.append('maxPrice', priceVal)

    try {
      const res = await fetch(`${API}/api/discovery/search?${params.toString()}`)
      const data = await res.json()
      if (!res.ok) {
        setError(data.message || 'Search failed')
        setDishes([])
      } else {
        const list = Array.isArray(data) ? data : data.dishes || data.results || []
        setDishes(list)
      }
    } catch {
      setError('Cannot reach the server. Is the backend running on port 5000?')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    searchDishes()
  }, [])

  function handleMoodClick(mood) {
    const nextMood = selectedMood === mood ? '' : mood
    setSelectedMood(nextMood)
    searchDishes({ mood: nextMood })
  }

  function handleSubmit(e) {
    e.preventDefault()
    searchDishes()
  }

  return (
    <div style={{ maxWidth: 820, margin: '30px auto', padding: '0 16px', fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2 style={{ margin: 0 }}>TECHFOOD — Discover by Mood</h2>
        {onLogout && <button onClick={onLogout}>Log out</button>}
        {onBack && <button onClick={onBack}>Back to Login</button>}
      </div>

      {moods.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          {moods.map((m) => {
            const label = typeof m === 'string' ? m : m.mood || m.name
            const active = selectedMood === label
            return (
              <button
                key={label}
                type="button"
                onClick={() => handleMoodClick(label)}
                style={{
                  padding: '6px 12px',
                  borderRadius: 16,
                  border: '1px solid #ccc',
                  background: active ? '#111' : '#f5f5f5',
                  color: active ? '#fff' : '#111',
                  cursor: 'pointer',
                }}
              >
                {label}
              </button>
            )
          })}
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 20 }}>
        <input
          type="text"
          placeholder="Search dish or craving..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{ flex: '1 1 200px', padding: 8 }}
        />
        <input
          type="number"
          placeholder="Max price (₹)"
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          style={{ width: 130, padding: 8 }}
        />
        <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <input
            type="checkbox"
            checked={veg}
            onChange={(e) => {
              setVeg(e.target.checked)
              searchDishes({ veg: e.target.checked })
            }}
          />
          Veg only
        </label>
        <button type="submit" style={{ padding: '8px 16px', cursor: 'pointer' }}>
          Search
        </button>
      </form>

      {error && <p style={{ color: 'crimson' }}>{error}</p>}
      {loading && <p>Loading dishes...</p>}
      {!loading && !error && dishes.length === 0 && <p>No dishes found. Try clearing a filter.</p>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 14 }}>
        {dishes.map((dish, idx) => (
          <div
            key={dish.id || idx}
            style={{ border: '1px solid #ddd', borderRadius: 8, padding: 14, background: '#fff' }}
          >
            <h3 style={{ margin: '0 0 6px' }}>{dish.name || dish.title}</h3>
            {(dish.restaurant_name || dish.restaurant) && (
              <p style={{ margin: '0 0 6px', color: '#555', fontSize: 14 }}>
                {dish.restaurant_name || dish.restaurant}
              </p>
            )}
            <p style={{ margin: '0 0 8px', fontWeight: 'bold' }}>
              {dish.price !== undefined ? `₹${dish.price}` : ''}
              {dish.is_veg !== undefined ? (dish.is_veg ? ' • Veg' : ' • Non-Veg') : ''}
            </p>
            {Array.isArray(dish.mood_tags) && dish.mood_tags.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {dish.mood_tags.map((tag) => (
                  <span
                    key={tag}
                    style={{ fontSize: 12, background: '#eef', padding: '2px 8px', borderRadius: 10 }}
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}