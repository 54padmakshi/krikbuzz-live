import { useEffect, useMemo, useState } from 'react';
import { useMatchSocket } from './hooks/useMatchSocket';

const API_BASE = import.meta.env.VITE_API_URL || '';
const MATCH_ID = 'demo';

export default function App() {
  const { balls, connected } = useMatchSocket(MATCH_ID);
  const [tab, setTab] = useState('feed');
  const [token, setToken] = useState(() => localStorage.getItem('kb_token') || '');
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('kb_user');
    return saved ? JSON.parse(saved) : null;
  });

  // Auth form
  const [authMode, setAuthMode] = useState('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMsg, setAuthMsg] = useState('');

  // Feature states
  const [bucket, setBucket] = useState('6-10');
  const [predMsg, setPredMsg] = useState('');
  const [leaderboard, setLeaderboard] = useState([]);
  const [chatText, setChatText] = useState('');
  const [chatLog, setChatLog] = useState([]);
  const [chatMsg, setChatMsg] = useState('');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [askLoading, setAskLoading] = useState(false);

  // Derived scoreboard from live sequenced balls
  const scoreboard = useMemo(() => {
    let runs = 0;
    let wickets = 0;
    let legalBalls = 0;
    let innings = 1;
    let lastOver = 1;

    for (const b of balls) {
      runs += (b.runs || 0) + (b.extras || 0);
      if (b.isWicket) wickets += 1;
      if (b.isLegal) legalBalls += 1;
      innings = b.innings || 1;
      lastOver = b.over || 1;
    }

    const overs = `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
    const runRate = legalBalls > 0 ? ((runs / legalBalls) * 6).toFixed(2) : '0.00';
    return { runs, wickets, overs, runRate, innings, nextOver: lastOver + 1 };
  }, [balls]);

  useEffect(() => {
    if (tab === 'leaderboard') {
      fetch(`${API_BASE}/api/matches/${MATCH_ID}/leaderboard`)
        .then((r) => r.json())
        .then((d) => setLeaderboard(d.leaderboard || []))
        .catch(() => {});
    }
  }, [tab]);

  async function handleAuth(e) {
    e.preventDefault();
    setAuthMsg('');
    const endpoint = authMode === 'signup' ? '/api/auth/signup' : '/api/auth/login';
    const body = authMode === 'signup' ? { name, email, password } : { email, password };
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) return setAuthMsg(data.error || 'Auth failed');
    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('kb_token', data.token);
    localStorage.setItem('kb_user', JSON.stringify(data.user));
    setAuthMsg(`Signed in as ${data.user.name}`);
  }

  function logout() {
    setToken('');
    setUser(null);
    localStorage.removeItem('kb_token');
    localStorage.removeItem('kb_user');
  }

  async function submitPrediction() {
    setPredMsg('');
    if (!token) return setPredMsg('Sign in first to predict.');
    const res = await fetch(`${API_BASE}/api/matches/${MATCH_ID}/predictions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        innings: scoreboard.innings,
        over: scoreboard.nextOver,
        bucket,
      }),
    });
    const data = await res.json();
    setPredMsg(res.ok ? `Predicted ${bucket} for over ${scoreboard.nextOver}!` : data.error);
  }

  async function sendChat(e) {
    e.preventDefault();
    setChatMsg('');
    if (!token) return setChatMsg('Sign in first to chat.');
    const res = await fetch(`${API_BASE}/api/matches/${MATCH_ID}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ text: chatText }),
    });
    const data = await res.json();
    if (!res.ok) return setChatMsg(data.error || 'Message blocked');
    setChatLog((prev) => [data.message, ...prev]);
    setChatText('');
  }

  async function askMatch(e) {
    e.preventDefault();
    setAskLoading(true);
    setAnswer('');
    try {
      const res = await fetch(`${API_BASE}/api/matches/${MATCH_ID}/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      });
      const data = await res.json();
      setAnswer(data.answer || data.error || 'No answer');
    } finally {
      setAskLoading(false);
    }
  }

  const recentBalls = [...balls].reverse().slice(0, 30);

  return (
    <div style={{ maxWidth: 480, margin: '0 auto', fontFamily: 'system-ui, sans-serif', padding: 16 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h1 style={{ fontSize: 20, margin: 0 }}>Krikbuzz Live</h1>
        <span style={{ fontSize: 12, padding: '4px 8px', borderRadius: 12, background: connected ? '#dcfce7' : '#fee2e2', color: connected ? '#166534' : '#991b1b' }}>
          {connected ? 'LIVE' : 'Reconnecting...'}
        </span>
      </header>

      {/* Scoreboard */}
      <section style={{ background: '#0f172a', color: '#fff', borderRadius: 12, padding: 16, marginBottom: 16 }}>
        <div style={{ fontSize: 12, opacity: 0.8 }}>IND vs AUS • Innings {scoreboard.innings}</div>
        <div style={{ fontSize: 32, fontWeight: 700, margin: '4px 0' }}>
          {scoreboard.runs}/{scoreboard.wickets}
          <span style={{ fontSize: 16, fontWeight: 400, marginLeft: 10, opacity: 0.85 }}>
            ({scoreboard.overs} ov)
          </span>
        </div>
        <div style={{ fontSize: 13, opacity: 0.85 }}>CRR: {scoreboard.runRate} • Balls: {balls.length}</div>
      </section>

      {/* Tabs */}
      <nav style={{ display: 'flex', gap: 6, marginBottom: 16, overflowX: 'auto' }}>
        {['feed', 'predict', 'leaderboard', 'chat', 'ask', 'auth'].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              padding: '6px 12px',
              borderRadius: 8,
              border: '1px solid #cbd5e1',
              background: tab === t ? '#0f172a' : '#fff',
              color: tab === t ? '#fff' : '#0f172a',
              textTransform: 'capitalize',
              cursor: 'pointer',
            }}
          >
            {t}
          </button>
        ))}
      </nav>

      {/* Feed */}
      {tab === 'feed' && (
        <div>
          {recentBalls.length === 0 ? (
            <p style={{ color: '#64748b' }}>Waiting for live deliveries...</p>
          ) : (
            recentBalls.map((b) => (
              <div key={b.seq} style={{ borderBottom: '1px solid #e2e8f0', padding: '10px 0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                  <span>Ov {b.over}.{b.ballInOver} • {b.bowler} to {b.batter}</span>
                  <span>
                    {b.isWicket ? 'W' : b.runs + b.extras}
                    {b.extraType !== 'none' ? ` (${b.extraType})` : ''}
                  </span>
                </div>
                {b.commentary && <div style={{ fontSize: 13, color: '#334155', marginTop: 4 }}>{b.commentary}</div>}
              </div>
            ))
          )}
        </div>
      )}

      {/* Predictions */}
      {tab === 'predict' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>Predict runs for <strong>Over {scoreboard.nextOver}</strong> (Innings {scoreboard.innings}):</div>
          <div style={{ display: 'flex', gap: 8 }}>
            {['0-5', '6-10', '11+'].map((opt) => (
              <button
                key={opt}
                onClick={() => setBucket(opt)}
                style={{
                  flex: 1,
                  padding: 10,
                  borderRadius: 8,
                  border: bucket === opt ? '2px solid #0f172a' : '1px solid #cbd5e1',
                  fontWeight: bucket === opt ? 700 : 400,
                }}
              >
                {opt}
              </button>
            ))}
          </div>
          <button onClick={submitPrediction} style={{ padding: 10, borderRadius: 8, background: '#0f172a', color: '#fff', border: 'none' }}>
            Lock Prediction
          </button>
          {predMsg && <div style={{ fontSize: 13, color: '#0f172a' }}>{predMsg}</div>}
        </div>
      )}

      {/* Leaderboard */}
      {tab === 'leaderboard' && (
        <div>
          {leaderboard.length === 0 ? (
            <p style={{ color: '#64748b' }}>No predictions scored yet.</p>
          ) : (
            leaderboard.map((row, i) => (
              <div key={row._id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #e2e8f0' }}>
                <span>#{i + 1} {row.name}</span>
                <strong>{row.points} pts</strong>
              </div>
            ))
          )}
        </div>
      )}

      {/* Chat */}
      {tab === 'chat' && (
        <div>
          <form onSubmit={sendChat} style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
            <input
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Say something..."
              style={{ flex: 1, padding: 8, borderRadius: 8, border: '1px solid #cbd5e1' }}
            />
            <button type="submit" style={{ padding: '8px 14px', borderRadius: 8, background: '#0f172a', color: '#fff', border: 'none' }}>
              Send
            </button>
          </form>
          {chatMsg && <div style={{ fontSize: 13, color: '#b91c1c', marginBottom: 8 }}>{chatMsg}</div>}
          {chatLog.map((m) => (
            <div key={m._id} style={{ padding: '6px 0', borderBottom: '1px solid #e2e8f0' }}>
              <strong>{m.userName}:</strong> {m.text}
            </div>
          ))}
        </div>
      )}

      {/* Ask the match */}
      {tab === 'ask' && (
        <div>
          <form onSubmit={askMatch} style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Who is the top scorer?"
              style={{ flex: 1, padding: 8, borderRadius: 8, border: '1px solid #cbd5e1' }}
            />
            <button type="submit" disabled={askLoading} style={{ padding: '8px 14px', borderRadius: 8, background: '#0f172a', color: '#fff', border: 'none' }}>
              {askLoading ? '...' : 'Ask'}
            </button>
          </form>
          {answer && <div style={{ background: '#f8fafc', padding: 12, borderRadius: 8, border: '1px solid #e2e8f0' }}>{answer}</div>}
        </div>
      )}

      {/* Auth */}
      {tab === 'auth' && (
        <div>
          {user ? (
            <div>
              <p>Logged in as <strong>{user.name}</strong> ({user.role})</p>
              <button onClick={logout} style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid #cbd5e1' }}>Logout</button>
            </div>
          ) : (
            <form onSubmit={handleAuth} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" onClick={() => setAuthMode('signup')} style={{ flex: 1, padding: 6 }}>Sign up</button>
                <button type="button" onClick={() => setAuthMode('login')} style={{ flex: 1, padding: 6 }}>Login</button>
              </div>
              {authMode === 'signup' && (
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" required style={{ padding: 8 }} />
              )}
              <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" type="email" required style={{ padding: 8 }} />
              <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" type="password" required style={{ padding: 8 }} />
              <button type="submit" style={{ padding: 10, background: '#0f172a', color: '#fff', border: 'none', borderRadius: 8 }}>
                {authMode === 'signup' ? 'Create Account' : 'Log In'}
              </button>
              {authMsg && <div style={{ fontSize: 13 }}>{authMsg}</div>}
            </form>
          )}
        </div>
      )}
    </div>
  );
}