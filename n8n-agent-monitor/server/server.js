const express = require('express');
const cors = require('cors');
const axios = require('axios');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const N8N_HOST = process.env.N8N_HOST || 'http://localhost:5678';
const N8N_API_KEY = process.env.N8N_API_KEY || '';

// Memory store for live telemetry (In production, replace with ClickHouse/Postgres)
let liveTelemetry = [];

// 1. OTLP Trace Ingestion Endpoint (Receives real-time data from n8n OTel Exporter)
app.post('/v1/traces', (req, res) => {
  const traceData = req.body;

  // Transform OTel span into readable agent telemetry
  if (traceData && traceData.resourceSpans) {
    traceData.resourceSpans.forEach(resource => {
      resource.scopeSpans.forEach(scope => {
        scope.spans.forEach(span => {
          liveTelemetry.unshift({
            traceId: span.traceId,
            name: span.name,
            startTime: new Date(span.startTimeUnixNano / 1000000).toISOString(),
            durationMs: (span.endTimeUnixNano - span.startTimeUnixNano) / 1000000,
            status: span.status || 'OK'
          });
        });
      });
    });
  }

  // Keep telemetry list bounded
  if (liveTelemetry.length > 100) liveTelemetry = liveTelemetry.slice(0, 100);
  res.status(200).send({ status: 'success' });
});

// 2. n8n API Proxy - Get Workflows & Executions
app.get('/api/n8n/workflows', async (req, res) => {
  try {
    const response = await axios.get(`${N8N_HOST}/api/v1/workflows`, {
      headers: { 'X-N8N-API-KEY': N8N_API_KEY }
    });
    res.json(response.data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to connect to n8n API', details: err.message });
  }
});

// 3. API Route for Dashboard telemetry metrics
app.get('/api/telemetry', (req, res) => {
  res.json({ metrics: liveTelemetry });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`[n8n Fleet Monitor Server] running on port ${PORT}`);
});