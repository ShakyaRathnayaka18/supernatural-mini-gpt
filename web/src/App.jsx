import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CASSETTE_TRACKS, CHARACTERS } from "./data/characters";
import {
  AnalogEmfMeter,
  HorrorAtmosphere,
  HorrorSvgFilters,
  MoonlitForestHeader,
} from "./components/OccultArt";
import { ImpalaCassetteDeck } from "./components/ImpalaCassetteDeck";
import { GrimoireBook } from "./components/GrimoireBook";
import { DossierWall } from "./components/DossierWall";

export default function App() {
  const [activeTab, setActiveTab] = useState("seance"); // "seance" | "grimoire" | "dossiers"
  const [activeChar, setActiveChar] = useState("Dean Winchester");
  const [history, setHistory] = useState([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [temperature, setTemperature] = useState(0.65);
  const [useLore, setUseLore] = useState(true);
  const [pinnedLore, setPinnedLore] = useState([]);
  const [loreQuery, setLoreQuery] = useState("");
  const [isPinnedHit, setIsPinnedHit] = useState(false);
  const [tapeIdx, setTapeIdx] = useState(0);
  const [fx, setFx] = useState({
    candle: true,
    ash: true,
    crt: false,
    squiggly: true,
  });

  const chatEndRef = useRef(null);
  const charCfg = CHARACTERS[activeChar];

  useEffect(() => {
    fetchLore("", false);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history, streaming]);

  async function fetchLore(q = "", markPinned = false) {
    try {
      const res = await fetch(`/api/lore?q=${encodeURIComponent(q)}`);
      if (!res.ok) return;
      const data = await res.json();
      setPinnedLore(data.items || []);
      setIsPinnedHit(markPinned);
    } catch (err) {
      console.error("Lore fetch failed:", err);
    }
  }

  function switchCharacter(name) {
    if (streaming) return;
    setActiveChar(name);
    setHistory([]);
  }

  function toggleFx(key) {
    setFx((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function sendDispatch(rawMessage) {
    const clean = rawMessage.trim();
    if (!clean || streaming) return;

    const stamp = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

    setStreaming(true);
    setInput("");

    const priorTurns = history.map((h) => ({ role: h.role, content: h.content }));
    setHistory((prev) => [
      ...prev,
      { role: "user", content: clean, time: stamp },
      {
        role: "assistant",
        character: activeChar,
        content: "",
        loreTitles: [],
        time: stamp,
        pending: true,
      },
    ]);

    try {
      const resp = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: clean,
          character: activeChar,
          history: priorTurns.slice(-6),
          temperature,
          use_lore: useLore,
        }),
      });

      if (!resp.ok || !resp.body) {
        throw new Error(`HTTP ${resp.status}`);
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";
      let citedTitles = [];

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() || "";

        for (const evt of events) {
          const line = evt.trim();
          if (!line.startsWith("data:")) continue;
          const payloadStr = line.slice(5).trim();
          if (!payloadStr) continue;
          const msg = JSON.parse(payloadStr);

          if (msg.type === "lore" && msg.items?.length) {
            setPinnedLore(msg.items);
            setIsPinnedHit(true);
            citedTitles = msg.items.map((i) => i.title);
            setHistory((prev) => {
              const copy = [...prev];
              const last = copy[copy.length - 1];
              if (last && last.role === "assistant") {
                copy[copy.length - 1] = { ...last, loreTitles: citedTitles };
              }
              return copy;
            });
          } else if (msg.type === "token") {
            accumulated += msg.delta;
            setHistory((prev) => {
              const copy = [...prev];
              const last = copy[copy.length - 1];
              if (last && last.role === "assistant") {
                copy[copy.length - 1] = {
                  ...last,
                  content: accumulated,
                  pending: false,
                };
              }
              return copy;
            });
          }
        }
      }
    } catch (err) {
      setHistory((prev) => {
        const copy = [...prev];
        const last = copy[copy.length - 1];
        if (last && last.role === "assistant") {
          copy[copy.length - 1] = {
            ...last,
            content: `[The salt line broke — signal lost (${err.message}). Try again.]`,
            pending: false,
          };
        }
        return copy;
      });
    } finally {
      setStreaming(false);
    }
  }

  function handleSummonFromGrimoire(loreTitle) {
    setActiveTab("seance");
    setTimeout(() => {
      sendDispatch(`Tell me everything you know about ${loreTitle} and how hunters deal with it.`);
    }, 120);
  }

  return (
    <div className={`haunted-desk-root ${fx.squiggly ? "fx-squiggly-on" : ""}`}>
      <HorrorSvgFilters />
      <HorrorAtmosphere fx={fx} />

      <div className="shrine-stage">
        <div className="leather-shrine-frame">
          {/* AUTHENTIC HUNTERSJOURNAL / WAYWARDSON TOP BAR (Zero SaaS Icons, Zero Status Pills) */}
          <header className="gothic-header">
            <h1 className="grimoire-main-title">THE WINCHESTER GRIMOIRE</h1>

            <nav className="journal-text-nav" aria-label="Journal Sections">
              <button
                type="button"
                className={`journal-nav-link ${activeTab === "seance" ? "active" : ""}`}
                onClick={() => setActiveTab("seance")}
              >
                JOURNAL &amp; SÉANCE
              </button>
              <span className="nav-sep" aria-hidden="true">·</span>
              <button
                type="button"
                className={`journal-nav-link ${activeTab === "grimoire" ? "active" : ""}`}
                onClick={() => setActiveTab("grimoire")}
              >
                BOOK OF LORE (1,205)
              </button>
              <span className="nav-sep" aria-hidden="true">·</span>
              <button
                type="button"
                className={`journal-nav-link ${activeTab === "dossiers" ? "active" : ""}`}
                onClick={() => setActiveTab("dossiers")}
              >
                DOSSIERS &amp; CLIPPINGS
              </button>
            </nav>
          </header>

          {/* MULTI-PAGE VINTAGE BODY */}
          <div className="shrine-page-viewport">
            <AnimatePresence mode="wait">
              {activeTab === "seance" && (
                <motion.div
                  key="seance-view"
                  className="seance-three-col"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                >
                  {/* LEFT COLUMN: WaywardSon Moonlit Forest + Plain Character Roster + 3D Dean's EMF Meter */}
                  <aside className="seance-left-col" aria-label="Character Selection and EMF Meter">
                    <MoonlitForestHeader characterName={activeChar} characterId={charCfg.id} />

                    <div className="vessel-list-wrap">
                      <div className="vessel-buttons">
                        {Object.entries(CHARACTERS).map(([name, cfg]) => (
                          <button
                            key={name}
                            type="button"
                            className={`vessel-plaque ${name === activeChar ? "active" : ""}`}
                            onClick={() => switchCharacter(name)}
                          >
                            <span
                              className="vessel-wax-dot"
                              style={{ backgroundColor: cfg.sealColor }}
                            />
                            <span className="vessel-name">{name}</span>
                          </button>
                        ))}
                      </div>

                      <AnalogEmfMeter
                        baseLevel={charCfg.emfBase}
                        spikeLevel={charCfg.emfSpike}
                        active={streaming || isPinnedHit}
                      />

                      <ImpalaCassetteDeck />
                    </div>
                  </aside>

                  {/* CENTER COLUMN: John's Leather Journal & Taped Vintage Parchment Replies */}
                  <main className="seance-center-col" aria-label="Hunter Case Journal">
                    <div className="journal-entries-scroll">
                      <article className="aged-parchment-intro">
                        <div className="parchment-date-line">{charCfg.stampDate}</div>
                        <h2 className="parchment-intro-title">“{charCfg.quote}”</h2>
                      </article>

                      {history.map((turn, i) =>
                        turn.role === "user" ? (
                          <motion.article
                            key={`u-${i}`}
                            className="hunter-dark-dispatch"
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.2, ease: "easeOut" }}
                          >
                            <span className="bloodstain-blob small" aria-hidden="true" />
                            <div className="dispatch-header">
                              <span>{turn.time}</span>
                            </div>
                            <div className="dispatch-body">{turn.content}</div>
                          </motion.article>
                        ) : (
                          <motion.article
                            key={`a-${i}`}
                            className="vintage-parchment-reply"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.24, ease: "easeOut" }}
                          >
                            <span className="masking-tape top-tape" aria-hidden="true" />

                            <div className="reply-folio-meta">
                              <span>{turn.character?.toUpperCase()}</span>
                              <span>{turn.time}</span>
                            </div>

                            <div className="reply-ink-prose">
                              {turn.pending && !turn.content ? (
                                <span className="eerie-typing">
                                  Static crackles through the room...
                                </span>
                              ) : (
                                turn.content
                              )}
                            </div>

                            <div className="reply-bottom-bar">
                              <div className="wax-lore-tags">
                                {(turn.loreTitles || []).map((t) => (
                                  <button
                                    key={t}
                                    type="button"
                                    className="wax-lore-pill"
                                    onClick={() => fetchLore(t, true)}
                                  >
                                    {t}
                                  </button>
                                ))}
                              </div>
                              <span
                                className="handwritten-sig"
                                style={{
                                  color:
                                    CHARACTERS[turn.character]?.id === "dean"
                                      ? "#194f82"
                                      : "#6e0d0d",
                                }}
                              >
                                {CHARACTERS[turn.character]?.signature || "- Hunter"}
                              </span>
                            </div>
                          </motion.article>
                        )
                      )}
                      <div ref={chatEndRef} />
                    </div>

                    <form
                      className="typewriter-composer"
                      onSubmit={(e) => {
                        e.preventDefault();
                        sendDispatch(input);
                      }}
                    >
                      <input
                        type="text"
                        value={input}
                        disabled={streaming}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder={`Write to ${activeChar}...`}
                        className="typewriter-input"
                      />
                      <button
                        type="submit"
                        disabled={streaming || !input.trim()}
                        className="crimson-transmit-btn"
                      >
                        SEND
                      </button>
                    </form>
                  </main>

                  {/* RIGHT COLUMN: 3-Ring Brass Binder Yellowed Lore Clippings */}
                  <aside className="seance-right-col" aria-label="Pinned Lore Clippings">
                    <form
                      className="clipping-search-row"
                      onSubmit={(e) => {
                        e.preventDefault();
                        fetchLore(loreQuery, false);
                      }}
                    >
                      <input
                        type="text"
                        value={loreQuery}
                        onChange={(e) => setLoreQuery(e.target.value)}
                        placeholder="Search 1,205 lore & episode files..."
                        className="clipping-search-input"
                      />
                      <button type="submit" className="clipping-search-btn">
                        FIND
                      </button>
                    </form>

                    <div className="pinned-clippings-scroll">
                      {pinnedLore.map((item, idx) => (
                        <article
                          key={`${item.title}-${idx}`}
                          className={`binder-lore-sheet ${isPinnedHit ? "fresh-pin" : ""}`}
                        >
                          <div className="sheet-binder-holes" aria-hidden="true">
                            <span className="hole-ring" />
                            <span className="hole-ring" />
                            <span className="hole-ring" />
                          </div>

                          <div className="sheet-inner">
                            <div className="sheet-cat-stamp">{item.category}</div>
                            <h3 className="sheet-lore-title">{item.title}</h3>
                            <p className="sheet-lore-excerpt">{item.text}</p>
                            <button
                              type="button"
                              className="sheet-interrogate-btn"
                              disabled={streaming}
                              onClick={() =>
                                sendDispatch(`What do hunters know about ${item.title}?`)
                              }
                            >
                              Ask {charCfg.shortName} →
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  </aside>
                </motion.div>
              )}

              {activeTab === "grimoire" && (
                <motion.div
                  key="grimoire-view"
                  className="full-tab-pane"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                >
                  <GrimoireBook
                    activeChar={activeChar}
                    onSummonAboutLore={handleSummonFromGrimoire}
                  />
                </motion.div>
              )}

              {activeTab === "dossiers" && (
                <motion.div
                  key="dossiers-view"
                  className="full-tab-pane"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                >
                  <DossierWall
                    activeChar={activeChar}
                    onSelectCharAndChat={(name) => {
                      switchCharacter(name);
                      setActiveTab("seance");
                    }}
                    onInvestigateClipping={(q) => {
                      fetchLore(q, true);
                      setActiveTab("seance");
                      setTimeout(() => {
                        sendDispatch(`Check Dad's journal clippings on ${q}. What are we dealing with?`);
                      }, 120);
                    }}
                    fx={fx}
                    onToggleFx={toggleFx}
                    tapeIdx={tapeIdx}
                    onNextTape={() => setTapeIdx((i) => (i + 1) % CASSETTE_TRACKS.length)}
                    temperature={temperature}
                    onChangeTemp={setTemperature}
                    useLore={useLore}
                    onToggleLore={() => setUseLore((v) => !v)}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
