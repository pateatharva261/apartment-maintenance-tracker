import { useState, type FormEvent } from 'react';
import { api } from '../api';
import { useAuth } from '../AuthContext';

type Method = 'otp' | 'invite' | 'password';

export function LoginPage({ code }: { code: string }) {
  const { login } = useAuth();
  const [owner, setOwner] = useState(Boolean(code));
  const [method, setMethod] = useState<Method>(code ? 'invite' : 'otp');
  const [identifier, setIdentifier] = useState('');
  const [sent, setSent] = useState(false);
  const [demo, setDemo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const otp = owner && method === 'otp';
  const invite = owner && method === 'invite';
  function switchTo(isOwner: boolean, option: Method) {
    setOwner(isOwner);
    setMethod(option);
    setSent(false);
    setDemo('');
    setError('');
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const field = (name: string) => String(form.get(name) ?? '');
    setBusy(true);
    setError('');
    try {
      if (otp && !sent) {
        const result = await api.requestOtp(identifier);
        setDemo(result.devOtp ?? '');
        setSent(true);
        return;
      }
      const session = invite
        ? await api.acceptInvite(field('inviteCode').trim(), field('password'))
        : otp
          ? await api.verifyOtp(identifier, field('otp'))
          : await api.login(owner ? 'owner' : 'manager', identifier, field('password'));
      history.replaceState(null, '', location.pathname);
      login(session);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login-wrap">
      <section className="panel login-card">
        <div className="brand">
          <span className="brand-mark">h</span>
          <span>
            haven<span className="brand-period">.</span>
            <small>RESIDENCE MANAGER</small>
          </span>
        </div>
        <h1>{invite ? 'Activate your account' : 'Welcome back'}</h1>
        <p className="modal-copy">
          {owner
            ? 'Access your home, dues and repair requests.'
            : 'Manage your building and monthly collections.'}
        </p>
        <div className="login-tabs">
          <button disabled={busy} aria-pressed={!owner} onClick={() => switchTo(false, 'password')}>
            Residence Manager
          </button>
          <button disabled={busy} aria-pressed={owner} onClick={() => switchTo(true, 'otp')}>
            Flat Owner
          </button>
        </div>
        {owner && (
          <div className="auth-methods">
            {(['otp', 'invite', 'password'] as const).map((key) => (
              <button
                key={key}
                disabled={busy}
                aria-pressed={method === key}
                onClick={() => switchTo(true, key)}
              >
                {key === 'otp' ? 'OTP Login' : key === 'invite' ? 'Accept Invite' : 'Password'}
              </button>
            ))}
          </div>
        )}
        <form className="modal-form" key={String(owner) + method} onSubmit={submit}>
          {invite ? (
            <label>
              INVITE CODE
              <input required name="inviteCode" defaultValue={code} autoComplete="off" />
            </label>
          ) : (
            <label>
              EMAIL OR PHONE
              <input
                required
                name="identifier"
                autoComplete="username"
                placeholder="Registered email or phone"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  setSent(false);
                  setDemo('');
                }}
              />
            </label>
          )}
          {otp ? (
            sent && (
              <>
                {demo && (
                  <div className="alert alert-success" role="status">
                    Demo OTP <strong>{demo}</strong> · Valid for 5 minutes
                  </div>
                )}
                <label>
                  6-DIGIT OTP
                  <input
                    autoFocus
                    required
                    inputMode="numeric"
                    maxLength={6}
                    pattern="[0-9]{6}"
                    name="otp"
                    autoComplete="one-time-code"
                  />
                </label>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    setSent(false);
                    setDemo('');
                  }}
                >
                  Request a new code
                </button>
              </>
            )
          ) : (
            <label>
              {invite ? 'NEW PASSWORD' : 'PASSWORD'}
              <input
                type="password"
                name="password"
                required
                minLength={invite ? 8 : 1}
                autoComplete={invite ? 'new-password' : 'current-password'}
                placeholder={invite ? 'At least 8 characters' : ''}
              />
            </label>
          )}
          {error && (
            <div role="alert" className="alert alert-error">
              {error}
            </div>
          )}
          <button className="button button-primary full-button" disabled={busy}>
            {busy
              ? 'Please wait…'
              : invite
                ? 'Set Password & Sign In'
                : otp
                  ? sent
                    ? 'Verify OTP'
                    : 'Request OTP'
                  : 'Sign In'}
          </button>
        </form>
      </section>
    </main>
  );
}
