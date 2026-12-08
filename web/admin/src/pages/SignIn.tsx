import { useState, type FormEvent } from "react";
import { useDb } from "../db";
import { saveMe, type Me } from "../auth";

interface SignInResult {
  token: string;
  display_name: string;
  user_id: number;
  role: string;
  caps: string[];
}

export function SignIn({ onSignedIn }: { onSignedIn: (me: Me) => void }) {
  const db = useDb();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!login.trim() || !password) {
      setError("Enter your username or email address and password.");
      return;
    }
    setBusy(true);
    const run = db.run.sign_in.start({ login: login.trim(), password });
    const outcome = await run.done;
    if (!outcome.ok) {
      setBusy(false);
      setError(outcome.error?.message ?? "Sign-in failed.");
      return;
    }
    const r = outcome.value as SignInResult;
    const me: Me = { token: r.token, userId: r.user_id, displayName: r.display_name, role: r.role, caps: r.caps ?? [] };
    saveMe(me);
    await db.reconnect();
    setBusy(false);
    onSignedIn(me);
  }

  return (
    <div className="login">
      <div className="login-box">
        <h1 className="login-brand">Press</h1>
        {error && (
          <div className="login-error" role="alert">
            <strong>Error:</strong> {error}
          </div>
        )}
        <form className="login-form" onSubmit={submit}>
          <label htmlFor="user_login">Username or Email Address</label>
          <input id="user_login" className="input" autoComplete="username" autoFocus
            value={login} onChange={(e) => setLogin(e.target.value)} />
          <label htmlFor="user_pass">Password</label>
          <input id="user_pass" className="input" type="password" autoComplete="current-password"
            value={password} onChange={(e) => setPassword(e.target.value)} />
          <p className="login-submit">
            <button type="submit" className="button button-primary button-large" disabled={busy}>
              {busy ? "Logging in…" : "Log In"}
            </button>
          </p>
        </form>
        <p className="login-hint">Every existing user signs in with the shared password <code>demo</code>.</p>
      </div>
    </div>
  );
}
