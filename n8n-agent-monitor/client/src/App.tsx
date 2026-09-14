import React, { useEffect, useState } from 'react';
import { Activity, ShieldAlert, Cpu, CheckCircle } from 'lucide-react';
import axios from 'axios';

interface TelemetrySpan {
  traceId: string;
  name: string;
  startTime: string;
  durationMs: number;
  status: string;
}

export default function App() {
  const [telemetry, setTelemetry] = useState<TelemetrySpan[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchMetrics = async () => {
    try {
      const res = await axios.get('http://localhost:4000/api/telemetry');
      setTelemetry(res.data.metrics || []);
    } catch (err) {
      console.error('Failed to pull metrics', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
    const interval = setInterval(fetchMetrics, 3000); // Live poll every 3s
    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{ padding: '32px', fontFamily: 'sans-serif', backgroundColor: '#0f172a', color: '#f8fafc', minHeight: '100vh' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: '12px', borderBottom: '1px solid #334155', paddingBottom: '16px' }}>
        <Activity size={32} color="#60a5fa" />
        <h1>n8n Agent Fleet Telemetry & Debug Console</h1>
      </header>

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', margin: '24px 0' }}>
        <div style={{ background: '#1e293b', padding: '16px', borderRadius: '8px' }}>
          <h3><Cpu size={18} /> Active Spans</h3>
          <p style={{ fontSize: '24px', fontWeight: 'bold' }}>{telemetry.length}</p>
        </div>
        <div style={{ background: '#1e293b', padding: '16px', borderRadius: '8px' }}>
          <h3><ShieldAlert size={18} color="#ef4444" /> Agent Errors</h3>
          <p style={{ fontSize: '24px', fontWeight: 'bold' }}>
            {telemetry.filter(t => t.status === 'ERROR').length}
          </p>
        </div>
        <div style={{ background: '#1e293b', padding: '16px', borderRadius: '8px' }}>
          <h3><CheckCircle size={18} color="#22c55e" /> Successful Runs</h3>
          <p style={{ fontSize: '24px', fontWeight: 'bold' }}>
            {telemetry.filter(t => t.status === 'OK').length}
          </p>
        </div>
      </section>

      <h2>Live Execution Spans</h2>
      {loading ? (
        <p>Loading agent traces...</p>
      ) : (
        <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse', background: '#1e293b', borderRadius: '8px' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #334155', padding: '12px' }}>
              <th style={{ padding: '12px' }}>Trace ID</th>
              <th>Node / Action Name</th>
              <th>Start Time</th>
              <th>Duration (ms)</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {telemetry.map((span, idx) => (
              <tr key={idx} style={{ borderBottom: '1px solid #334155' }}>
                <td style={{ padding: '12px', fontFamily: 'monospace' }}>{span.traceId.slice(0, 8)}...</td>
                <td>{span.name}</td>
                <td>{new Date(span.startTime).toLocaleTimeString()}</td>
                <td>{span.durationMs.toFixed(2)} ms</td>
                <td style={{ color: span.status === 'OK' ? '#22c55e' : '#ef4444' }}>{span.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}