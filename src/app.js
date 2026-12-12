import path from 'node:path';
import { MongoStore } from 'connect-mongo';
import express from 'express';
import session from 'express-session';
import helmet from 'helmet';
import { errorHandler, HttpError } from './middleware/errors.js';
import { createAuthRoutes } from './routes/authRoutes.js';
import { projectRoutes } from './routes/projectRoutes.js';
import { taskRoutes } from './routes/taskRoutes.js';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function createApp({
  mongoClient,
  sessionSecret,
  production = false,
  trustProxy = 0,
  authLimit = 20,
}) {
  const app = express();
  app.set('trust proxy', trustProxy);

  app.use(
    helmet({
      contentSecurityPolicy: {
        // Upgrading to HTTPS would break plain-HTTP development.
        directives: { upgradeInsecureRequests: production ? [] : null },
      },
    }),
  );
  app.use(express.static(path.join(import.meta.dirname, '../public')));

  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', express.json());
  app.use(
    '/api',
    session({
      name: 'tascade.sid',
      secret: sessionSecret,
      resave: false,
      saveUninitialized: false,
      store: MongoStore.create({ client: mongoClient }),
      cookie: { httpOnly: true, sameSite: 'lax', secure: production, maxAge: WEEK_MS },
    }),
  );

  app.use('/api/auth', createAuthRoutes(authLimit));
  app.use('/api/tasks', taskRoutes);
  app.use('/api/projects', projectRoutes);

  app.use('/api', () => {
    throw new HttpError(404, 'API route not found');
  });
  app.use(errorHandler);

  return app;
}
