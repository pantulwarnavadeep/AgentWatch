const express = require('express');
const axios = require('axios');
const router = express.Router();

const N8N_HOST = process.env.N8N_HOST || 'http://localhost:5678';
const N8N_API_KEY = process.env.N8N_API_KEY || '';

/**
 * Re-triggers a workflow starting from a specific target node with custom input payload.
 */
router.post('/api/replay', async (req, res) => {
  const { workflowId, targetNodeName, modifiedPayload } = req.body;

  if (!workflowId || !targetNodeName || !modifiedPayload) {
    return res.status(400).json({ error: 'Missing required parameters: workflowId, targetNodeName, or modifiedPayload.' });
  }

  try {
    // 1. Fetch current workflow structure
    const wfResponse = await axios.get(`${N8N_HOST}/api/v1/workflows/${workflowId}`, {
      headers: { 'X-N8N-API-KEY': N8N_API_KEY }
    });

    const workflowData = wfResponse.data;

    // 2. Dispatch a manual test execution payload with overridden pinData for the selected node
    const replayPayload = {
      workflowData: workflowData,
      runData: {
        [targetNodeName]: [
          [
            {
              json: modifiedPayload
            }
          ]
        ]
      },
      startNodes: [targetNodeName]
    };

    // 3. Post to n8n execution engine
    const executeResponse = await axios.post(
      `${N8N_HOST}/api/v1/workflows/${workflowId}/run`,
      replayPayload,
      { headers: { 'X-N8N-API-KEY': N8N_API_KEY } }
    );

    return res.status(200).json({
      message: 'Replay initiated successfully',
      newExecutionId: executeResponse.data.executionId || 'triggered'
    });

  } catch (err) {
    console.error('[REPLAY ERROR]', err.response?.data || err.message);
    return res.status(500).json({
      error: 'Failed to trigger node replay',
      details: err.response?.data || err.message
    });
  }
});

module.exports = router;