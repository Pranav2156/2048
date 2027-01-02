import type { FirebaseApp } from 'firebase/app';
import type { Auth, User } from 'firebase/auth';
import type { Firestore, Timestamp } from 'firebase/firestore';
import { computeGravatarUrl, isValidPhotoUrl } from './avatar';

export type LeaderboardFilter = 'all' | 'classic' | 'powerups';
export type AccountProvider = 'guest' | 'google' | 'password';

export interface LeaderboardEntry {
  playerId: string;
  alias: string;
  photoUrl: string;
  score: number;
  maxTile: number;
  usedPowerups: number;
  date: string;
}

export interface AccountProfile {
  uid: string;
  isSignedIn: boolean;
  email: string;
  alias: string;
  photoUrl: string;
  provider: AccountProvider;
  cloudBestScore: number;
}

export interface SubmitScorePayload {
  alias?: string;
  photoUrl?: string;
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

export interface AuthActionResult {
  ok: boolean;
  profile?: AccountProfile;
  error?: string;
}

const STORAGE_KEY_PLAYER_ID = '2048_player_id_v1';
const STORAGE_KEY_ALIAS = '2048_player_alias_v1';
const LEADERBOARD_COLLECTION = 'leaderboard';
const USERNAMES_COLLECTION = 'usernames';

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
  return Boolean(cfg.apiKey && cfg.authDomain && cfg.projectId && cfg.appId);
}

type FirebaseBundle = {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  authMod: typeof import('firebase/auth');
  fsMod: typeof import('firebase/firestore');
};

let cachedServicesPromise: Promise<FirebaseBundle> | null = null;
let resolvedServices: FirebaseBundle | null = null;

function getFirebaseServices(): Promise<FirebaseBundle> {
  if (resolvedServices) return Promise.resolve(resolvedServices);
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
    resolvedServices = { app, auth, db, authMod, fsMod };
    return resolvedServices;
  })();

  return cachedServicesPromise;
}

export function preloadLeaderboardServices(): void {
  if (isLeaderboardConfigured() && !resolvedServices) {
    void getFirebaseServices().catch(() => {
      // Ignore preload errors until user interacts
    });
  }
}

export function sanitizeAlias(raw: string): string {
  return raw
    .replace(/[<>/]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 16);
}

export function isValidAlias(alias: string): boolean {
  const clean = sanitizeAlias(alias);
  return (
    clean.length >= 2 &&
    clean.length <= 16 &&
    clean.toLowerCase() !== 'anonymous' &&
    !/^\.+$/.test(clean)
  );
}

function normalizeUsernameKey(alias: string): string {
  const clean = sanitizeAlias(alias);
  if (!isValidAlias(clean)) return '';
  return clean.toLowerCase();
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
  if (isValidAlias(clean)) {
    localStorage.setItem(STORAGE_KEY_ALIAS, clean);
  }
  return clean;
}

export function getCurrentPlayerId(): string {
  return localStorage.getItem(STORAGE_KEY_PLAYER_ID) || '';
}

function detectProvider(user: User | null): AccountProvider {
  if (!user || user.isAnonymous) return 'guest';
  const hasGoogle = user.providerData.some((p) => p.providerId === 'google.com');
  return hasGoogle ? 'google' : 'password';
}

function safeHttpsPhoto(url: string | null | undefined): string {
  const clean = (url || '').trim();
  return /^https:\/\/\S+$/i.test(clean) && isValidPhotoUrl(clean) ? clean : '';
}

async function getSignedInUser(services: FirebaseBundle): Promise<User | null> {
  await services.auth.authStateReady();
  const user = services.auth.currentUser;
  if (!user) return null;

  // Clear any legacy cached anonymous session automatically
  if (user.isAnonymous) {
    try {
      await services.authMod.signOut(services.auth);
    } catch {
      // Ignore sign-out failure
    }
    localStorage.removeItem(STORAGE_KEY_PLAYER_ID);
    localStorage.removeItem(STORAGE_KEY_ALIAS);
    return null;
  }

  localStorage.setItem(STORAGE_KEY_PLAYER_ID, user.uid);
  return user;
}

function toLeaderboardEntry(
  id: string,
  data: Record<string, unknown>
): LeaderboardEntry {
  const ts = data.updatedAt as Timestamp | undefined;
  const rawPhoto = typeof data.photoUrl === 'string' ? data.photoUrl : '';
  return {
    playerId: id,
    alias: sanitizeAlias(String(data.alias || 'Player')) || 'Player',
    photoUrl: isValidPhotoUrl(rawPhoto) ? rawPhoto : '',
    score: Number(data.score) || 0,
    maxTile: Number(data.maxTile) || 2,
    usedPowerups: Number(data.usedPowerups) || 0,
    date: ts && typeof ts.toDate === 'function' ? ts.toDate().toISOString() : '',
  };
}

class UsernameTakenError extends Error {
  constructor(alias: string) {
    super(`Username "${alias}" is already taken. Please choose another.`);
  }
}

function formatAuthError(err: unknown, fallback: string): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Use Sign In instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
      return 'Incorrect email or password.';
    case 'auth/unauthorized-domain':
      return `Domain "${window.location.hostname}" is not in Firebase Authorized domains (add it in Firebase Auth -> Settings).`;
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in popup was closed before finishing.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by your browser. Please allow popups and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/operation-not-allowed':
      return 'Enable Google and Email/Password providers in Firebase Authentication.';
    default:
      return err instanceof Error ? err.message : fallback;
  }
}

const accountListeners = new Set<(profile: AccountProfile) => void>();

export function getDefaultGuestProfile(): AccountProfile {
  return {
    uid: '',
    isSignedIn: false,
    email: '',
    alias: '',
    photoUrl: '',
    provider: 'guest',
    cloudBestScore: 0,
  };
}

async function resolveCurrentAccountProfile(services: FirebaseBundle): Promise<AccountProfile> {
  const user = await getSignedInUser(services);
  if (!user) {
    return getDefaultGuestProfile();
  }

  const snap = await services.fsMod.getDoc(
    services.fsMod.doc(services.db, LEADERBOARD_COLLECTION, user.uid)
  );
  const entry = snap.exists() ? toLeaderboardEntry(user.uid, snap.data()) : null;

  const entryAlias = entry && isValidAlias(entry.alias) ? entry.alias : '';
  const alias = entryAlias || getStoredAlias();
  if (entryAlias) {
    setStoredAlias(entryAlias);
  }

  const photoUrl = entry?.photoUrl || safeHttpsPhoto(user.photoURL);

  return {
    uid: user.uid,
    isSignedIn: true,
    email: user.email || '',
    alias,
    photoUrl,
    provider: detectProvider(user),
    cloudBestScore: entry?.score || 0,
  };
}

async function notifyAccountListeners(): Promise<AccountProfile> {
  if (!isLeaderboardConfigured()) {
    const guest = getDefaultGuestProfile();
    accountListeners.forEach((cb) => cb(guest));
    return guest;
  }
  const services = await getFirebaseServices();
  const profile = await resolveCurrentAccountProfile(services);
  accountListeners.forEach((cb) => cb(profile));
  return profile;
}

export function subscribeAccountProfile(
  onChange: (profile: AccountProfile) => void
): () => void {
  accountListeners.add(onChange);
  onChange(getDefaultGuestProfile());

  if (!isLeaderboardConfigured()) {
    return () => {
      accountListeners.delete(onChange);
    };
  }

  let disposed = false;
  let unsubscribeAuth: (() => void) | null = null;

  getFirebaseServices()
    .then((services) => {
      if (disposed) return;
      unsubscribeAuth = services.authMod.onAuthStateChanged(services.auth, () => {
        void notifyAccountListeners();
      });
    })
    .catch(() => {
      // Ignore transient startup failure
    });

  return () => {
    disposed = true;
    accountListeners.delete(onChange);
    if (unsubscribeAuth) unsubscribeAuth();
  };
}

async function isUsernameAvailableForUid(
  services: FirebaseBundle,
  alias: string,
  uid: string
): Promise<boolean> {
  const key = normalizeUsernameKey(alias);
  if (!key) return false;
  const snap = await services.fsMod.getDoc(
    services.fsMod.doc(services.db, USERNAMES_COLLECTION, key)
  );
  return !snap.exists() || snap.data().uid === uid;
}

function buildCandidateAliases(
  displayName: string | null | undefined,
  email: string | null | undefined,
  uid: string
): string[] {
  const baseSource = displayName || (email ? email.split('@')[0] : '') || 'Player';
  const cleaned = sanitizeAlias(baseSource);
  const candidates: string[] = [];

  if (isValidAlias(cleaned)) {
    candidates.push(cleaned);
  }

  const suffix = `_${uid.slice(0, 4).toLowerCase()}`;
  const stem = sanitizeAlias(cleaned).slice(0, 16 - suffix.length) || 'Player';
  const suffixed = sanitizeAlias(`${stem}${suffix}`);
  if (isValidAlias(suffixed)) {
    candidates.push(suffixed);
  }

  candidates.push(`Player_${uid.slice(0, 6).toLowerCase()}`);
  return candidates;
}

async function upsertProfileTransaction(
  services: FirebaseBundle,
  user: User,
  options: {
    requestedAlias?: string;
    photoUrl?: string;
    mergeScore?: number;
    mergeMaxTile?: number;
    mergePowerups?: number;
  }
): Promise<{ entry: LeaderboardEntry; isNewBest: boolean }> {
  const { db, fsMod } = services;
  const uid = user.uid;
  const userRef = fsMod.doc(db, LEADERBOARD_COLLECTION, uid);

  return fsMod.runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef);
    const prev = snap.exists() ? toLeaderboardEntry(uid, snap.data()) : null;

    const rawReq = sanitizeAlias(options.requestedAlias ?? '');
    const prevValidAlias = prev && isValidAlias(prev.alias) ? prev.alias : '';
    const desiredAlias = rawReq || prevValidAlias || getStoredAlias();

    if (!isValidAlias(desiredAlias)) {
      throw new Error('Choose a unique username (2–16 chars).');
    }

    const requestedKey = normalizeUsernameKey(desiredAlias);
    const oldKey = prev ? normalizeUsernameKey(prev.alias) : '';

    const requestedClaimRef = fsMod.doc(db, USERNAMES_COLLECTION, requestedKey);
    const oldClaimRef =
      oldKey && oldKey !== requestedKey
        ? fsMod.doc(db, USERNAMES_COLLECTION, oldKey)
        : null;

    const requestedClaimSnap = await tx.get(requestedClaimRef);
    const oldClaimSnap = oldClaimRef ? await tx.get(oldClaimRef) : null;

    if (requestedClaimSnap.exists() && requestedClaimSnap.data().uid !== uid) {
      throw new UsernameTakenError(desiredAlias);
    }

    if (oldClaimRef && oldClaimSnap?.exists() && oldClaimSnap.data().uid === uid) {
      tx.delete(oldClaimRef);
    }

    if (!requestedClaimSnap.exists()) {
      tx.set(requestedClaimRef, {
        uid,
        updatedAt: fsMod.serverTimestamp(),
      });
    }

    const nextPhotoUrl =
      options.photoUrl !== undefined
        ? options.photoUrl
        : prev?.photoUrl || safeHttpsPhoto(user.photoURL);

    const incomingScore = Math.max(0, Math.floor(options.mergeScore ?? 0));
    const incomingTile = Math.max(2, Math.floor(options.mergeMaxTile ?? 2));
    const incomingPowerups = Math.max(0, Math.floor(options.mergePowerups ?? 0));

    if (!prev) {
      tx.set(userRef, {
        alias: desiredAlias,
        photoUrl: nextPhotoUrl,
        score: incomingScore,
        maxTile: incomingTile,
        usedPowerups: incomingPowerups,
        updatedAt: fsMod.serverTimestamp(),
      });
      return {
        isNewBest: incomingScore > 0,
        entry: {
          playerId: uid,
          alias: desiredAlias,
          photoUrl: nextPhotoUrl,
          score: incomingScore,
          maxTile: incomingTile,
          usedPowerups: incomingPowerups,
          date: new Date().toISOString(),
        },
      };
    }

    const isBetterScore =
      incomingScore > prev.score ||
      (incomingScore > 0 &&
        incomingScore === prev.score &&
        incomingPowerups < prev.usedPowerups);

    const finalScore = isBetterScore ? incomingScore : prev.score;
    const finalTile = isBetterScore ? incomingTile : Math.max(prev.maxTile, incomingTile);
    const finalPowerups = isBetterScore ? incomingPowerups : prev.usedPowerups;

    tx.update(userRef, {
      alias: desiredAlias,
      photoUrl: nextPhotoUrl,
      score: finalScore,
      maxTile: finalTile,
      usedPowerups: finalPowerups,
      updatedAt: fsMod.serverTimestamp(),
    });

    return {
      isNewBest: isBetterScore,
      entry: {
        playerId: uid,
        alias: desiredAlias,
        photoUrl: nextPhotoUrl,
        score: finalScore,
        maxTile: finalTile,
        usedPowerups: finalPowerups,
        date: new Date().toISOString(),
      },
    };
  });
}

export async function signInWithGoogle(): Promise<AuthActionResult> {
  if (!isLeaderboardConfigured()) {
    return { ok: false, error: 'Firebase config is not set up yet.' };
  }

  let popupStartedAt = Date.now();
  try {
    // Use already-loaded Firebase bundle synchronously when available so browser keeps click gesture intact
    const services = resolvedServices || (await getFirebaseServices());
    const { auth, authMod } = services;

    const provider = new authMod.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    popupStartedAt = Date.now();
    const popupRes = await authMod.signInWithPopup(auth, provider);
    const signedInUser = popupRes.user;

    const existingSnap = await services.fsMod.getDoc(
      services.fsMod.doc(services.db, LEADERBOARD_COLLECTION, signedInUser.uid)
    );
    const existingEntry = existingSnap.exists()
      ? toLeaderboardEntry(signedInUser.uid, existingSnap.data())
      : null;

    let chosenAlias =
      existingEntry && isValidAlias(existingEntry.alias) ? existingEntry.alias : '';

    if (!chosenAlias) {
      const candidates = buildCandidateAliases(
        signedInUser.displayName,
        signedInUser.email,
        signedInUser.uid
      );
      for (const candidate of candidates) {
        if (await isUsernameAvailableForUid(services, candidate, signedInUser.uid)) {
          chosenAlias = candidate;
          break;
        }
      }
    }

    const googlePhoto = safeHttpsPhoto(signedInUser.photoURL);
    const finalPhoto = existingEntry?.photoUrl || googlePhoto;

    await upsertProfileTransaction(services, signedInUser, {
      requestedAlias: chosenAlias,
      photoUrl: finalPhoto,
    });

    if (chosenAlias) {
      setStoredAlias(chosenAlias);
    }

    const profile = await notifyAccountListeners();
    return { ok: true, profile };
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
    const elapsedMs = Date.now() - popupStartedAt;
    if (
      (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') &&
      elapsedMs < 1500
    ) {
      return {
        ok: false,
        error:
          'Google popup closed right away. Disable Brave Shields / popup blockers for this site, verify VITE_FIREBASE_AUTH_DOMAIN in .env, ensure Google Sign-In is saved in Firebase Auth, and allow your .firebaseapp.com authDomain if API key referrer restrictions are set.',
      };
    }
    return { ok: false, error: formatAuthError(err, 'Google sign-in failed.') };
  }
}

export async function registerWithEmail(params: {
  email: string;
  password: string;
  alias: string;
  photoUrl?: string;
}): Promise<AuthActionResult> {
  if (!isLeaderboardConfigured()) {
    return { ok: false, error: 'Firebase config is not set up yet.' };
  }

  const email = params.email.trim();
  const cleanAlias = sanitizeAlias(params.alias);
  const customPhoto = (params.photoUrl || '').trim();

  if (!email || !email.includes('@')) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (params.password.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters.' };
  }
  if (!isValidAlias(cleanAlias)) {
    return {
      ok: false,
      error: 'Choose a unique username (2–16 chars, not "Anonymous").',
    };
  }
  if (customPhoto && !isValidPhotoUrl(customPhoto)) {
    return { ok: false, error: 'Invalid profile photo format or size.' };
  }

  try {
    const services = await getFirebaseServices();
    const { auth, authMod } = services;
    await auth.authStateReady();

    if (auth.currentUser?.isAnonymous) {
      await authMod.signOut(auth);
    }

    // Check username availability BEFORE creating the email Auth account
    const available = await isUsernameAvailableForUid(services, cleanAlias, '__new__');
    if (!available) {
      return {
        ok: false,
        error: `Username "${cleanAlias}" is already taken. Please choose another.`,
      };
    }

    const resolvedPhoto = customPhoto || (await computeGravatarUrl(email));
    const created = await authMod.createUserWithEmailAndPassword(auth, email, params.password);
    const user = created.user;

    try {
      await authMod.updateProfile(user, {
        displayName: cleanAlias,
        ...(safeHttpsPhoto(resolvedPhoto) ? { photoURL: resolvedPhoto } : {}),
      });
    } catch {
      // Non-fatal; authoritative profile lives in Firestore
    }

    await upsertProfileTransaction(services, user, {
      requestedAlias: cleanAlias,
      photoUrl: resolvedPhoto,
    });

    setStoredAlias(cleanAlias);
    const profile = await notifyAccountListeners();
    return { ok: true, profile };
  } catch (err) {
    return { ok: false, error: formatAuthError(err, 'Registration failed.') };
  }
}

export async function signInWithEmail(params: {
  email: string;
  password: string;
}): Promise<AuthActionResult> {
  if (!isLeaderboardConfigured()) {
    return { ok: false, error: 'Firebase config is not set up yet.' };
  }

  const email = params.email.trim();
  if (!email || !params.password) {
    return { ok: false, error: 'Enter both email and password.' };
  }

  try {
    const services = await getFirebaseServices();
    const { auth, authMod } = services;
    await auth.authStateReady();

    await authMod.signInWithEmailAndPassword(auth, email, params.password);
    const profile = await notifyAccountListeners();
    return { ok: true, profile };
  } catch (err) {
    return { ok: false, error: formatAuthError(err, 'Sign-in failed.') };
  }
}

export async function sendPasswordReset(email: string): Promise<{ ok: boolean; error?: string }> {
  if (!isLeaderboardConfigured()) {
    return { ok: false, error: 'Firebase config is not set up yet.' };
  }
  const cleanEmail = email.trim();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { ok: false, error: 'Enter your email address first.' };
  }

  try {
    const services = await getFirebaseServices();
    await services.authMod.sendPasswordResetEmail(services.auth, cleanEmail);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: formatAuthError(err, 'Could not send password reset email.') };
  }
}

export async function updateAccountProfile(params: {
  alias: string;
  photoUrl?: string;
}): Promise<AuthActionResult> {
  if (!isLeaderboardConfigured()) {
    return { ok: false, error: 'Firebase config is not set up yet.' };
  }

  const cleanAlias = sanitizeAlias(params.alias);
  if (!isValidAlias(cleanAlias)) {
    return {
      ok: false,
      error: 'Choose a unique username (2–16 chars, not "Anonymous").',
    };
  }
  if (params.photoUrl !== undefined && !isValidPhotoUrl(params.photoUrl)) {
    return { ok: false, error: 'Invalid profile photo format or size.' };
  }

  try {
    const services = await getFirebaseServices();
    const user = await getSignedInUser(services);
    if (!user) {
      return {
        ok: false,
        error: 'Please sign in with Google or Email first.',
      };
    }

    await upsertProfileTransaction(services, user, {
      requestedAlias: cleanAlias,
      photoUrl: params.photoUrl,
    });

    try {
      await services.authMod.updateProfile(user, {
        displayName: cleanAlias,
        ...(params.photoUrl !== undefined && safeHttpsPhoto(params.photoUrl)
          ? { photoURL: params.photoUrl }
          : {}),
      });
    } catch {
      // Ignore auth metadata sync errors
    }

    setStoredAlias(cleanAlias);
    const profile = await notifyAccountListeners();
    return { ok: true, profile };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not update profile.',
    };
  }
}

export async function signOutAccount(): Promise<void> {
  localStorage.removeItem(STORAGE_KEY_PLAYER_ID);
  localStorage.removeItem(STORAGE_KEY_ALIAS);

  if (isLeaderboardConfigured()) {
    try {
      const services = await getFirebaseServices();
      await services.authMod.signOut(services.auth);
    } catch {
      // Ignore sign-out errors
    }
  }
  await notifyAccountListeners();
}

export async function fetchLeaderboard(
  filter: LeaderboardFilter = 'all',
  limitCount = 25
): Promise<{ entries: LeaderboardEntry[]; totalCount: number }> {
  const services = await getFirebaseServices();
  const { db, fsMod } = services;
  await getSignedInUser(services);

  // Single-field where + orderBy on 'score' uses Firestore's built-in index (no composite index needed)
  const fetchSize = filter === 'all' ? limitCount : Math.max(100, limitCount * 4);
  const q = fsMod.query(
    fsMod.collection(db, LEADERBOARD_COLLECTION),
    fsMod.where('score', '>', 0),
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

  const rawAlias = sanitizeAlias(payload.alias ?? '');
  if (rawAlias && !isValidAlias(rawAlias)) {
    return {
      ok: false,
      isNewBest: false,
      error: 'Choose a unique username (2–16 chars, not "Anonymous").',
    };
  }

  try {
    const services = await getFirebaseServices();
    const user = await getSignedInUser(services);
    if (!user) {
      return {
        ok: false,
        isNewBest: false,
        error: 'Sign in with Google or Email to post scores to the leaderboard.',
      };
    }

    const outcome = await upsertProfileTransaction(services, user, {
      requestedAlias: rawAlias,
      photoUrl: payload.photoUrl,
      mergeScore: score,
      mergeMaxTile: maxTile,
      mergePowerups: usedPowerups,
    });

    setStoredAlias(outcome.entry.alias);
    void notifyAccountListeners();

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
