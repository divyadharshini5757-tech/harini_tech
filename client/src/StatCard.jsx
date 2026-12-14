export default function StatCard({ label, value, note }) {
  return (
    <div style={{ border: '1px solid #ccc', borderRadius: 8, padding: '12px 16px', minWidth: 150 }}>
      <div style={{ fontSize: 24, fontWeight: 'bold' }}>{value}</div>
      <div>{label}</div>
      {note && <small style={{ color: '#777' }}>{note}</small>}
    </div>
  )
}