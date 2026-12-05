import { Request, Response } from 'express';
import crypto from 'node:crypto';
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
  RegistrationResponseJSON,
  AuthenticationResponseJSON,
  AuthenticatorTransport,
} from '@simplewebauthn/server';
import { db, isSqlConfigured } from '../db/index.ts';
import { webauthnCredentials } from '../db/schema.ts';
import { localStore } from '../db/localStore.ts';
import { BrowserBiometricCredential, isValidBrowserCredential } from '../utils/webauthnStorage.ts';
import { eq, desc } from 'drizzle-orm';

export interface StoredWebAuthnCredential {
  credentialId: string;
  publicKey: Uint8Array;
  counter: number;
  transports?: AuthenticatorTransport[];
  deviceType?: string;
  backedUp?: boolean;
  name?: string;
  createdAt: string;
}

// In-memory challenge store with 5-minute TTL
interface ChallengeEntry {
  challenge: string;
  expiresAt: number;
  type: 'registration' | 'authentication';
}
const challenges = new Map<string, ChallengeEntry>();

// In-memory active session tokens (valid for 12 hours)
interface SessionEntry {
  token: string;
  expiresAt: number;
  method: 'webauthn' | 'pin';
  createdAt: number;
}
const sessions = new Map<string, SessionEntry>();

// In-memory credential cache (synced with PostgreSQL)
const credentialCache = new Map<string, StoredWebAuthnCredential>();

// Clean up expired challenges & sessions periodically
setInterval(() => {
  const now = Date.now();
  for (const [key, val] of challenges.entries()) {
    if (val.expiresAt < now) challenges.delete(key);
  }
  for (const [token, val] of sessions.entries()) {
    if (val.expiresAt < now) sessions.delete(token);
  }
}, 60000).unref();

export async function initWebAuthnDb() {
  if (!isSqlConfigured()) {
    const rows = localStore.getWebAuthnCredentials();
    for (const row of rows) {
      credentialCache.set(row.credentialId, {
        credentialId: row.credentialId,
        publicKey: new Uint8Array(Buffer.from(row.publicKey, 'base64url')),
        counter: row.counter,
        transports: row.transports ? (JSON.parse(row.transports) as AuthenticatorTransport[]) : undefined,
        deviceType: row.deviceType || 'singleDevice',
        backedUp: Boolean(row.backedUp),
        name: row.name || 'Perangkat Biometrik',
        createdAt: row.createdAt,
      });
    }
    return;
  }

  try {
    // Ensure table exists in PostgreSQL
    const pool = (db as any).$client || (global as any)._postgresPool;
    if (pool && typeof pool.query === 'function') {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS webauthn_credentials (
          id SERIAL PRIMARY KEY,
          credential_id TEXT NOT NULL UNIQUE,
          public_key TEXT NOT NULL,
          counter INTEGER NOT NULL DEFAULT 0,
          transports TEXT,
          device_type TEXT DEFAULT 'singleDevice',
          backed_up INTEGER DEFAULT 0,
          name TEXT DEFAULT 'Perangkat Biometrik',
          created_at TIMESTAMP NOT NULL DEFAULT NOW()
        );
      `);
    }

    // Populate cache from DB
    const rows = await db.select().from(webauthnCredentials).orderBy(desc(webauthnCredentials.id));
    for (const row of rows) {
      credentialCache.set(row.credentialId, {
        credentialId: row.credentialId,
        publicKey: new Uint8Array(Buffer.from(row.publicKey, 'base64url')),
        counter: row.counter,
        transports: row.transports ? (JSON.parse(row.transports) as AuthenticatorTransport[]) : undefined,
        deviceType: row.deviceType || 'singleDevice',
        backedUp: Boolean(row.backedUp),
        name: row.name || 'Perangkat Biometrik',
        createdAt: row.createdAt.toISOString(),
      });
    }
    console.log(`WebAuthn initialized. Cached credentials: ${credentialCache.size}`);
  } catch (err) {
    console.warn('WebAuthn DB init note (using localStore fallback):', err);
  }
}

// Initial load
initWebAuthnDb();

export function resolveRP(req: Request) {
  const host = req.get('x-forwarded-host') || req.get('host') || 'localhost:3000';
  const hostname = host.split(':')[0]; // e.g. 'localhost' or 'agar-listener.ai.studio'
  const proto = req.get('x-forwarded-proto') || (req.secure ? 'https' : 'http');
  const origin = `${proto}://${host}`;
  return {
    rpID: hostname,
    rpName: 'Payment In',
    origin,
    expectedOrigins: [
      origin,
      `http://localhost:3000`,
      `http://localhost:5173`,
      `https://${hostname}`,
      `http://${hostname}`,
    ],
  };
}

export function createSession(method: 'webauthn' | 'pin'): SessionEntry {
  const token = crypto.randomBytes(32).toString('hex');
  const entry: SessionEntry = {
    token,
    method,
    createdAt: Date.now(),
    expiresAt: Date.now() + 12 * 60 * 60 * 1000, // 12 hours
  };
  sessions.set(token, entry);
  return entry;
}

export function verifySessionToken(token?: string | null): boolean {
  if (!token) return false;
  const session = sessions.get(token);
  if (!session) return false;
  if (session.expiresAt < Date.now()) {
    sessions.delete(token);
    return false;
  }
  return true;
}

// Helper: Save credential to DB and Cache
async function persistCredential(cred: StoredWebAuthnCredential) {
  credentialCache.set(cred.credentialId, cred);
  const pubKeyBase64 = Buffer.from(cred.publicKey).toString('base64url');
  localStore.upsertWebAuthnCredential({
    credentialId: cred.credentialId,
    publicKey: pubKeyBase64,
    counter: cred.counter,
    transports: cred.transports ? JSON.stringify(cred.transports) : null,
    deviceType: cred.deviceType || 'singleDevice',
    backedUp: cred.backedUp ? 1 : 0,
    name: cred.name || 'Perangkat Biometrik',
    createdAt: cred.createdAt,
  });

  if (!isSqlConfigured()) return;
  try {
    await db
      .insert(webauthnCredentials)
      .values({
        credentialId: cred.credentialId,
        publicKey: pubKeyBase64,
        counter: cred.counter,
        transports: cred.transports ? JSON.stringify(cred.transports) : null,
        deviceType: cred.deviceType || 'singleDevice',
        backedUp: cred.backedUp ? 1 : 0,
        name: cred.name || 'Perangkat Biometrik',
      })
      .onConflictDoUpdate({
        target: webauthnCredentials.credentialId,
        set: {
          counter: cred.counter,
          transports: cred.transports ? JSON.stringify(cred.transports) : null,
        },
      });
  } catch (err) {
    console.warn('Failed to persist WebAuthn credential in PostgreSQL, retained in localStore:', err);
  }
}

// Helper: Update counter
async function updateCounter(credentialId: string, counter: number) {
  const cached = credentialCache.get(credentialId);
  if (cached) {
    cached.counter = counter;
  }
  localStore.updateWebAuthnCounter(credentialId, counter);
  if (!isSqlConfigured()) return;
  try {
    await db
      .update(webauthnCredentials)
      .set({ counter })
      .where(eq(webauthnCredentials.credentialId, credentialId));
  } catch (err) {
    console.warn('Failed to update counter in PostgreSQL:', err);
  }
}

// API: Check Auth Status
export async function handleAuthStatus(req: Request, res: Response) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : (req.query.token as string);
  const isAuthenticated = verifySessionToken(token);
  const hasRegistered = credentialCache.size > 0;

  return res.json({
    success: true,
    authenticated: isAuthenticated,
    hasRegisteredBiometrics: hasRegistered,
    credentialCount: credentialCache.size,
  });
}

// API: Register Options (Step 1)
export async function handleRegisterOptions(req: Request, res: Response) {
  try {
    const { rpID, rpName } = resolveRP(req);
    const userId = crypto.randomBytes(16);

    const options = await generateRegistrationOptions({
      rpName,
      rpID,
      userID: new Uint8Array(userId),
      userName: 'merchant@paymentin.local',
      userDisplayName: 'Merchant Payment In',
      attestationType: 'none',
      authenticatorSelection: {
        authenticatorAttachment: 'platform', // Prefer built-in device fingerprint / Touch ID / Face ID
        userVerification: 'preferred',
        residentKey: 'preferred',
      },
    });

    const challengeId = crypto.randomBytes(16).toString('hex');
    challenges.set(challengeId, {
      challenge: options.challenge,
      type: 'registration',
      expiresAt: Date.now() + 5 * 60 * 1000,
    });

    return res.json({
      success: true,
      options,
      challengeId,
    });
  } catch (err: any) {
    console.error('Registration options error:', err);
    return res.status(500).json({ success: false, error: err.message || 'Failed to generate registration options' });
  }
}

// API: Register Verify (Step 2)
export async function handleRegisterVerify(req: Request, res: Response) {
  try {
    const { challengeId, response } = req.body as {
      challengeId: string;
      response: RegistrationResponseJSON;
    };

    if (!challengeId || !response) {
      return res.status(400).json({ success: false, error: 'challengeId and response are required' });
    }

    const entry = challenges.get(challengeId);
    if (!entry || entry.type !== 'registration' || entry.expiresAt < Date.now()) {
      return res.status(400).json({ success: false, error: 'Challenge expired or invalid' });
    }
    challenges.delete(challengeId);

    const { rpID, expectedOrigins } = resolveRP(req);

    const verification = await verifyRegistrationResponse({
      response,
      expectedChallenge: entry.challenge,
      expectedOrigin: expectedOrigins,
      expectedRPID: rpID,
      requireUserVerification: false,
    });

    if (!verification.verified || !verification.registrationInfo) {
      return res.status(400).json({ success: false, error: 'Verification failed' });
    }

    const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;

    const newCred: StoredWebAuthnCredential = {
      credentialId: credential.id,
      publicKey: credential.publicKey,
      counter: credential.counter,
      transports: credential.transports as any,
      deviceType: credentialDeviceType,
      backedUp: credentialBackedUp,
      name: 'Sidik Jari Perangkat',
      createdAt: new Date().toISOString(),
    };

    await persistCredential(newCred);
    const session = createSession('webauthn');

    const browserCredential: BrowserBiometricCredential = {
      credentialId: newCred.credentialId,
      publicKey: Buffer.from(newCred.publicKey).toString('base64url'),
      counter: newCred.counter,
      transports: newCred.transports,
      deviceType: newCred.deviceType,
      backedUp: newCred.backedUp,
      name: newCred.name,
      rpId: rpID,
      createdAt: newCred.createdAt,
    };

    return res.json({
      success: true,
      verified: true,
      sessionToken: session.token,
      credential: browserCredential,
      message: 'Sidik jari berhasil didaftarkan!',
    });
  } catch (err: any) {
    console.error('Register verify error:', err);
    return res.status(500).json({ success: false, error: err.message || 'Registration verification failed' });
  }
}

// API: Auth Options (Step 1)
export async function handleAuthOptions(req: Request, res: Response) {
  try {
    const { rpID } = resolveRP(req);
    const body = (req.body || {}) as {
      browserCredentialIds?: unknown[];
      browserCredentials?: unknown[];
    };

    const credMap = new Map<string, { id: string; transports?: AuthenticatorTransport[] }>();
    for (const cred of credentialCache.values()) {
      credMap.set(cred.credentialId, {
        id: cred.credentialId,
        transports: cred.transports,
      });
    }

    if (Array.isArray(body.browserCredentials)) {
      for (const item of body.browserCredentials) {
        if (isValidBrowserCredential(item) && !credMap.has(item.credentialId)) {
          credMap.set(item.credentialId, {
            id: item.credentialId,
            transports: item.transports,
          });
        }
      }
    }

    if (Array.isArray(body.browserCredentialIds)) {
      for (const rawId of body.browserCredentialIds) {
        if (typeof rawId === 'string' && rawId.trim() && !credMap.has(rawId)) {
          credMap.set(rawId, { id: rawId });
        }
      }
    }

    const allowCredentials = Array.from(credMap.values());

    const options = await generateAuthenticationOptions({
      rpID,
      allowCredentials: allowCredentials.length > 0 ? allowCredentials : undefined,
      userVerification: 'preferred',
    });

    const challengeId = crypto.randomBytes(16).toString('hex');
    challenges.set(challengeId, {
      challenge: options.challenge,
      type: 'authentication',
      expiresAt: Date.now() + 5 * 60 * 1000,
    });

    return res.json({
      success: true,
      options,
      challengeId,
      hasCredentials: allowCredentials.length > 0,
    });
  } catch (err: any) {
    console.error('Auth options error:', err);
    return res.status(500).json({ success: false, error: err.message || 'Failed to generate auth options' });
  }
}

// API: Auth Verify (Step 2)
export async function handleAuthVerify(req: Request, res: Response) {
  try {
    const { challengeId, response, browserCredentials } = req.body as {
      challengeId: string;
      response: AuthenticationResponseJSON;
      browserCredentials?: unknown[];
    };

    if (!challengeId || !response) {
      return res.status(400).json({ success: false, error: 'challengeId and response are required' });
    }

    const entry = challenges.get(challengeId);
    if (!entry || entry.type !== 'authentication' || entry.expiresAt < Date.now()) {
      return res.status(400).json({ success: false, error: 'Challenge expired or invalid' });
    }
    challenges.delete(challengeId);

    const { rpID, expectedOrigins } = resolveRP(req);

    let cred = credentialCache.get(response.id);
    let restoredFromBrowser = false;

    if (!cred && Array.isArray(browserCredentials)) {
      const match = browserCredentials.find(
        (item): item is BrowserBiometricCredential =>
          isValidBrowserCredential(item) && item.credentialId === response.id
      );
      if (match) {
        cred = {
          credentialId: match.credentialId,
          publicKey: new Uint8Array(Buffer.from(match.publicKey, 'base64url')),
          counter: match.counter,
          transports: match.transports,
          deviceType: match.deviceType || 'singleDevice',
          backedUp: Boolean(match.backedUp),
          name: match.name || 'Sidik Jari Perangkat',
          createdAt: match.createdAt || new Date().toISOString(),
        };
        restoredFromBrowser = true;
      }
    }

    if (!cred) {
      return res.status(400).json({ success: false, error: 'Credential not recognized. Please use PIN or register passkey.' });
    }

    const verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge: entry.challenge,
      expectedOrigin: expectedOrigins,
      expectedRPID: rpID,
      credential: {
        id: cred.credentialId,
        publicKey: cred.publicKey as any,
        counter: cred.counter,
        transports: cred.transports,
      },
      requireUserVerification: false,
    });

    if (!verification.verified) {
      return res.status(400).json({ success: false, error: 'Autentikasi sidik jari gagal diverifikasi.' });
    }

    const newCounter = verification.authenticationInfo.newCounter;
    if (restoredFromBrowser) {
      await persistCredential({ ...cred, counter: newCounter });
    } else {
      await updateCounter(cred.credentialId, newCounter);
    }

    const session = createSession('webauthn');

    return res.json({
      success: true,
      verified: true,
      newCounter,
      credentialId: cred.credentialId,
      sessionToken: session.token,
      message: 'Autentikasi biometrik berhasil!',
    });
  } catch (err: any) {
    console.error('Auth verify error:', err);
    return res.status(500).json({ success: false, error: err.message || 'Authentication verification failed' });
  }
}

// API: PIN Unlock session
export async function handlePinUnlock(_req: Request, res: Response) {
  const session = createSession('pin');
  return res.json({
    success: true,
    verified: true,
    sessionToken: session.token,
    message: 'PIN terverifikasi, sesi aktif.',
  });
}

// API: Reset all biometric credentials
export async function handleResetBiometrics(_req: Request, res: Response) {
  try {
    credentialCache.clear();
    localStore.clearWebAuthnCredentials();
    if (isSqlConfigured()) {
      await db.delete(webauthnCredentials);
    }
    return res.json({
      success: true,
      message: 'Semua kredensial sidik jari telah dihapus.',
    });
  } catch (err: any) {
    console.error('Reset biometrics error:', err);
    return res.status(500).json({ success: false, error: err.message || 'Failed to reset biometrics' });
  }
}
