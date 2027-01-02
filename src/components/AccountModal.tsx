import React, { useEffect, useRef, useState } from 'react';
import { CloseIcon3D, CheckIcon3D } from './Icons3D';
import { UserAvatar } from './UserAvatar';
import { compressProfileImage, computeGravatarUrl } from '../utils/avatar';
import {
  AccountProfile,
  isLeaderboardConfigured,
  isValidAlias,
  preloadLeaderboardServices,
  registerWithEmail,
  sanitizeAlias,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signOutAccount,
  updateAccountProfile,
} from '../utils/leaderboard';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  account: AccountProfile;
}

type AuthTab = 'register' | 'login';

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  onClose,
  account,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const configured = isLeaderboardConfigured();

  const [tab, setTab] = useState<AuthTab>('register');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [alias, setAlias] = useState<string>(() => account.alias);
  const [customPhotoUrl, setCustomPhotoUrl] = useState<string | undefined>(undefined);
  const [gravatarUrl, setGravatarUrl] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (configured) {
      preloadLeaderboardServices();
    }
    setAlias(account.alias || '');
    setCustomPhotoUrl(account.isSignedIn ? account.photoUrl : undefined);
    setPassword('');
    setFeedback(null);
  }, [isOpen, configured, account.isSignedIn, account.alias, account.photoUrl]);

  // Preview email Gravatar live while filling out email registration (unless custom image chosen)
  useEffect(() => {
    if (!isOpen || account.isSignedIn || tab !== 'register') return;
    const trimmed = email.trim();
    if (!trimmed.includes('@')) {
      setGravatarUrl('');
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      void computeGravatarUrl(trimmed).then((url) => {
        if (!cancelled) setGravatarUrl(url);
      });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, account.isSignedIn, tab, email]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusy(true);
    setFeedback(null);
    try {
      const compressed = await compressProfileImage(file);
      setCustomPhotoUrl(compressed);
      setFeedback({ type: 'success', text: 'Photo ready! Save to apply it to your profile.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not process image.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!configured || busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await signInWithGoogle();
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error || 'Google sign-in failed.' });
      } else {
        setFeedback({
          type: 'success',
          text: res.profile?.alias
            ? `Signed in as "${res.profile.alias}"!`
            : 'Signed in with Google! Pick a unique username below.',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configured || busy) return;

    setBusy(true);
    setFeedback(null);
    try {
      if (tab === 'register') {
        const res = await registerWithEmail({
          email,
          password,
          alias,
          photoUrl: customPhotoUrl,
        });
        if (!res.ok) {
          setFeedback({ type: 'error', text: res.error || 'Could not create account.' });
        } else {
          setPassword('');
          setFeedback({
            type: 'success',
            text: `Welcome, "${res.profile?.alias}"! Account synced to leaderboard.`,
          });
        }
      } else {
        const res = await signInWithEmail({ email, password });
        if (!res.ok) {
          setFeedback({ type: 'error', text: res.error || 'Sign-in failed.' });
        } else {
          setPassword('');
          setFeedback({
            type: 'success',
            text: `Signed in${res.profile?.alias ? ` as "${res.profile.alias}"` : ''}!`,
          });
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!configured || busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await sendPasswordReset(email);
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error || 'Could not send reset email.' });
      } else {
        setFeedback({
          type: 'success',
          text: `Password reset email sent to ${email.trim()}. Check spam too.`,
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSignedInProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configured || busy) return;

    const clean = sanitizeAlias(alias);
    if (!isValidAlias(clean)) {
      setFeedback({
        type: 'error',
        text: 'Choose a unique username (2–16 chars, not "Anonymous").',
      });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const res = await updateAccountProfile({
        alias: clean,
        photoUrl: customPhotoUrl ?? account.photoUrl,
      });
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error || 'Could not update profile.' });
      } else {
        setAlias(clean);
        setFeedback({ type: 'success', text: 'Profile updated across the leaderboard!' });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleUseEmailGravatar = async () => {
    if (!account.email) return;
    const url = await computeGravatarUrl(account.email);
    setCustomPhotoUrl(url);
    setFeedback({ type: 'success', text: 'Loaded email avatar. Click Save Profile to apply.' });
  };

  const handleSignOut = async () => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await signOutAccount();
      setCustomPhotoUrl(undefined);
      setAlias('');
      setEmail('');
      setPassword('');
      setFeedback({ type: 'success', text: 'Signed out cleanly.' });
    } finally {
      setBusy(false);
    }
  };

  const activePhotoPreview = account.isSignedIn
    ? customPhotoUrl !== undefined
      ? customPhotoUrl
      : account.photoUrl
    : customPhotoUrl || gravatarUrl;

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="account-modal-title">
      <div className="modal-card account-modal-card modal-pop" ref={panelRef}>
        <div className="theme-modal-header">
          <div className="theme-title-wrap">
            <UserAvatar
              alias={account.isSignedIn ? account.alias || account.email : 'Guest'}
              photoUrl={activePhotoPreview}
              size={30}
            />
            <h3 id="account-modal-title">
              {account.isSignedIn ? 'Your Player Profile' : 'Player Account'}
            </h3>
          </div>
          <button
            type="button"
            className="icon-btn-round"
            onClick={onClose}
            aria-label="Close account dialog"
          >
            <CloseIcon3D size={18} />
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={handleFileChange}
        />

        {!configured ? (
          <div className="leaderboard-empty-state">
            <p className="leaderboard-empty-title">Firebase Not Connected Yet</p>
            <p className="leaderboard-empty-desc">
              Enable <strong>Google</strong> &amp; <strong>Email/Password</strong> in Firebase Authentication, publish Firestore Rules, fill <code>.env</code>, and run <code>npm run build</code>.
            </p>
          </div>
        ) : account.isSignedIn ? (
          <>
            <div className="account-profile-banner">
              <UserAvatar
                alias={alias || account.alias || account.email}
                photoUrl={activePhotoPreview}
                size={60}
              />
              <div className="account-profile-meta">
                <span className="account-email">{account.email || 'Connected Account'}</span>
                <div className="account-badges-row">
                  <span className="account-provider-pill">
                    {account.provider === 'google' ? 'Google Account' : 'Email Account'}
                  </span>
                  <span className="account-best-pill">
                    Cloud Best: {account.cloudBestScore.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            <form className="account-form" onSubmit={handleSaveSignedInProfile}>
              <label className="account-field">
                <span className="account-field-label">Unique Username</span>
                <input
                  type="text"
                  className="leaderboard-input"
                  placeholder="Unique handle (2-16 chars)"
                  value={alias}
                  maxLength={16}
                  onChange={(e) => setAlias(e.target.value)}
                />
              </label>

              <div className="account-photo-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-compact"
                  disabled={busy}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Change Photo
                </button>
                {account.email && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-compact"
                    disabled={busy}
                    onClick={handleUseEmailGravatar}
                  >
                    Email Avatar
                  </button>
                )}
                {activePhotoPreview && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-compact"
                    disabled={busy}
                    onClick={() => setCustomPhotoUrl('')}
                  >
                    Use Initials
                  </button>
                )}
              </div>

              {feedback && (
                <div className={`leaderboard-feedback ${feedback.type}`}>
                  {feedback.type === 'success' && <CheckIcon3D size={15} />}
                  <span>{feedback.text}</span>
                </div>
              )}

              <div className="account-footer-actions">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={busy || !isValidAlias(alias)}
                >
                  {busy ? 'Saving...' : 'Save Profile'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={busy}
                  onClick={handleSignOut}
                >
                  Sign Out
                </button>
              </div>
            </form>
          </>
        ) : (
          <>
            <p className="theme-modal-desc">
              Sign in with Google or Email to claim a unique custom username, display your profile photo, and post your scores to the Global Leaderboard. Guests can still play locally anytime!
            </p>

            <button
              type="button"
              className="btn btn-google btn-block"
              disabled={busy}
              onClick={handleGoogleSignIn}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12Z" />
              </svg>
              <span>Continue with Google (Email + Photo)</span>
            </button>

            <div className="account-divider">
              <span>or use email</span>
            </div>

            <div className="theme-filter-tabs" role="tablist" aria-label="Email authentication mode">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'register'}
                className={`theme-filter-pill ${tab === 'register' ? 'active' : ''}`}
                onClick={() => {
                  setTab('register');
                  setFeedback(null);
                }}
              >
                Create Account
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'login'}
                className={`theme-filter-pill ${tab === 'login' ? 'active' : ''}`}
                onClick={() => {
                  setTab('login');
                  setFeedback(null);
                }}
              >
                Sign In
              </button>
            </div>

            <form className="account-form" onSubmit={handleEmailSubmit}>
              <label className="account-field">
                <span className="account-field-label">Email</span>
                <input
                  type="email"
                  className="leaderboard-input"
                  placeholder="you@example.com"
                  value={email}
                  required
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>

              <label className="account-field">
                <span className="account-field-label">Password</span>
                <input
                  type="password"
                  className="leaderboard-input"
                  placeholder="At least 6 characters"
                  value={password}
                  minLength={6}
                  required
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>

              {tab === 'register' && (
                <>
                  <label className="account-field">
                    <span className="account-field-label">Unique Username</span>
                    <input
                      type="text"
                      className="leaderboard-input"
                      placeholder="Unique handle (2-16 chars)"
                      value={alias}
                      maxLength={16}
                      required
                      onChange={(e) => setAlias(e.target.value)}
                    />
                  </label>

                  <div className="account-photo-picker-row">
                    <UserAvatar
                      alias={alias || email || 'Player'}
                      photoUrl={customPhotoUrl || gravatarUrl}
                      size={42}
                    />
                    <div className="account-photo-picker-info">
                      <span className="account-field-label">Profile Photo (Optional)</span>
                      <span className="account-photo-hint">
                        Upload a photo or auto-use your email&apos;s Gravatar / initials.
                      </span>
                    </div>
                    <div className="account-photo-picker-btns">
                      <button
                        type="button"
                        className="btn btn-secondary btn-compact"
                        disabled={busy}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        Upload
                      </button>
                      {customPhotoUrl && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-compact"
                          disabled={busy}
                          onClick={() => setCustomPhotoUrl(undefined)}
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}

              {feedback && (
                <div className={`leaderboard-feedback ${feedback.type}`}>
                  {feedback.type === 'success' && <CheckIcon3D size={15} />}
                  <span>{feedback.text}</span>
                </div>
              )}

              <button
                type="submit"
                className="btn btn-primary btn-block"
                disabled={busy}
              >
                {busy
                  ? 'Please wait...'
                  : tab === 'register'
                  ? 'Create Account'
                  : 'Sign In'}
              </button>

              {tab === 'login' && (
                <button
                  type="button"
                  className="account-link-btn"
                  disabled={busy}
                  onClick={handleForgotPassword}
                >
                  Forgot password? Send reset email
                </button>
              )}
            </form>
          </>
        )}
      </div>
    </div>
  );
};
