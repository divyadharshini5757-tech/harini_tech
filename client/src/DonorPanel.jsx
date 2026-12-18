import { useEffect, useState } from 'react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const emptyForm = {
  title: '',
  category: 'cooked',
  quantity: '',
  unit: 'meals',
  expiry_time: '',
  pickup_start: '',
  pickup_end: '',
};

const fmt = (d) => (d ? new Date(d).toLocaleString() : '-');

export default function DonorPanel({ token: tokenProp }) {
  const token = tokenProp || localStorage.getItem('token');
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  const [form, setForm] = useState(emptyForm);
  const [listings, setListings] = useState([]);
  const [pickups, setPickups] = useState([]);
  const [msg, setMsg] = useState('');

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const load = async () => {
    try {
      const [l, p] = await Promise.all([
        fetch(`${API}/api/listings/mine`, { headers }),
        fetch(`${API}/api/pickups/incoming`, { headers }),
      ]);
      if (l.ok) setListings(await l.json());
      if (p.ok) setPickups(await p.json());
    } catch (err) {
      setMsg('Could not load data. Is the server running?');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createListing = async () => {
    setMsg('');
    if (!form.title || !form.quantity || !form.expiry_time || !form.pickup_start || !form.pickup_end) {
      setMsg('Please fill in all fields');
      return;
    }
    try {
      const res = await fetch(`${API}/api/listings`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...form,
          quantity: Number(form.quantity),
          expiry_time: new Date(form.expiry_time).toISOString(),
          pickup_start: new Date(form.pickup_start).toISOString(),
          pickup_end: new Date(form.pickup_end).toISOString(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.message || 'Could not create listing');
        return;
      }
      setMsg('Listing created successfully');
      setForm(emptyForm);
      load();
    } catch (err) {
      setMsg('Server not reachable');
    }
  };

  const completePickup = async (id) => {
    try {
      const res = await fetch(`${API}/api/pickups/${id}/complete`, { method: 'PATCH', headers });
      const data = await res.json();
      setMsg(data.message || 'Updated');
      load();
    } catch (err) {
      setMsg('Server not reachable');
    }
  };

  const box = { border: '1px solid #ccc', borderRadius: 8, padding: 16, marginBottom: 20 };
  const input = { display: 'block', marginBottom: 8, padding: 6, width: 280 };

  return (
    <div style={{ padding: 20 }}>
      <h2>Donor: Post Surplus Food</h2>

      {msg && <p><b>{msg}</b></p>}

      <div style={box}>
        <input style={input} name="title" placeholder="Food title (e.g. Fresh bread)" value={form.title} onChange={handleChange} />
        <select style={input} name="category" value={form.category} onChange={handleChange}>
          <option value="cooked">Cooked food</option>
          <option value="bakery">Bakery</option>
          <option value="produce">Produce</option>
          <option value="packaged">Packaged</option>
        </select>
        <input style={input} name="quantity" type="number" placeholder="Quantity (meals)" value={form.quantity} onChange={handleChange} />
        <label>Food expires at</label>
        <input style={input} name="expiry_time" type="datetime-local" value={form.expiry_time} onChange={handleChange} />
        <label>Pickup window starts</label>
        <input style={input} name="pickup_start" type="datetime-local" value={form.pickup_start} onChange={handleChange} />
        <label>Pickup window ends</label>
        <input style={input} name="pickup_end" type="datetime-local" value={form.pickup_end} onChange={handleChange} />
        <button onClick={createListing}>Post listing</button>
      </div>

      <h3>My listings</h3>
      {listings.length === 0 ? (
        <p>No listings yet.</p>
      ) : (
        <table border="1" cellPadding="6" style={{ borderCollapse: 'collapse', marginBottom: 20 }}>
          <thead>
            <tr>
              <th>ID</th>
              <th>Title</th>
              <th>Qty</th>
              <th>Expires</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {listings.map((l) => (
              <tr key={l.id}>
                <td>{l.id}</td>
                <td>{l.title}</td>
                <td>{l.quantity}</td>
                <td>{fmt(l.expiry_time)}</td>
                <td>{l.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h3>Pickups on my listings</h3>
      {pickups.length === 0 ? (
        <p>No pickups yet.</p>
      ) : (
        <table border="1" cellPadding="6" style={{ borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th>Pickup</th>
              <th>Food</th>
              <th>NGO</th>
              <th>Scheduled</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {pickups.map((p) => (
              <tr key={p.id}>
                <td>{p.id}</td>
                <td>{p.title} ({p.quantity})</td>
                <td>{p.org_name}</td>
                <td>{fmt(p.scheduled_time)}</td>
                <td>{p.status}</td>
                <td>
                  {p.status === 'picked_up' ? (
                    <button onClick={() => completePickup(p.id)}>Confirm handover</button>
                  ) : (
                    '-'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}