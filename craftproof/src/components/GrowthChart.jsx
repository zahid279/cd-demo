export default function GrowthChart({ points = [], height = 140 }) {
  if (!points.length) {
    return <div className="xs muted">Complete assessments to track growth over time.</div>;
  }
  const w = 520;
  const pad = 26;
  const plotW = w - pad * 2;
  const plotH = height - pad * 2;
  const pts = points.map((p, i) => {
    const x = points.length === 1 ? pad + plotW / 2 : pad + (i / (points.length - 1)) * plotW;
    const y = pad + plotH - (Math.max(0, Math.min(100, Number(p.score))) / 100) * plotH;
    return { x, y, label: String(p.label || ''), score: p.score };
  });
  const poly = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const area = `${pts[0].x.toFixed(1)},${height - pad} ${poly} ${pts[pts.length - 1].x.toFixed(1)},${height - pad}`;

  return (
    <svg viewBox={`0 0 ${w} ${height}`} style={{ width: '100%', height: `${height}px`, display: 'block' }}>
      <line x1={pad} y1={pad} x2={w - pad} y2={pad} stroke="var(--border)" strokeDasharray="3 3" />
      <line x1={pad} y1={pad + plotH / 2} x2={w - pad} y2={pad + plotH / 2} stroke="var(--border)" strokeDasharray="3 3" />
      <line x1={pad} y1={height - pad} x2={w - pad} y2={height - pad} stroke="var(--border)" />
      <polygon points={area} fill="rgba(79,70,229,0.12)" />
      <polyline points={poly} fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {pts.map((p, idx) => (
        <g key={idx}>
          <circle cx={p.x} cy={p.y} r="4" fill="var(--primary)" />
          <text x={p.x} y={p.y - 8} textAnchor="middle" fontSize="10" fontWeight="700" fill="currentColor">{p.score}</text>
          <text x={p.x} y={height - 8} textAnchor="middle" fontSize="9" fill="var(--text-muted)">{p.label}</text>
        </g>
      ))}
    </svg>
  );
}
