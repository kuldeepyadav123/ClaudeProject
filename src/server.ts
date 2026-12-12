import path from 'node:path';
import express from 'express';
import { booksRouter } from './routes/books';
import { membersRouter } from './routes/members';
import { loansRouter } from './routes/loans';

export const PORT = Number(process.env.PORT) || 5050;

export function createApp(): express.Express {
  const app = express();
  app.use(express.json());

  app.use('/api/books', booksRouter);
  app.use('/api/members', membersRouter);
  app.use('/api/loans', loansRouter);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // Malformed JSON bodies and any other unhandled error.
  app.use((err: Error & { type?: string }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON body' });
      return;
    }
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  app.use(express.static(path.join(__dirname, '..', 'public')));
  return app;
}

if (require.main === module) {
  createApp().listen(PORT, () => {
    console.log(`Smart Library running at http://localhost:${PORT}`);
  });
}
