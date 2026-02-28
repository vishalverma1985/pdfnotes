import express from 'express';
import helmet from 'helmet';
import { router } from './routes/index.js';

export const app = express();

app.use(helmet());
app.use(
  express.json({
    limit: '1mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf.toString('utf8');
    }
  })
);

app.get('/health', (_req, res) => res.json({ ok: true }));
app.use('/api', router);
