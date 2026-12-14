import express from 'express';
import axios from 'axios';
import { asyncRoute } from '../../lib/asyncRoute.js';
import { normalizeZodiacSign } from '../../lib/horoscope.js';
import { InflightRequests } from '../../lib/inflightRequests.js';
import { ProviderCooldown, shouldCooldownOnError } from '../../lib/providerCooldown.js';
import { createRateLimitMiddleware } from '../../lib/rateLimit.js';
import { TimedCache } from '../../lib/timedCache.js';

const router = express.Router();

// Readings change once a day, so an hour-old copy is fine and twelve signs cost twelve calls an hour.
const readings = new TimedCache<unknown>(60 * 60 * 1000, 12);
const pending = new InflightRequests<unknown>();
// After a failure, wait before asking again, so an outage does not cost one call per visit.
const outage = new ProviderCooldown(30 * 1000, 5 * 60 * 1000);

router.use(
  createRateLimitMiddleware({
    windowMs: 10 * 60 * 1000,
    max: 60,
    message: 'Too many horoscope requests. Please wait a few minutes and try again.',
  })
);

router.get('/', asyncRoute(async (req, res) => {
  let zodiacSign: string;
  try {
    zodiacSign = normalizeZodiacSign(req.query.zodiacSign);
  } catch (error) {
    return res.status(400).json({
      error: error instanceof Error ? error.message : 'Please provide a valid zodiac sign.',
    });
  }

  const saved = readings.get(zodiacSign);
  if (saved !== undefined) return res.json(saved);

  const apiKey = process.env.API_NINJAS_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: 'Horoscope service is not configured.' });
  }

  if (outage.isOpen()) return res.status(502).json({ error: 'Failed to fetch horoscope.' });

  try {
    const reading = await pending.run(zodiacSign, async () => {
      const response = await axios.get('https://api.api-ninjas.com/v1/horoscope', {
        params: { zodiac: zodiacSign },
        headers: { 'X-Api-Key': apiKey },
        timeout: 8000,
      }).catch((error) => {
        if (shouldCooldownOnError(error)) outage.recordFailure();
        throw error;
      });
      outage.recordSuccess();
      if (typeof response.data?.horoscope === 'string' && response.data.horoscope.trim()) {
        readings.set(zodiacSign, response.data);
      }
      return response.data as unknown;
    });

    return res.json(reading);
  } catch (error: any) {
    console.error('Horoscope API request failed:', error?.response?.status || error?.code || 'unknown error');
    return res.status(502).json({ error: 'Failed to fetch horoscope.' });
  }
}));

export default router;
