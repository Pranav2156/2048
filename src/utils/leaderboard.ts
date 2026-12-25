import type { FirebaseApp } from 'firebase/app';
import type { Auth } from 'firebase/auth';
import type { Firestore, Timestamp } from 'firebase/firestore';

export type LeaderboardFilter = 'all' | 'classic' | 'powerups';

export interface LeaderboardEntry {
  playerId: string;
  alias: string;
  score: number;
  maxTile: number;
  usedPowerups: number;
  date: string;
}

export interface SubmitScorePayload {
  alias?: string;
  score: number;
  maxTile: number;
  usedPowerups: number;
}

export interface SubmitScoreResult {
  ok: boolean;
  isNewBest: boolean;
  entry?: LeaderboardEntry;
  error?: string;
}

const STORAGE_KEY_PLAYER_ID = '2048_player_id_v1';
const STORAGE_KEY_ALIAS = '2048_player_alias_v1';
const LEADERBOARD_COLLECTION = 'leaderboard';

function getFirebaseConfig() {
  return {
    apiKey: (import.meta.env.VITE_FIREBASE_API_KEY || '').trim(),
    authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '').trim(),
    projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID || '').trim(),
    storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '').trim(),
    messagingSenderId: (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '').trim(),
    appId: (import.meta.env.VITE_FIREBASE_APP_ID || '').trim(),
  };
}

export function isLeaderboardConfigured(): boolean {
  const cfg = getFirebaseConfig();
  return Boolean(cfg.apiKey && cfg.projectId && cfg.appId);
}

type FirebaseBundle = {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  authMod: typeof import('firebase/auth');
  fsMod: typeof import('firebase/firestore');
};

let cachedServicesPromise: Promise<FirebaseBundle> | null = null;

function getFirebaseServices(): Promise<FirebaseBundle> {
  if (cachedServicesPromise) return cachedServicesPromise;
  if (!isLeaderboardConfigured()) {
    return Promise.reject(new Error('Firebase config is not set up yet.'));
  }

  cachedServicesPromise = (async () => {
    const [appMod, authMod, fsMod] = await Promise.all([
      import('firebase/app'),
      import('firebase/auth'),
      import('firebase/firestore'),
    ]);
    const cfg = getFirebaseConfig();
    const app = appMod.getApps().length > 0 ? appMod.getApp() : appMod.initializeApp(cfg);
    const auth = authMod.getAuth(app);
    const db = fsMod.getFirestore(app);
    return { app, auth, db, authMod, fsMod };
  })();

  return cachedServicesPromise;
}

export function sanitizeAlias(raw: string): string {
  return raw
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 16);
}

export function isValidAlias(alias: string): boolean {
  const clean = sanitizeAlias(alias);
  return clean.length >= 2 && clean.length <= 16;
}

export function getLeaderboardRunKey(
  score: number,
  maxTile: number,
  usedPowerups: number
): string {
  return `${Math.floor(score)}-${Math.floor(maxTile)}-${Math.max(0, Math.floor(usedPowerups))}`;
}

export function getStoredAlias(): string {
  return sanitizeAlias(localStorage.getItem(STORAGE_KEY_ALIAS) || '');
}

function setStoredAlias(alias: string): string {
  const clean = sanitizeAlias(alias);
  if (clean) {
    localStorage.setItem(STORAGE_KEY_ALIAS, clean);
  }
  return clean;
}

export function getCurrentPlayerId(): string {
  return localStorage.getItem(STORAGE_KEY_PLAYER_ID) || '';
}

async function syncCurrentAuthUid(auth: Auth): Promise<string> {
  await auth.authStateReady();
  const uid = auth.currentUser?.uid || '';
  if (uid) {
    localStorage.setItem(STORAGE_KEY_PLAYER_ID, uid);
  }
  return uid;
}

let pendingAuthPromise: Promise<string> | null = null;

async function ensureAnonymousUid(services: FirebaseBundle): Promise<string> {
  const existingUid = await syncCurrentAuthUid(services.auth);
  if (existingUid) return existingUid;

  // Coalesce concurrent calls (e.g. React StrictMode) so we never mint duplicate anonymous UIDs
  if (!pendingAuthPromise) {
    pendingAuthPromise = services.authMod
      .signInAnonymously(services.auth)
      .then((cred) => {
        localStorage.setItem(STORAGE_KEY_PLAYER_ID, cred.user.uid);
        return cred.user.uid;
      })
      .finally(() => {
        pendingAuthPromise = null;
      });
  }
  return pendingAuthPromise;
}

function toLeaderboardEntry(
  id: string,
  data: Record<string, unknown>
): LeaderboardEntry {
  const ts = data.updatedAt as Timestamp | undefined;
  return {
    playerId: id,
    alias: sanitizeAlias(String(data.alias || 'Anonymous')) || 'Anonymous',
    score: Number(data.score) || 0,
    maxTile: Number(data.maxTile) || 2,
    usedPowerups: Number(data.usedPowerups) || 0,
    date: ts && typeof ts.toDate === 'function' ? ts.toDate().toISOString() : '',
  };
}

export async function fetchLeaderboard(
  filter: LeaderboardFilter = 'all',
  limitCount = 25
): Promise<{ entries: LeaderboardEntry[]; totalCount: number }> {
  const services = await getFirebaseServices();
  const { auth, db, fsMod } = services;
  await syncCurrentAuthUid(auth);

  // Query top scores using Firestore's built-in single-field index (no composite index needed)
  const fetchSize = filter === 'all' ? limitCount : Math.max(100, limitCount * 4);
  const q = fsMod.query(
    fsMod.collection(db, LEADERBOARD_COLLECTION),
    fsMod.orderBy('score', 'desc'),
    fsMod.limit(fetchSize)
  );

  const snapshot = await fsMod.getDocs(q);
  const allEntries: LeaderboardEntry[] = [];

  snapshot.forEach((docSnap) => {
    const entry = toLeaderboardEntry(docSnap.id, docSnap.data());
    if (entry.score <= 0) return;
    if (filter === 'classic' && entry.usedPowerups > 0) return;
    if (filter === 'powerups' && entry.usedPowerups === 0) return;
    allEntries.push(entry);
  });

  allEntries.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.maxTile !== a.maxTile) return b.maxTile - a.maxTile;
    return a.usedPowerups - b.usedPowerups;
  });

  return {
    entries: allEntries.slice(0, limitCount),
    totalCount: allEntries.length,
  };
}

export async function submitLeaderboardScore(
  payload: SubmitScorePayload
): Promise<SubmitScoreResult> {
  if (!isLeaderboardConfigured()) {
    return {
      ok: false,
      isNewBest: false,
      error: 'Firebase config is not set up yet.',
    };
  }

  const rawAlias = sanitizeAlias(payload.alias ?? '');
  if (rawAlias.length === 1) {
    return {
      ok: false,
      isNewBest: false,
      error: 'Alias must be 2 to 16 characters.',
    };
  }

  const storedAlias = getStoredAlias();
  const cleanAlias = rawAlias || storedAlias || 'Anonymous';

  const score = Math.floor(payload.score);
  const usedPowerups = Math.max(0, Math.floor(payload.usedPowerups));
  const maxTile = Math.max(2, Math.floor(payload.maxTile));

  if (score <= 0 || score % 2 !== 0) {
    return {
      ok: false,
      isNewBest: false,
      error: 'Invalid score value.',
    };
  }

  if (rawAlias && rawAlias.toLowerCase() !== 'anonymous') {
    setStoredAlias(rawAlias);
  }

  try {
    const services = await getFirebaseServices();
    const { db, fsMod } = services;
    const uid = await ensureAnonymousUid(services);
    const userRef = fsMod.doc(db, LEADERBOARD_COLLECTION, uid);

    const outcome = await fsMod.runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);

      if (!snap.exists()) {
        tx.set(userRef, {
          alias: cleanAlias,
          score,
          maxTile,
          usedPowerups,
          updatedAt: fsMod.serverTimestamp(),
        });
        return {
          isNewBest: true,
          entry: {
            playerId: uid,
            alias: cleanAlias,
            score,
            maxTile,
            usedPowerups,
            date: new Date().toISOString(),
          },
        };
      }

      const prev = toLeaderboardEntry(uid, snap.data());
      const isBetterScore =
        score > prev.score ||
        (score === prev.score && usedPowerups < prev.usedPowerups);

      const finalScore = isBetterScore ? score : prev.score;
      const finalTile = isBetterScore ? maxTile : Math.max(prev.maxTile, maxTile);
      const finalPowerups = isBetterScore ? usedPowerups : prev.usedPowerups;

      tx.update(userRef, {
        alias: cleanAlias,
        score: finalScore,
        maxTile: finalTile,
        usedPowerups: finalPowerups,
        updatedAt: fsMod.serverTimestamp(),
      });

      return {
        isNewBest: isBetterScore,
        entry: {
          playerId: uid,
          alias: cleanAlias,
          score: finalScore,
          maxTile: finalTile,
          usedPowerups: finalPowerups,
          date: new Date().toISOString(),
        },
      };
    });

    return {
      ok: true,
      isNewBest: outcome.isNewBest,
      entry: outcome.entry,
    };
  } catch (err) {
    return {
      ok: false,
      isNewBest: false,
      error: err instanceof Error ? err.message : 'Failed to save score to Firebase.',
    };
  }
}

export async function renameLeaderboardAlias(alias: string): Promise<boolean> {
  const cleanAlias = sanitizeAlias(alias);
  if (!isValidAlias(cleanAlias)) return false;

  setStoredAlias(cleanAlias);
  if (!isLeaderboardConfigured()) return true;

  try {
    const services = await getFirebaseServices();
    const { db, fsMod } = services;
    const uid = await ensureAnonymousUid(services);
    const userRef = fsMod.doc(db, LEADERBOARD_COLLECTION, uid);

    await fsMod.runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (snap.exists()) {
        tx.update(userRef, {
          alias: cleanAlias,
          updatedAt: fsMod.serverTimestamp(),
        });
      }
    });
    return true;
  } catch {
    return false;
  }
}
