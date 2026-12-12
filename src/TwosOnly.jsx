
import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowLeft,
  BarChart3,
  CalendarDays,
  ChevronRight,
  Plus,
  Search,
  ShieldCheck,
  Target,
  Trophy,
  Users,
  X,
  Save,
  Edit3,
  Trash2
} from "lucide-react";

import { db, firebaseReady } from "./firebase";

import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  writeBatch
} from "firebase/firestore";

import "./TwosOnly.css";

const num = (v) => Number(v) || 0;

const blankPlayer = {
  id: "",
  name: "",
  team: "",
  role: "Batsman",
  jersey: ""
};

const blankMatch = {
  playerId: "",
  date: new Date().toISOString().slice(0, 10),
  opponent: "",
  twos: 0,
  fours: 0,
  balls: 0,
  notOut: false,
  wickets: 0,
  overs: 0,
  conceded: 0,
  catches: 0,
  result: "Won"
};

export default function TwosOnly({ adminMode = false, onBack }) {
  const [players, setPlayers] = useState([]);
  const [matches, setMatches] = useState([]);
  const [page, setPage] = useState("overview");
  const [activeId, setActiveId] = useState(null);
  const [search, setSearch] = useState("");

  const [playerForm, setPlayerForm] = useState(blankPlayer);
  const [matchForm, setMatchForm] = useState(blankMatch);

  const [modal, setModal] = useState("");
  const [toast, setToast] = useState("");


  const [sortBy, setSortBy] = useState("runs");
  const [teamFilter, setTeamFilter] = useState("All");

  // FIREBASE LIVE SYNC
  useEffect(() => {
    if (!db) return undefined;

    const stopPlayers = onSnapshot(
      collection(db, "twosPlayers"),
      (snap) => {
        setPlayers(snap.docs.map((d) => d.data()));
      },
      (err) => setToast(`Player sync error: ${err.message}`)
    );

    const stopMatches = onSnapshot(
      collection(db, "twosPlayerMatches"),
      (snap) => {
        setMatches(snap.docs.map((d) => d.data()));
      },
      (err) => setToast(`Match sync error: ${err.message}`)
    );

    return () => {
      stopPlayers();
      stopMatches();
    };
  }, []);

  // NOTIFICATION
  const notify = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3000);
  };

  // RUN CALCULATION: ONLY 2s AND 4s
  const totalRuns = (m) => {
    return num(m.twos) * 2 + num(m.fours) * 4;
  };


  const matchStrikeRate = (m) => {
  const runs = m.runs ?? totalRuns(m);
  const balls = num(m.balls);

  return balls > 0 ? ((runs / balls) * 100).toFixed(1) : "—";
};

  // PLAYER STATS
  const playerStats = (playerId) => {
    const rows = matches.filter((m) => m.playerId === playerId);

    const runs = rows.reduce(
      (sum, m) => sum + totalRuns(m),
      0
    );

    const balls = rows.reduce(
      (sum, m) => sum + num(m.balls),
      0
    );

    const outs = rows.filter((m) => !m.notOut).length;

    return {
      rows,
      runs,
      balls,
      outs,

      innings: rows.length,

      average: outs
        ? (runs / outs).toFixed(2)
        : "—",

      strikeRate: balls
        ? ((runs / balls) * 100).toFixed(1)
        : "—",

      twos: rows.reduce(
        (s, m) => s + num(m.twos),
        0
      ),

      fours: rows.reduce(
        (s, m) => s + num(m.fours),
        0
      ),

      wickets: rows.reduce(
        (s, m) => s + num(m.wickets),
        0
      ),

      catches: rows.reduce(
        (s, m) => s + num(m.catches),
        0
      )
    };
  };

  const selectedPlayer = players.find(
    (p) => p.id === activeId
  );

  // PLAYER SEARCH
  const filteredPlayers = useMemo(() => {
  return players
    .map((p) => ({
      ...p,
      stats: playerStats(p.id)
    }))
    .filter((p) =>
      `${p.name} ${p.team} ${p.id}`
        .toLowerCase()
        .includes(search.toLowerCase())
    )
    .sort((a, b) => {
      switch (sortBy) {
        case "runs":
          return b.stats.runs - a.stats.runs;

        case "average":
          return (
            (b.stats.outs > 0
              ? b.stats.runs / b.stats.outs
              : -1) -
            (a.stats.outs > 0
              ? a.stats.runs / a.stats.outs
              : -1)
          );

        case "strikeRate":
          return (
            (b.stats.balls > 0
              ? b.stats.runs / b.stats.balls * 100
              : -1) -
            (a.stats.balls > 0
              ? a.stats.runs / a.stats.balls * 100
              : -1)
          );

        case "wickets":
          return b.stats.wickets - a.stats.wickets;

        case "matches":
          return b.stats.innings - a.stats.innings;

        case "twos":
          return b.stats.twos - a.stats.twos;

        case "fours":
          return b.stats.fours - a.stats.fours;

        default:
          return b.stats.runs - a.stats.runs;
      }
    });
}, [players, matches, search, sortBy]);

  // SAVE / UPDATE PLAYER
  const savePlayer = async () => {
    if (!adminMode) {
      return notify("Admin login required.");
    }

    if (!playerForm.name.trim()) {
      return notify("Enter player name.");
    }

    const player = {
      ...playerForm,
      id: playerForm.id || `TO${Date.now().toString().slice(-7)}`
    };

    try {
      await setDoc(
        doc(db, "twosPlayers", player.id),
        player
      );

      setModal("");
      setActiveId(player.id);

      notify(
        playerForm.id
          ? "Player updated successfully."
          : "Player registered successfully."
      );
    } catch (err) {
      notify(`Firebase error: ${err.message}`);
    }
  };

  // DELETE PLAYER AND ITS MATCH RECORDS
  const remove = async (player) => {
    if (!adminMode) {
      return notify("Admin login required.");
    }

    const confirmed = window.confirm(
      `Delete ${player.name} and all their match records?`
    );

    if (!confirmed) return;

    try {
      const batch = writeBatch(db);

      batch.delete(
        doc(db, "twosPlayers", player.id)
      );

      matches
        .filter((m) => m.playerId === player.id)
        .forEach((m) => {
          batch.delete(
            doc(db, "twosPlayerMatches", m.id)
          );
        });

      await batch.commit();

      setActiveId(null);

      notify("Player and match records deleted successfully.");
    } catch (err) {
      notify(`Delete error: ${err.message}`);
    }
  };

  // SAVE MATCH PERFORMANCE
  const saveMatch = async () => {
    if (!adminMode) {
      return notify("Admin login required.");
    }

    const player = players.find(
      (p) => p.id === matchForm.playerId
    );

    if (!player) {
      return notify("Select a player.");
    }

    if (!matchForm.opponent.trim()) {
      return notify("Enter opponent / match name.");
    }

    const match = {
      ...matchForm,
      id: `TOM${Date.now()}`,
      twos: num(matchForm.twos),
      fours: num(matchForm.fours),
      balls: num(matchForm.balls),
      wickets: num(matchForm.wickets),
      overs: num(matchForm.overs),
      conceded: num(matchForm.conceded),
      catches: num(matchForm.catches),
      notOut: Boolean(matchForm.notOut),
      runs: totalRuns(matchForm)
    };

    try {
      await setDoc(
        doc(db, "twosPlayerMatches", match.id),
        match
      );

      setModal("");

      notify("Match performance saved.");
    } catch (err) {
      notify(`Firebase error: ${err.message}`);
    }
  };

  // OPEN MATCH FORM
  const openMatch = (playerId = "") => {
    setMatchForm({
      ...blankMatch,
      playerId: playerId || players[0]?.id || ""
    });

    setModal("match");
  };

  // TOP RUN SCORERS
  const topScorers = [...players]
    .map((p) => ({
      ...p,
      stats: playerStats(p.id)
    }))
    .sort((a, b) => b.stats.runs - a.stats.runs)
    .slice(0, 5);

  // PLAYER MATCH HISTORY
  const history = matches
    .filter((m) => m.playerId === activeId)
    .sort((a, b) =>
      (b.date || "").localeCompare(a.date || "")
    );

  return (
    <div className="twos-app">

      {/* SIDEBAR */}
      <aside className="twos-sidebar">

        <div className="twos-brand">
          <div className="twos-brand-icon">2</div>

          <div>
            <b>TWOS <span>ONLY</span></b>
            <small>CRICKET RECORD BOOK</small>
          </div>
        </div>

        <div className="twos-menu-label">MENU</div>

        {[
          ["overview", BarChart3, "Overview"],
          ["players", Users, "Players"],
          ["matches", Trophy, "Match entries"]
        ].map(([id, Icon, label]) => (
          <button
            key={id}
            className={page === id ? "active" : ""}
            onClick={() => {
              setPage(id);
              setActiveId(null);
            }}
          >
            <Icon size={17} />
            {label}
          </button>
        ))}

        {/* <div className="twos-sync">
          <i className={firebaseReady ? "online" : ""} />

          <div>
            <b>
              {firebaseReady
                ? "Firebase connected"
                : "Firebase not configured"}
            </b>

            <small>
              {firebaseReady
                ? "Cloud sync enabled"
                : "Check your .env setup"}
            </small>
          </div>
        </div> */}

        {onBack && (
          <button
            className="twos-back-app"
            onClick={onBack}
          >
            <ArrowLeft size={16} />
            Back to GullyStats
          </button>
        )}

      </aside>

      {/* MAIN CONTENT */}
      <main className="twos-main">

        {/* HEADER */}
        <header className="twos-header">

          <div>
            <small>
              TWOS ONLY /{" "}
              {activeId
                ? "PLAYER PROFILE"
                : page.toUpperCase()}
            </small>

            <h1>
              {activeId
                ? "Player profile"
                : page === "overview"
                ? "Two-run cricket dashboard"
                : page === "players"
                ? "Player directory"
                : "Match performance log"}
            </h1>
          </div>

          {adminMode && (
            <button
              className="twos-primary"
              onClick={() => {
                if (page === "matches") {
                  openMatch();
                } else {
                  setPlayerForm({ ...blankPlayer });
                  setModal("player");
                }
              }}
            >
              <Plus size={16} />

              {page === "matches"
                ? "Add match"
                : "Register player"}
            </button>
          )}

        </header>

        {/* OVERVIEW */}
        {page === "overview" && !activeId && (
          <>

            <section className="twos-hero">

              <div className="twos-hero-tag">
                <ShieldCheck size={14} />
                THE TWO-RUN FORMAT
              </div>

              <h2>
                Every run counts.
                <br />
                <em>Only twos and fours.</em>
              </h2>

              <p>
                A dedicated player record book for the
                Twos Only cricket format.
              </p>

              <div className="twos-rules">
                <span>2 RUNS</span>
                <span>4 RUNS</span>
                <span>DIRECT = OUT</span>
              </div>

            </section>

            {/* DASHBOARD METRICS */}
            <div className="twos-metrics">

              <div>
                <small>REGISTERED PLAYERS</small>
                <b>{players.length}</b>
                <span>
                  <Users size={13} />
                  Player profiles
                </span>
              </div>

              <div>
                <small>TOTAL RUNS</small>
                <b>
                  {matches.reduce(
                    (s, m) => s + totalRuns(m),
                    0
                  )}
                </b>
                <span>
                  <Activity size={13} />
                  Career total
                </span>
              </div>

              <div>
                <small>TOTAL WICKETS</small>
                <b>
                  {matches.reduce(
                    (s, m) => s + num(m.wickets),
                    0
                  )}
                </b>
                <span>
                  <Target size={13} />
                  Bowling
                </span>
              </div>

              <div>
                <small>MATCH ENTRIES</small>
                <b>{matches.length}</b>
                <span>
                  <CalendarDays size={13} />
                  Performances
                </span>
              </div>

            </div>

            {/* TOP RUN SCORERS */}
            <section className="twos-panel">

              <div className="twos-panel-head">
                <h3>
                  <Trophy size={18} />
                  Top run scorers
                </h3>
              </div>

              {topScorers.map((p, i) => (
                <button
                  className="twos-rank"
                  key={p.id}
                  onClick={() => setActiveId(p.id)}
                >
                  <b className="twos-rank-no">
                    0{i + 1}
                  </b>

                  <span>
                    {p.name}
                    <small>{p.team || "No team"}</small>
                  </span>

                  <strong>
                    {p.stats.runs}
                    <small>RUNS</small>
                  </strong>
                </button>
              ))}

              {!topScorers.length && (
                <p className="twos-empty">
                  No player records yet.
                </p>
              )}

            </section>

          </>
        )}

        {/* PLAYER DIRECTORY */}
        {(page === "players" || page === "overview") &&
          !activeId && (

          <section className="twos-panel">

   <div className="twos-panel-head">
  <h3>All players</h3>

  <div className="twos-filters">
    <div className="twos-search">
      <Search size={15} />
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search player..."
      />
    </div>

    <select
      value={teamFilter}
      onChange={(e) => setTeamFilter(e.target.value)}
    >
      <option value="All">All Teams</option>
      {[...new Set(players.map(p => p.team).filter(Boolean))]
        .sort()
        .map(team => (
          <option key={team} value={team}>{team}</option>
        ))}
    </select>

    <select
      value={sortBy}
      onChange={(e) => setSortBy(e.target.value)}
    >
      <option value="runs">Most Runs</option>
      <option value="average">Highest Average</option>
      <option value="strikeRate">Highest Strike Rate</option>
      <option value="wickets">Most Wickets</option>
      <option value="matches">Most Matches</option>
      <option value="twos">Most 2s</option>
      <option value="fours">Most 4s</option>
    </select>
  </div>
</div>

            <div className="twos-table-wrap">

              <table>
                <thead>
                  <tr>
                    <th>PLAYER</th>
                    <th>TEAM</th>
                    <th>M</th>
                    <th>RUNS</th>
                    <th>AVG</th>
                    <th>SR</th>
                    <th>4s</th>
                    <th></th>
                  </tr>
                </thead>

                <tbody>
                  {filteredPlayers.map((p) => {
  const s = p.stats;

                    return (
                      <tr
                        key={p.id}
                        onClick={() => setActiveId(p.id)}
                      >
                        <td>
                          <b>{p.name}</b>
                          <small>
                            {p.id} · {p.role}
                          </small>
                        </td>

                        <td>{p.team || "—"}</td>
                        <td>{s.innings}</td>
                        <td className="twos-lime">{s.runs}</td>
                        <td>{s.average}</td>
                        <td>{s.strikeRate}</td>
                        <td>{s.fours}</td>

                        <td>
                          <ChevronRight size={15} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {!filteredPlayers.length && (
                <p className="twos-empty">
                  No players found.
                </p>
              )}

            </div>

          </section>
        )}

        {/* PLAYER PROFILE */}
        {activeId && selectedPlayer && (

          <div className="twos-profile-page">

            <button
              className="twos-back"
              onClick={() => setActiveId(null)}
            >
              ← Back to players
            </button>

            <section className="twos-profile">

              <div className="twos-avatar">
                {selectedPlayer.name
                  .split(" ")
                  .map((x) => x[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase()}
              </div>

              <div className="twos-profile-info">

                <small>
                  PLAYER ID: {selectedPlayer.id}
                </small>

                <h2>{selectedPlayer.name}</h2>

                <p>
                  {selectedPlayer.team || "No team"} ·{" "}
                  {selectedPlayer.role} · Jersey #
                  {selectedPlayer.jersey || "—"}
                </p>

              </div>

              {/* PROFILE ACTIONS */}
              {adminMode && (

                <div className="twos-profile-actions">

                  <button
                    className="twos-primary"
                    onClick={() => openMatch(selectedPlayer.id)}
                  >
                    <Plus size={15} />
                    Add performance
                  </button>

                  {/* EDIT PLAYER */}
                  <button
                    className="twos-primary"
                    onClick={() => {
                      setPlayerForm({ ...selectedPlayer });
                      setModal("player");
                    }}
                  >
                    <Edit3 size={15} />
                  
                  </button>

                  {/* DELETE PLAYER */}
                  <button
                    className="twos-delete"
                    onClick={() => remove(selectedPlayer)}
                  >
                    <Trash2 size={15} />
                
                  </button>

                </div>

              )}

            </section>

            {/* PROFILE STATISTICS */}
            {(() => {
              const s = playerStats(selectedPlayer.id);

              return (

                <>

                  <div className="twos-profile-metrics">

                    {[
                      ["MATCHES", s.innings],
                      ["RUNS", s.runs],
                      ["AVERAGE", s.average],
                      ["STRIKE RATE", s.strikeRate],
                      ["TWOS", s.twos],
                      ["FOURS", s.fours],
                      ["WICKETS", s.wickets]
                    ].map(([k, v]) => (

                      <div key={k}>
                        <small>{k}</small>
                        <b>{v}</b>
                      </div>

                    ))}

                  </div>

                  {/* MATCH HISTORY */}
                  <section className="twos-panel">

                    <div className="twos-panel-head">
                      <h3>Match-by-match history</h3>
                    </div>

                    <div className="twos-table-wrap">

                      <table>
                        <thead>
                          <tr>
                            <th>DATE</th>
                            <th>OPPONENT</th>
                            <th>2s</th>
                            <th>4s</th>
                            <th>RUNS</th>
                            <th>BALLS</th>
                            <th>SR</th>
                            <th>RESULT</th>
                          </tr>
                        </thead>

                        <tbody>
                          {history.map((m) => (
                            <tr key={m.id}>
                              <td>{m.date}</td>
                              <td>{m.opponent}</td>
                              <td>{m.twos}</td>
                              <td>{m.fours}</td>
                              <td className="twos-lime">
                                {m.runs ?? totalRuns(m)}
                              </td>
                              <td>{m.balls}</td>
                              <td>{matchStrikeRate(m)}</td>
                              <td>{m.result}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>

                      {!history.length && (
                        <p className="twos-empty">
                          No match history yet.
                        </p>
                      )}

                    </div>

                  </section>

                </>

              );
            })()}

          </div>
        )}

        {/* ALL MATCH ENTRIES */}
        {page === "matches" && !activeId && (

          <section className="twos-panel">

            <div className="twos-panel-head">

              <h3>All match entries</h3>

              {adminMode && (
                <button
                  className="twos-primary"
                  onClick={() => openMatch()}
                >
                  <Plus size={14} />
                  Add match
                </button>
              )}

            </div>

            <div className="twos-table-wrap">

              <table>
                <thead>
                  <tr>
                    <th>DATE</th>
                    <th>PLAYER</th>
                    <th>OPPONENT</th>
                    <th>2s</th>
                    <th>4s</th>
                    <th>RUNS</th>
                    <th>RESULT</th>
                  </tr>
                </thead>

                <tbody>
                  {[...matches]
                    .sort((a, b) =>
                      (b.date || "").localeCompare(a.date || "")
                    )
                    .map((m) => (

                      <tr key={m.id}>
                        <td>{m.date}</td>

                        <td>
                          {players.find(
                            (p) => p.id === m.playerId
                          )?.name || "Unknown"}
                        </td>

                        <td>{m.opponent}</td>
                        <td>{m.twos}</td>
                        <td>{m.fours}</td>

                        <td className="twos-lime">
                          {m.runs ?? totalRuns(m)}
                        </td>

                        <td>{m.result}</td>
                      </tr>

                    ))}
                </tbody>
              </table>

              {!matches.length && (
                <p className="twos-empty">
                  No match entries yet.
                </p>
              )}

            </div>

          </section>
        )}

        <footer className="twos-footer">
          TWOS ONLY · PLAYER RECORD BOOK · 2026
        </footer>

      </main>

      {/* MODALS */}
      {modal && (

        <div className="twos-overlay">

          <div className="twos-modal">

            <div className="twos-modal-head">

              <h2>
                {modal === "player"
                  ? playerForm.id
                    ? "Edit player"
                    : "Register player"
                  : "Add match performance"}
              </h2>

              <button onClick={() => setModal("")}>
                <X size={19} />
              </button>

            </div>

            {/* PLAYER FORM */}
            {modal === "player" ? (

              <div className="twos-form">

                <label>
                  Player name

                  <input
                    value={playerForm.name}
                    onChange={(e) =>
                      setPlayerForm({
                        ...playerForm,
                        name: e.target.value
                      })
                    }
                    placeholder="Enter player name"
                  />
                </label>

                <label>
                  Team name

                  <input
                    value={playerForm.team}
                    onChange={(e) =>
                      setPlayerForm({
                        ...playerForm,
                        team: e.target.value
                      })
                    }
                    placeholder="Enter team name"
                  />
                </label>

                <label>
                  Role

                  <select
                    value={playerForm.role}
                    onChange={(e) =>
                      setPlayerForm({
                        ...playerForm,
                        role: e.target.value
                      })
                    }
                  >
                    {[
                      "Batsman",
                      "Bowler",
                      "All-rounder",
                      "Wicketkeeper"
                    ].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>

                <label>
                  Jersey number

                  <input
                    value={playerForm.jersey}
                    onChange={(e) =>
                      setPlayerForm({
                        ...playerForm,
                        jersey: e.target.value
                      })
                    }
                    placeholder="Optional"
                  />
                </label>

                <div className="twos-form-actions">

                  <button onClick={() => setModal("")}>
                    Cancel
                  </button>

                  <button
                    className="twos-primary"
                    onClick={savePlayer}
                  >
                    <Save size={14} />
                    Save player
                  </button>

                </div>

              </div>

            ) : (

              /* MATCH FORM */
              <div className="twos-form">

                <label>
                  Player

                  <select
                    value={matchForm.playerId}
                    onChange={(e) =>
                      setMatchForm({
                        ...matchForm,
                        playerId: e.target.value
                      })
                    }
                  >
                    {players.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Match date

                  <input
                    type="date"
                    value={matchForm.date}
                    onChange={(e) =>
                      setMatchForm({
                        ...matchForm,
                        date: e.target.value
                      })
                    }
                  />
                </label>

                <label>
                  Opponent / match name

                  <input
                    value={matchForm.opponent}
                    onChange={(e) =>
                      setMatchForm({
                        ...matchForm,
                        opponent: e.target.value
                      })
                    }
                    placeholder="Opponent name"
                  />
                </label>

                <div className="twos-form-section">
                  BATTING — ONLY 2s & 4s
                </div>

                <div className="twos-run-grid">

                  <label>
                    Number of 2s

                    <input
                      type="number"
                      min="0"
                      value={matchForm.twos}
                      onChange={(e) =>
                        setMatchForm({
                          ...matchForm,
                          twos: e.target.value
                        })
                      }
                    />
                  </label>

                  <label>
                    Number of 4s

                    <input
                      type="number"
                      min="0"
                      value={matchForm.fours}
                      onChange={(e) =>
                        setMatchForm({
                          ...matchForm,
                          fours: e.target.value
                        })
                      }
                    />
                  </label>

                </div>

                <label>
                  Balls faced

                  <input
                    type="number"
                    min="0"
                    value={matchForm.balls}
                    onChange={(e) =>
                      setMatchForm({
                        ...matchForm,
                        balls: e.target.value
                      })
                    }
                  />
                </label>

                <div className="twos-live-runs">
                  TOTAL RUNS
                  <b>{totalRuns(matchForm)}</b>
                </div>

                <label className="twos-check">
                  <input
                    type="checkbox"
                    checked={matchForm.notOut}
                    onChange={(e) =>
                      setMatchForm({
                        ...matchForm,
                        notOut: e.target.checked
                      })
                    }
                  />
                  Not out
                </label>

                <div className="twos-form-section">
                  BOWLING & FIELDING
                </div>

                <div className="twos-run-grid">

                  <label>
                    Wickets

                    <input
                      type="number"
                      min="0"
                      value={matchForm.wickets}
                      onChange={(e) =>
                        setMatchForm({
                          ...matchForm,
                          wickets: e.target.value
                        })
                      }
                    />
                  </label>

                  <label>
                    Overs bowled

                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      value={matchForm.overs}
                      onChange={(e) =>
                        setMatchForm({
                          ...matchForm,
                          overs: e.target.value
                        })
                      }
                    />
                  </label>

                  <label>
                    Runs conceded

                    <input
                      type="number"
                      min="0"
                      value={matchForm.conceded}
                      onChange={(e) =>
                        setMatchForm({
                          ...matchForm,
                          conceded: e.target.value
                        })
                      }
                    />
                  </label>

                  <label>
                    Catches

                    <input
                      type="number"
                      min="0"
                      value={matchForm.catches}
                      onChange={(e) =>
                        setMatchForm({
                          ...matchForm,
                          catches: e.target.value
                        })
                      }
                    />
                  </label>

                </div>

                <label>
                  Match result

                  <select
                    value={matchForm.result}
                    onChange={(e) =>
                      setMatchForm({
                        ...matchForm,
                        result: e.target.value
                      })
                    }
                  >
                    {[
                      "Won",
                      "Lost",
                      "Draw",
                      "No result"
                    ].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>

                <div className="twos-form-actions">

                  <button onClick={() => setModal("")}>
                    Cancel
                  </button>

                  <button
                    className="twos-primary"
                    onClick={saveMatch}
                  >
                    <Save size={14} />
                    Save performance
                  </button>

                </div>

              </div>

            )}

          </div>

        </div>

      )}

      {toast && (
        <div className="twos-toast">
          {toast}
        </div>
      )}

    </div>
  );
}
