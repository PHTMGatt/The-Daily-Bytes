// First, because the files below read their settings while they load.
import 'dotenv/config';

import express from 'express';
import path from 'path';
import { connectMongo } from './config/mongo.js';
import apiRoutes from './routes/api/index.js';
import { errorHandler } from './lib/asyncRoute.js';
import { assertJwtSecret } from './lib/jwtSecret.js';
import { servePageShell } from './lib/pageShell.js';
import { securityHeaders } from './lib/securityHeaders.js';

const app = express();
const PORT = process.env.PORT || 3001;
const clientDistPath = path.resolve('../client/dist');

// Render terminates TLS at one proxy hop; trust it so req.ip is the real client.
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(securityHeaders);
app.use(express.json({ limit: '100kb' }));
// The front page comes from servePageShell too, like every other page.
app.use(express.static(clientDistPath, { index: false }));
app.use('/api', apiRoutes);

app.get('*', servePageShell(clientDistPath));

app.use(errorHandler);

const start = async () => {
  try {
    assertJwtSecret();
    await connectMongo();
    app.listen(PORT, () => {
      console.log(`Daily Bytes running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Daily Bytes failed to start:', error);
    process.exit(1);
  }
};

void start();
