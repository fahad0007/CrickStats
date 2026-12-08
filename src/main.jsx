import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { LockKeyhole, LogIn, LogOut, ShieldCheck, X } from 'lucide-react';
import App from './App';
import { auth, db, firebaseReady } from './firebase';
import './style.css';

function Site() {
  const [user, setUser] = useState(null);
  const [admin, setAdmin] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [checking, setChecking] = useState(Boolean(auth));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, async current => {
      setUser(current);
      setAdmin(false);
      if (!current) { setChecking(false); return; }
      try {
        const snap = await getDoc(doc(db, 'admins', current.uid));
        setAdmin(snap.exists() && snap.data().active === true);
      } catch (e) { setError('Admin verification failed: ' + e.message); }
      setChecking(false);
    });
  }, []);

  const login = async e => {
    e.preventDefault(); setBusy(true); setError('');
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setLoginOpen(false); setPassword('');
    } catch (e) {
      setError(e.code === 'auth/invalid-credential' ? 'Email or Password is incorrect.' : e.message);
    } finally { setBusy(false); }
  };

  return <>
    <div className="publicTopbar">
      <span>{admin ? <><ShieldCheck size={15}/> Admin mode enabled</> : 'GullyStats · Public player records'}</span>
      {admin
        ? <button onClick={() => signOut(auth)}><LogOut size={15}/> Admin Logout</button>
        : <button onClick={() => { setError(''); setLoginOpen(true); }}><LockKeyhole size={15}/> Admin Login</button>}
    </div>
    {!firebaseReady && <div className="configNotice">Public demo mode · Firebase setup required for live cloud records and admin login.</div>}
    {checking ? <div className="loadingPublic">Loading player stats…</div> : <App adminMode={admin} />}
    {loginOpen && <div className="shade" onMouseDown={e => { if (e.target === e.currentTarget) setLoginOpen(false); }}>
      <form className="gateCard loginModal" onSubmit={login}>
        <button type="button" className="loginClose" onClick={() => setLoginOpen(false)} aria-label="Close"><X/></button>
        <div className="gateLogo">🏏 <b>GULLY<span>STATS</span></b></div>
        <div className="gateIcon"><LockKeyhole/></div><h1>Admin Login</h1>
        <p>Sign in to manage player profiles and match performances. Visitors can browse stats without logging in.</p>
        {!firebaseReady && <div className="gateError">Firebase config missing. Add your .env values first.</div>}
        <label>Email address<input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="admin@example.com"/></label>
        <label>Password<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required placeholder="Your password"/></label>
        {error && <div className="gateError">{error}</div>}
        <button className="gateButton" disabled={busy || !firebaseReady}>{busy ? 'Signing in…' : <><LogIn size={16}/> Sign in</>}</button>
        <small>Only approved admin accounts can access editing tools.</small>
      </form>
    </div>}
    {user && !admin && !checking && <div className="adminDenied">This account is not approved as an admin. <button onClick={() => signOut(auth)}>Sign out</button></div>}
  </>;
}

createRoot(document.getElementById('root')).render(<Site/>);
