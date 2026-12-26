const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { strictLimiter } = require('../middleware/rateLimiter');
const { fetchWithTimeout } = require('../utils/httpClient');
const githubTokenStore = require('../services/githubTokenStore');
const env = require('../config/env');
const logger = require('../config/logger');

const router = express.Router();

// Dedicated gateway router for PatchLine Codebase Intelligence (`/api/codebase/*`).
// Authenticates the user, forwards to `ai-storage-service/api/codebase/*`,
// and attaches the user's decrypted GitHub OAuth token when connecting/re-indexing
// GitHub repositories so private repos can be ingested securely.
router.use(requireAuth, strictLimiter);

async function forwardCodebaseRequest(req, res) {
  try {
    const url = `${env.aiStorageServiceUrl}${req.originalUrl}`;
    const headers = {
      'x-internal-service-token': env.internalServiceToken,
      'x-request-id': req.id,
    };

    if (req.headers['content-type']) {
      headers['content-type'] = req.headers['content-type'];
    }

    const authHeader = req.headers.authorization || (req.accessToken ? `Bearer ${req.accessToken}` : '');
    if (authHeader) {
      headers.authorization = authHeader;
    }

    // Attach user's GitHub token for repo creation or re-indexing
    if (req.method === 'POST' && (req.path === '/repositories' || req.path.endsWith('/index'))) {
      try {
        const ghConn = await githubTokenStore.getConnection(req.user.id);
        if (ghConn && ghConn.accessToken) {
          headers['x-github-token'] = ghConn.accessToken;
        }
      } catch (err) {
        logger.debug({ err }, 'No GitHub token attached for codebase request');
      }
    }

    let body;
    const contentType = req.headers['content-type'] || '';
    if (['GET', 'HEAD'].includes(req.method)) {
      body = undefined;
    } else if (contentType.includes('application/json')) {
      body = JSON.stringify(req.body);
    } else {
      // Stream multipart ZIP uploads directly without JSON buffering
      body = req;
    }

    const timeoutMs = req.path.includes('/chat') || req.path.includes('/upload')
      ? Math.max(env.timeouts.proxy, 120000)
      : env.timeouts.proxy;

    const fetchOptions = {
      method: req.method,
      headers,
      body,
      timeoutMs,
    };
    if (body === req) {
      fetchOptions.duplex = 'half';
    }

    const response = await fetchWithTimeout(url, fetchOptions);
    const resContentType = response.headers.get('content-type') || '';
    const status = response.status;
    if (resContentType.includes('application/json')) {
      const data = await response.json();
      return res.status(status).json(data);
    }
    const text = await response.text();
    return res.status(status).send(text);
  } catch (err) {
    logger.error({ err }, 'codebase gateway proxy failed');
    return res.status(502).json({
      error: {
        message: 'Codebase Intelligence service unavailable',
        code: 'UPSTREAM_UNAVAILABLE',
        requestId: req.id,
      },
    });
  }
}

router.use(forwardCodebaseRequest);

module.exports = router;
