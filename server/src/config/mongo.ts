import bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { Db, MongoClient, type MongoClientOptions } from 'mongodb';

const databaseName = process.env.MONGODB_DB || 'daily-bytes';
const mongoUri = process.env.MONGODB_URI;

let client: MongoClient | null = null;
let database: Db | null = null;

export interface DailyBytesUser {
  username: string;
  usernameNormalized: string;
  email: string;
  emailNormalized: string;
  passwordHash: string;
  createdAt: Date;
  /** True once the reader clicked the link in the confirmation email. Missing on accounts made before. */
  emailVerified?: boolean;
  /** Raised on every password change; sign-in passes carry it, so older passes stop working. */
  sessionVersion?: number;
}

export interface DailyBytesSavedArticle {
  usernameNormalized: string;
  title: string;
  url: string;
  description: string;
  image: string;
  source: string;
  publishedAt: string;
  topic: string;
  savedAt: Date;
  /** Guest saves only: removed by the TTL index when the guest session ends. */
  expiresAt?: Date;
  /** Which of the reader's places it takes. Missing on stories saved before places had numbers. */
  slot?: number;
}

/** Fail in seconds instead of hanging on an unreachable cluster, and cap the connection pool. */
export const mongoClientOptions: MongoClientOptions = {
  serverSelectionTimeoutMS: 10_000,
  connectTimeoutMS: 10_000,
  maxPoolSize: 10,
  appName: 'the-daily-bytes',
};

export const connectMongo = async () => {
  if (database) return database;

  if (!mongoUri) {
    throw new Error('MONGODB_URI is required');
  }

  client = new MongoClient(mongoUri, mongoClientOptions);
  await client.connect();
  database = client.db(databaseName);

  const users = database.collection<DailyBytesUser>('users');
  const savedArticles = database.collection<DailyBytesSavedArticle>('saved_articles');
  const authTokens = database.collection('auth_tokens');
  await Promise.all([
    // One-time email codes: looked up by their hash, removed by the database once expired.
    authTokens.createIndex({ tokenHash: 1 }, { unique: true }),
    authTokens.createIndex({ kind: 1, usernameNormalized: 1 }),
    authTokens.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    // Wrong passwords per account (accountLock.ts), removed once the wait is over.
    database.collection('login_failures').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    users.createIndex({ usernameNormalized: 1 }, { unique: true }),
    users.createIndex({ emailNormalized: 1 }, { unique: true }),
    savedArticles.createIndex({ usernameNormalized: 1, url: 1 }, { unique: true }),
    savedArticles.createIndex({ usernameNormalized: 1, savedAt: -1 }),
    // Additive: one story per numbered place. Older stories have no number and are left alone.
    savedArticles.createIndex(
      { usernameNormalized: 1, slot: 1 },
      { unique: true, partialFilterExpression: { slot: { $exists: true } } }
    ),
    // Additive: TTL only for documents that carry expiresAt (guest saves).
    savedArticles.createIndex(
      { expiresAt: 1 },
      { expireAfterSeconds: 0, partialFilterExpression: { expiresAt: { $exists: true } } }
    ),
  ]);

  const demoUsername = 'demo';
  const demoEmail = 'demo@dailybytes.local';
  const demoPassword = resolveDemoPassword();
  const existingDemo = await users.findOne({ usernameNormalized: demoUsername });

  if (!existingDemo) {
    await users.insertOne({
      username: demoUsername,
      usernameNormalized: demoUsername,
      email: demoEmail,
      emailNormalized: demoEmail,
      passwordHash: await bcrypt.hash(demoPassword, 12),
      createdAt: new Date(),
      emailVerified: true,
    });
  }

  return database;
};

/**
 * Password for seeding the demo user. Demo sign-in goes through the demo-session route, so the
 * password is never needed by the client. In production an unset DEMO_PASSWORD gets a random
 * value instead of a guessable fixed one; local development keeps the old default.
 */
export const resolveDemoPassword = (env: NodeJS.ProcessEnv = process.env): string => {
  if (env.DEMO_PASSWORD) return env.DEMO_PASSWORD;
  if (env.NODE_ENV === 'production') return randomBytes(24).toString('base64url');
  return 'dailybytes';
};

export const getDb = () => {
  if (!database) {
    throw new Error('MongoDB has not been initialized');
  }

  return database;
};
