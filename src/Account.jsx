import { useState } from 'react';
import { supabase } from './lib/cloud.js';
import { SYNC_KEY, freshData } from './lib/store.js';

export default function Account({ cloud, setData }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');

  const signIn = async (create) => {
    setMessage('');
    const credentials = { email: email.trim(), password };
    const { data, error } = create
      ? await supabase.auth.signUp(credentials)
      : await supabase.auth.signInWithPassword(credentials);
    if (error) setMessage(error.message);
    else if (!data.session) setMessage('Check your email to confirm the account.');
  };

  const signOut = async () => {
    // Don't discard changes that haven't reached the server.
    await cloud.sync();
    if (!(await cloud.sync())) return setMessage('Connect to the internet before signing out, so nothing is lost.');
    await supabase.auth.signOut({ scope: 'local' });
    localStorage.removeItem(SYNC_KEY);
    setData(freshData());
  };

  return (
    <section className="panel padded">
      <h2>Account</h2>
      {cloud.user ? (
        <>
          <p className="muted">Signed in as {cloud.user.email}. {cloud.status}</p>
          <button className="secondary" onClick={signOut}>Sign out</button>
        </>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); signIn(false); }}>
          <p className="muted">Sign in to sync across devices and share lists.</p>
          <label>Email<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label>Password<input type="password" required minLength={8} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          <button className="primary">Sign in</button>
          <button type="button" className="secondary" onClick={(e) => e.target.form.reportValidity() && signIn(true)}>Create account</button>
        </form>
      )}
      {message && <p className="muted" role="status">{message}</p>}
    </section>
  );
}
