import React, { useEffect, useState } from 'react'; import { Activity, Users, Plus, Search, Trophy, Target, Edit3, Trash2, X, Save, ChevronRight, BarChart3, CalendarDays, Medal } from 'lucide-react'; 
import logo1 from "../Logo1.png"
import { db, firebaseReady } from './firebase'; import { collection, doc, setDoc, onSnapshot, writeBatch } from 'firebase/firestore';
import TwosOnly from './TwosOnly';
const blank = { id: '', name: '', team: '', role: 'Batsman', jersey: '', matches: 0, innings: 0, runs: 0, balls: 0, fours: 0, sixes: 0, notOut: 0, highScore: 0, wickets: 0, overs: 0, conceded: 0, catches: 0 };
const emptyRecord = { playerId: '', date: new Date().toISOString().slice(0, 10), opponent: '', runs: 0, balls: 0, fours: 0, sixes: 0, notOut: false, wickets: 0, overs: 0, conceded: 0, catches: 0, result: 'Won' };
const n = x => Number(x) || 0, oversToBalls = x => Math.floor(n(x)) * 6 + Math.round((n(x) % 1) * 10), ballsToOvers = x => Math.floor(x / 6) + (x % 6) / 10, avg = p => p.innings - p.notOut > 0 ? (p.runs / (p.innings - p.notOut)).toFixed(2) : '—', sr = p => p.balls ? (p.runs / p.balls * 100).toFixed(1) : '—', eco = p => oversToBalls(p.overs) ? (p.conceded / (oversToBalls(p.overs) / 6)).toFixed(2) : '—';
export default function App({ adminMode = false }) {
    const [players, S] = useState([]), [records, R] = useState([]), [page, P] = useState('overview'), [active, A] = useState(null), [search, Q] = useState(''), [filter, F] = useState('All'), [modal, M] = useState(''), [form, B] = useState(blank), [entry, E] = useState(emptyRecord), [toast, T] = useState('');
    const [showTwosOnly, setShowTwosOnly] = useState(false);

const [sortBy, setSortBy] = useState('runs');

    useEffect(() => { if (!db) return; const a = onSnapshot(collection(db, 'players'), s => S(s.docs.map(d => d.data())), e => msg('Player sync error: ' + e.message)); const b = onSnapshot(collection(db, 'playerMatches'), s => R(s.docs.map(d => d.data())), e => msg('Match sync error: ' + e.message)); return () => { a(); b() } }, []);
    const msg = x => { T(x); setTimeout(() => T(''), 3200) }, saveCloud = async p => { await setDoc(doc(db, 'players', p.id), p) };
    const list = players
    .filter(p =>
        (p.name + p.team + p.id)
            .toLowerCase()
            .includes(search.toLowerCase()) &&
        (filter === 'All' || p.team === filter)
    )
    .sort((a, b) => {
        switch (sortBy) {
            case 'runs':
                return n(b.runs) - n(a.runs);

            case 'average':
                return (n(b.innings) - n(b.notOut) > 0
                    ? n(b.runs) / (n(b.innings) - n(b.notOut))
                    : -1) -
                    (n(a.innings) - n(a.notOut) > 0
                    ? n(a.runs) / (n(a.innings) - n(a.notOut))
                    : -1);

            case 'strikeRate':
                return (n(b.balls) > 0
                    ? n(b.runs) / n(b.balls) * 100
                    : -1) -
                    (n(a.balls) > 0
                    ? n(a.runs) / n(a.balls) * 100
                    : -1);

            case 'wickets':
                return n(b.wickets) - n(a.wickets);

            case 'matches':
                return n(b.matches) - n(a.matches);

            case 'recent':
                return b.id.localeCompare(a.id);

            default:
                return n(b.runs) - n(a.runs);
        }
    });
    const openNew = () => { B({ ...blank }); M('player') }, openEdit = p => { B({ ...p }); M('player') };
    const savePlayer = async () => { if (!adminMode) return msg('Admin login required'); if (!form.name.trim()) return msg('Player name is required'); let p = { ...form, id: form.id || 'GS' + Date.now().toString().slice(-6) }; try { await saveCloud(p) } catch (e) { msg('Firebase error: ' + e.message); return } M(''); A(p.id); msg('Player saved') };
    const addPerformance = async () => { if (!adminMode) return msg('Admin login required'); let p = players.find(x => x.id === entry.playerId); if (!p || !entry.opponent.trim()) return msg('Select a player and enter opponent'); let r = { ...entry, id: 'MR' + Date.now() }; let updated = { ...p, matches: n(p.matches) + 1, innings: n(p.innings) + (n(r.balls) > 0 ? 1 : 0), runs: n(p.runs) + n(r.runs), balls: n(p.balls) + n(r.balls), fours: n(p.fours) + n(r.fours), sixes: n(p.sixes) + n(r.sixes), notOut: n(p.notOut) + (r.notOut ? 1 : 0), highScore: Math.max(n(p.highScore), n(r.runs)), wickets: n(p.wickets) + n(r.wickets), overs: ballsToOvers(oversToBalls(p.overs) + oversToBalls(r.overs)), conceded: n(p.conceded) + n(r.conceded), catches: n(p.catches) + n(r.catches) }; try { const batch = writeBatch(db); batch.set(doc(db, 'players', p.id), updated); batch.set(doc(db, 'playerMatches', r.id), r); await batch.commit() } catch (e) { msg('Firebase error: ' + e.message); return } M(''); msg('Match stats added to player career') };
    const remove = async p => { if (!adminMode) return msg('Admin login required'); if (!confirm('Delete this player and all their match records? This cannot be undone.')) return; try { const batch = writeBatch(db); batch.delete(doc(db, 'players', p.id)); records.filter(r => r.playerId === p.id).forEach(r => batch.delete(doc(db, 'playerMatches', r.id))); await batch.commit(); if (active === p.id) A(null); msg('Player and match records deleted') } catch (e) { msg('Delete failed: ' + e.message) } };
    const p = players.find(x => x.id === active), history = records.filter(x => x.playerId === active).sort((a, b) => b.date.localeCompare(a.date)), topRuns = [...players].sort((a, b) => b.runs - a.runs).slice(0, 5), topW = [...players].sort((a, b) => b.wickets - a.wickets).slice(0, 5);
    const newEntry = id => { E({ ...emptyRecord, playerId: id || players[0]?.id || '' }); M('record') };

    const matchSR = r =>
    n(r.balls) > 0
        ? (n(r.runs) / n(r.balls) * 100).toFixed(1)
        : '—';
    
    if (showTwosOnly) {
        return (
            <TwosOnly
                adminMode={adminMode}
                onBack={() => setShowTwosOnly(false)}
            />
        );
    }
    return <div className="app"><aside><div className="logo"><div> <img src={logo1} alt="Cricket Logo" className="logo-img" /></div><section><b>CRICK<span>STATS</span></b><small>PLAYER RECORD BOOK</small></section></div><label className="sideTitle">MENU</label>{[['overview', BarChart3, 'Overview'], ['players', Users, 'Players'], ['records', Trophy, 'Match entries']].map(([id, I, t]) => <button className={page === id ? 'selected' : ''} onClick={() => { P(id); A(null) }}><I size={17} />{t}</button>)}<button
        onClick={() => setShowTwosOnly(true)}
        style={{
            // color: '#c7ff4b',
            // border: '1px solid rgba(199,255,75,0.25)',
            marginTop: '8px'
        }}
    >
        <Target size={17} />
        Twos Only
    </button>
        <div className="sync"><i className={firebaseReady ? 'on' : ''} /><div><b>{firebaseReady ? 'Firebase connected' : 'Firebase not configured'}</b><small>{firebaseReady ? 'Cloud sync enabled' : 'Add .env to connect'}</small></div></div>
        </aside>
        <main><header><div><small>CRICK CRICKET / {active ? 'PLAYER PROFILE' : page.toUpperCase()}</small><h1>{active ? 'Player profile' : page === 'overview' ? 'Player records dashboard' : page === 'players' ? 'Player directory' : 'Match performance log'}</h1></div>{adminMode && <button className="primary" onClick={() => page === 'records' ? newEntry(active) : openNew()} disabled={page === 'records' && !players.length}><Plus size={16} />{page === 'records' ? 'Add match stats' : 'Register player'}</button>}</header>
            {page === 'overview' && !active && <><div className="hero"><small>THE HOME OF CRICKET RECORDS</small><h2>One player. Every match.<br /><em>Every record matters.</em></h2><p>Track individual batting, bowling and fielding performance across matches.</p></div><div className="metrics"><div><small>REGISTERED PLAYERS</small><b>{players.length}</b><span><Users size={13} /> Player profiles</span></div><div><small>TOTAL CAREER RUNS</small><b>{players.reduce((a, x) => a + n(x.runs), 0)}</b><span><Activity size={13} /> All players</span></div><div><small>TOTAL WICKETS</small><b>{players.reduce((a, x) => a + n(x.wickets), 0)}</b><span><Target size={13} /> All bowlers</span></div><div><small>MATCH ENTRIES</small><b>{records.length}</b><span><CalendarDays size={13} /> Logged performances</span></div></div><div className="cols"><section className="panel"><h3><Trophy /> Top run scorers</h3>{topRuns.map((x, i) => <div className="rank" onClick={() => A(x.id)}><b>0{i + 1}</b><span>{x.name}<small>{x.team}</small></span><strong>{x.runs} <small>RUNS</small></strong></div>)}</section><section className="panel"><h3><Medal /> Top wicket takers</h3>{topW.map((x, i) => <div className="rank" onClick={() => A(x.id)}><b>0{i + 1}</b><span>{x.name}<small>{x.team}</small></span><strong>{x.wickets} <small>WKTS</small></strong></div>)}</section></div></>}
            {(page === 'players' || page === 'overview') && !active && <section className="panel"><div className="panelHead"><h3>All players</h3><div className="filters">
    <div className="search">
        <Search size={15} />
        <input
            placeholder="Search name, team or ID"
            value={search}
            onChange={e => Q(e.target.value)}
        />
    </div>

    <select value={filter} onChange={e => F(e.target.value)}>
        <option>All</option>
        {[...new Set(players.map(x => x.team))].map(x => (
            <option key={x}>{x}</option>
        ))}
    </select>

    <select value={sortBy} onChange={e => setSortBy(e.target.value)}>
        <option value="runs">Most Runs</option>
        <option value="average">Highest Average</option>
        <option value="strikeRate">Highest Strike Rate</option>
        <option value="wickets">Most Wickets</option>
        <option value="matches">Most Matches</option>
        <option value="recent">Recently Added</option>
    </select>
</div></div><div className="tableWrap"><table><thead><tr><th>PLAYER</th><th>TEAM</th><th>M</th><th>RUNS</th><th>AVG</th><th>SR</th><th>WKTS</th><th>ECON</th><th></th></tr></thead><tbody>{list.map(x => <tr onClick={() => A(x.id)}><td><b>{x.name}</b><small>{x.id} · {x.role}</small></td><td>{x.team}</td><td>{x.matches}</td><td className="lime">{x.runs}</td><td>{avg(x)}</td><td>{sr(x)}</td><td>{x.wickets}</td><td>{eco(x)}</td><td><ChevronRight size={15} /></td></tr>)}</tbody></table>{!list.length && <p className="empty">No players found.</p>}</div></section>}
            {active && p && <><button className="back" onClick={() => A(null)}>← Back to players</button><section className="profile"><div className="avatar">{p.name.split(' ').map(x => x[0]).slice(0, 2).join('')}</div><div className="profileName"><small>PLAYER ID: {p.id}</small><h2>{p.name}</h2><p>{p.team} · {p.role} · Jersey #{p.jersey || '—'}</p></div>{adminMode && <><button onClick={() => newEntry(p.id)}><Plus size={15} /> Add performance</button><button onClick={() => { B({ ...p }); M('player') }}><Edit3 size={15} /> Edit</button><button className="delete" onClick={() => remove(p)}><Trash2 size={15} /></button></>}</section><div className="profileMetrics">{[['MATCHES', p.matches], ['RUNS', p.runs], ['AVERAGE', avg(p)], ['STRIKE RATE', sr(p)], ['WICKETS', p.wickets], ['ECONOMY', eco(p)]].map(([a, b]) => <div><small>{a}</small><b>{b}</b></div>)}</div><div className="cols"><section className="panel"><h3>Batting career</h3><div className="gridStats">{[['High score', p.highScore], ['Not outs', p.notOut], ['Fours', p.fours], ['Sixes', p.sixes], ['Balls faced', p.balls], ['50s / 100s', '—']].map(([a, b]) => <div><small>{a}</small><b>{b}</b></div>)}</div></section><section className="panel"><h3>Bowling & fielding</h3><div className="gridStats">{[['Overs', p.overs], ['Runs conceded', p.conceded], ['Wickets', p.wickets], ['Economy', eco(p)], ['Catches', p.catches], ['Best bowling', '—']].map(([a, b]) => <div><small>{a}</small><b>{b}</b></div>)}</div></section></div><section className="panel"><div className="panelHead"><h3>Match-by-match history</h3>{adminMode && <button className="primary small" onClick={() => newEntry(p.id)}><Plus size={14} /> Add stats</button>}</div><div className="tableWrap"><table><thead><tr><th>DATE</th><th>OPPONENT</th><th>RUNS</th><th>BALLS</th><th>SR</th><th>4s</th><th>6s</th><th>WKTS</th><th>RESULT</th></tr></thead><tbody>{history.map(r => <tr><td>{r.date}</td><td>{r.opponent}</td><td className="lime">{r.runs}{r.notOut ? '*' : ''}</td><td>{r.balls}</td><td>{matchSR(r)}</td><td>{r.fours}</td><td>{r.sixes}</td><td>{r.wickets}</td><td>{r.result}</td></tr>)}</tbody></table>{!history.length && <p className="empty">No match history yet. Add the first performance.</p>}</div></section></>}
            {page === 'records' && !active && <section className="panel"><h3>All match entries</h3><div className="tableWrap"><table><thead><tr><th>DATE</th><th>PLAYER</th><th>OPPONENT</th><th>RUNS</th><th>BALLS</th><th>WICKETS</th><th>RESULT</th></tr></thead><tbody>{records.map(r => <tr><td>{r.date}</td><td>{players.find(x => x.id === r.playerId)?.name || 'Unknown'}</td><td>{r.opponent}</td><td className="lime">{r.runs}</td><td>{r.balls}</td><td>{r.wickets}</td><td>{r.result}</td></tr>)}</tbody></table>{!records.length && <p className="empty">No match entries yet.</p>}</div></section>}
            <footer>CRICKSTATS · INDIVIDUAL PLAYER RECORDS · 2026</footer></main>
        {modal && <div className="shade"><div className="modal"><div className="modalHead"><h2>{modal === 'player' ? (form.id ? 'Edit player' : 'Register player') : 'Add match performance'}</h2><button onClick={() => M('')}><X /></button></div>{modal === 'player' ? <div className="form">{[['Player name', 'name'], ['Team name', 'team'], ['Role', 'role'], ['Jersey number', 'jersey']].map(([label, key]) => <label>{label}{key === 'role' ? <select value={form.role} onChange={e => B({ ...form, role: e.target.value })}>{['Batsman', 'Bowler', 'All-rounder', 'Wicketkeeper'].map(v => <option>{v}</option>)}</select> : <input value={form[key]} onChange={e => B({ ...form, [key]: e.target.value })} placeholder={label} />}</label>)}<div className="actions"><button onClick={() => M('')}>Cancel</button><button className="primary" onClick={savePlayer}><Save size={14} /> Save player</button></div></div> : <div className="form"><label>Player<select value={entry.playerId} onChange={e => E({ ...entry, playerId: e.target.value })}>{players.map(x => <option value={x.id}>{x.name}</option>)}</select></label><label>Match date<input type="date" value={entry.date} onChange={e => E({ ...entry, date: e.target.value })} /></label><label>Opponent / match name<input value={entry.opponent} onChange={e => E({ ...entry, opponent: e.target.value })} placeholder="Opponent" /></label><div className="formDivider">BATTING</div>{[['Runs', 'runs'], ['Balls faced', 'balls'], ['Fours', 'fours'], ['Sixes', 'sixes']].map(([l, k]) => <label>{l}<input type="number" min="0" value={entry[k]} onChange={e => E({ ...entry, [k]: n(e.target.value) })} /></label>)}<label className="check"><input type="checkbox" checked={entry.notOut} onChange={e => E({ ...entry, notOut: e.target.checked })} /> Not out</label><div className="formDivider">BOWLING & FIELDING</div>{[['Wickets', 'wickets'], ['Overs bowled (e.g. 4.2)', 'overs'], ['Runs conceded', 'conceded'], ['Catches', 'catches']].map(([l, k]) => <label>{l}<input type="number" min="0" step={k === 'overs' ? '0.1' : '1'} value={entry[k]} onChange={e => E({ ...entry, [k]: n(e.target.value) })} /></label>)}<label>Result<select value={entry.result} onChange={e => E({ ...entry, result: e.target.value })}>{['Won', 'Lost', 'Draw', 'No result'].map(v => <option>{v}</option>)}</select></label><div className="actions"><button onClick={() => M('')}>Cancel</button><button className="primary" onClick={addPerformance}><Save size={14} /> Save performance</button></div></div>}</div></div>}{toast && <div className="toast">{toast}</div>}</div>
}
