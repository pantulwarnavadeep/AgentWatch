const axios = require('axios');

// In-memory window tracking: executionId -> array of recent span action hashes
const executionTracker = new Map();

// Configuration Thresholds
const MAX_REPEAT_THRESHOLD = 3; // Kill if same tool is called 3 consecutive times with near-identical payloads
const N8N_HOST = process.env.N8N_HOST || 'http://localhost:5678';
const N8N_API_KEY = process.env.N8N_API_KEY || '';

/**
 * Evaluates an incoming OpenTelemetry span for infinite loop behavior.
 * @param {Object} span - OpenTelemetry trace span from n8n
 */
async function processSpanForCircuitBreaker(span) {
  const executionId = span.attributes?.['n8n.execution.id'];
  const nodeType = span.attributes?.['n8n.node.type'] || span.name;
  const toolInputs = span.attributes?.['n8n.node.inputs'] || '';

  if (!executionId) return;

  // Create a fingerprint of the current action
  const actionSignature = `${nodeType}:${JSON.stringify(toolInputs)}`;

  if (!executionTracker.has(executionId)) {
    executionTracker.set(executionId, []);
  }

  const history = executionTracker.get(executionId);
  history.push(actionSignature);

  // Maintain sliding window of last 10 steps
  if (history.length > 10) history.shift();

  // Count consecutive identical actions at the end of the history array
  let consecutiveCount = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i] === actionSignature) {
      consecutiveCount++;
    } else {
      break;
    }
  }

  // Trigger Kill Switch if threshold is exceeded
  if (consecutiveCount >= MAX_REPEAT_THRESHOLD) {
    console.warn(`[CIRCUIT BREAKER] Loop detected on execution ${executionId}! Triggering kill switch...`);
    await killExecution(executionId);
    executionTracker.delete(executionId); // Clean up memory tracker
  }
}

/**
 * Triggers n8n cancellation endpoint to stop the execution.
 */
async function killExecution(executionId) {
  try {
    // n8n cancellation endpoint
    const response = await axios.post(
      `${N8N_HOST}/api/v1/executions/${executionId}/cancel`,
      {},
      { headers: { 'X-N8N-API-KEY': N8N_API_KEY } }
    );
    console.log(`[CIRCUIT BREAKER] Successfully killed execution: ${executionId}`, response.data);
  } catch (err) {
    console.error(`[CIRCUIT BREAKER] Failed to terminate execution ${executionId}:`, err.message);
  }
}

module.exports = { processSpanForCircuitBreaker };