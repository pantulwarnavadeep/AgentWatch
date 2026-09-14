const express = require('express');
const cors = require('cors');
require('dotenv').config();

const { processSpanForCircuitBreaker } = require('./circuitBreaker');
const replayRoutes = require('./replayService');

const app = express();
app.use(cors());
app.use(express.json());

// Register Replay Engine Route
app.use(replayRoutes);

// OTLP Telemetry Receiver Endpoint
app.post('/v1/traces', (req, res) => {
  const traceData = req.body;

  if (traceData && traceData.resourceSpans) {
    traceData.resourceSpans.forEach(resource => {
      resource.scopeSpans.forEach(scope => {
        scope.spans.forEach(async (span) => {
          // Pass trace span to circuit breaker logic asynchronously
          await processSpanForCircuitBreaker(span);
        });
      });
    });
  }

  res.status(200).send({ status: 'success' });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`[n8n Agent Guard Backend] active on port ${PORT}`);
});