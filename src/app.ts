import 'reflect-metadata';
import express, { Application, Request, Response, NextFunction } from 'express';
import session from 'express-session';
import * as KeycloakModule from 'keycloak-connect';
import cors from 'cors';
import path from 'path';
import AppDataSource from './ormconfig';
import mainRouter from './routes';
import logger from './utils/logger';
import httpLogger from './middlewares/httpLogger';
import { getBaseUploadDir, initializeUploadDirectories } from './utils/uploadPaths';
import { seedOdysseyTemplates } from './seeds/odysseyTemplate.seed';
import { TournamentSeedService } from './seeds/TournamentSeed';

type KeycloakConstructor = KeycloakModule.Keycloak;
const app: Application = express();

// Initialize upload directories on startup
initializeUploadDirectories();

// --- 1. Middleware Setup ---
app.use(httpLogger);

// CORS Configuration - Simple and working
app.use(cors({
  origin: true, // Reflects the request origin
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept']
}));

app.use(express.json());

// Serve static files from the correct upload directory
// In production: serves from MEDIA_FILES env var path
// In development: serves from ./uploads
const uploadsPath = getBaseUploadDir();
app.use('/uploads', express.static(uploadsPath));
logger.info(`📁 Static files served from: ${uploadsPath}`);

// --- 2. Keycloak Session Store Setup ---
const memoryStore = new session.MemoryStore();
app.use(session({
  secret: process.env.SESSION_SECRET!,
  resave: false,
  saveUninitialized: true,
  store: memoryStore,
}));

// --- 3. Keycloak Configuration ---
const keycloakConfig = {
  'realm': process.env.KEYCLOAK_REALM!,
  'auth-server-url': process.env.AUTH_SERVER_URL || 'http://localhost:8082/',
  'resource': process.env.KEYCLOAK_CLIENT_ID!,
  'credentials': {
    'secret': process.env.KEYCLOAK_CLIENT_SECRET!
  },
  'ssl-required': 'external',
  'confidential-port': 0,
  'bearer-only': true,
  'verify-token-audience': false
};

const keycloak = new KeycloakModule.default({ store: memoryStore }, keycloakConfig) as KeycloakConstructor;
app.use(keycloak.middleware());

// --- 4. Database Connection ---
AppDataSource.initialize()
  .then(async() => {
    logger.info("✅ Database connection established successfully.");
    await seedOdysseyTemplates();
  })
  .catch((error) => {
    logger.error("❌ Error during Data Source initialization:", error);
  });

// --- 5. Application Routes ---
app.use('/api', mainRouter(keycloak as any));

app.get('/', (req: Request, res: Response) => {
  res.send('Server is running. Access /api/protected with a valid token.');
});

// --- 6. Error Handling Middleware ---
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  if (err.status === 403) {
    logger.warn(`Access denied for ${req.method} ${req.path}`, {
      ip: req.ip,
      user: req.kauth?.grant?.access_token?.content?.preferred_username
    });
    return res.status(403).json({ message: 'Access Denied: Invalid or insufficient token/roles.' });
  }

  logger.error('Unhandled error:', {
    error: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method
  });

  res.status(err.status || 500).send('Internal Server Error.');
});

export default app;
