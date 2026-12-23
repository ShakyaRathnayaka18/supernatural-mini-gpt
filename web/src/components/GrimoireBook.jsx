import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { DevilsTrapSigil } from "./OccultArt";

const CATEGORIES = [
  "ALL",
  "Creatures & Spirits",
  "Demons",
  "Angels",
  "Weapons & Mystical Artifacts",
  "Symbols & Rituals",
  "Witches",
  "Hunters",
];

/**
 * HorrorGifs / Funch Book-of-Shadows tribute:
 * Open 2-page tattered yellowed parchment grimoire resting on worn oxblood leather covers.
 * Zero SaaS icons — pure ink typography, pentagram SVG bullets, and crimson drop-caps.
 */
export function GrimoireBook({ activeChar, onSummonAboutLore }) {
  const [query, setQuery] = useState("");
  const [activeCat, setActiveCat] = useState("ALL");
  const [entries, setEntries] = useState([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [loading, setLoading] = useState(false);

  async function searchArchive(q, cat) {
    setLoading(true);
    try {
      let items = [];
      if (!q.trim() && cat === "ALL") {
        const seedQueries = ["", "Archangels", "Dragons", "Azazel", "Angel Blade", "Wendigo"];
        const responses = await Promise.all(
          seedQueries.map((sq) =>
            fetch(`/api/lore?q=${encodeURIComponent(sq)}`)
              .then((r) => (r.ok ? r.json() : { items: [] }))
              .catch(() => ({ items: [] }))
          )
        );
        const seen = new Set();
        for (const r of responses) {
          for (const it of r.items || []) {
            if (!seen.has(it.title)) {
              seen.add(it.title);
              items.push(it);
            }
          }
        }
      } else {
        const effectiveQ = q.trim() || cat.split(" ")[0];
        const res = await fetch(`/api/lore?q=${encodeURIComponent(effectiveQ)}`);
        if (res.ok) {
          const data = await res.json();
          items = data.items || [];
        }
      }
      setEntries(items);
      setSelectedIdx(0);
    } catch (err) {
      console.error("Grimoire fetch failed:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    searchArchive("", "ALL");
  }, []);

  const current = entries[selectedIdx] || null;
  const firstLetter = current?.text ? current.text.trim().charAt(0) : "S";
  const restBody = current?.text ? current.text.trim().slice(1) : "";

  return (
    <div className="grimoire-desk">
      <div className="grimoire-leather-cover">
        <span className="brass-clasp tl" aria-hidden="true" />
        <span className="brass-clasp tr" aria-hidden="true" />
        <span className="brass-clasp bl" aria-hidden="true" />
        <span className="brass-clasp br" aria-hidden="true" />

        <div className="grimoire-spread">
          {/* LEFT PARCHMENT PAGE: Index of the Damned */}
          <section className="parchment-page left-page" aria-label="Grimoire Index">
            <div className="blood-smudge top-stain" aria-hidden="true" />
            <header className="grimoire-page-head">
              <span className="folio-num">FOLIO I — INDEX</span>
              <h2 className="grimoire-heading">Book of Lore &amp; Beasts</h2>
            </header>

            <form
              className="grimoire-search-form"
              onSubmit={(e) => {
                e.preventDefault();
                searchArchive(query, activeCat);
              }}
            >
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Archangels, Dragons, Colt..."
                className="grimoire-search-input"
              />
              <button type="submit" className="grimoire-ink-btn">
                FIND
              </button>
            </form>

            <div className="grimoire-cat-pills">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`cat-wax-tab ${activeCat === cat ? "active" : ""}`}
                  onClick={() => {
                    setActiveCat(cat);
                    searchArchive(query, cat);
                  }}
                >
                  {cat === "Weapons & Mystical Artifacts"
                    ? "Relics & Arms"
                    : cat === "Creatures & Spirits"
                    ? "Creatures"
                    : cat === "Symbols & Rituals"
                    ? "Rituals"
                    : cat}
                </button>
              ))}
            </div>

            <ul className="grimoire-toc-list">
              {loading && <li className="grimoire-empty">Leafing through charred pages...</li>}
              {!loading && entries.length === 0 && (
                <li className="grimoire-empty">No entry survived the fire for that query.</li>
              )}
              {!loading &&
                entries.map((item, idx) => (
                  <li key={`${item.title}-${idx}`}>
                    <button
                      type="button"
                      className={`toc-entry-btn ${idx === selectedIdx ? "selected" : ""}`}
                      onClick={() => setSelectedIdx(idx)}
                    >
                      <span className="pentagram-bullet" aria-hidden="true">
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <polygon points="12,2 15,21 2,9 22,9 9,21" />
                        </svg>
                      </span>
                      <span className="toc-title">{item.title}</span>
                      <span className="toc-dots" />
                      <span className="toc-cat">{item.category.split(" ")[0]}</span>
                    </button>
                  </li>
                ))}
            </ul>

            <footer className="grimoire-page-foot">
              <span>JOHN WINCHESTER — FIELD CODEX</span>
              <span>960 ARCHIVED ENTRIES</span>
            </footer>
          </section>

          <div className="grimoire-spine" aria-hidden="true" />

          {/* RIGHT PARCHMENT PAGE: Illuminated Occult Folio */}
          <section className="parchment-page right-page" aria-label="Selected Lore Folio">
            <div className="coffee-ring-stain" aria-hidden="true" />
            <AnimatePresence mode="wait">
              {current ? (
                <motion.article
                  key={current.title}
                  className="folio-article"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                >
                  <header className="grimoire-page-head">
                    <span className="folio-num">{current.category.toUpperCase()}</span>
                    <h3 className="folio-entity-title">{current.title}</h3>
                  </header>

                  <div className="folio-sigil-float">
                    <DevilsTrapSigil size={82} active={true} color="#7a0c0c" />
                  </div>

                  <p className="folio-Dropcap-prose">
                    <span className="crimson-dropcap">{firstLetter}</span>
                    {restBody}
                  </p>

                  <div className="dean-scribble-callout">
                    <span className="dean-tag">- DEAN:</span>{" "}
                    If it bleeds, decapitate it, salt the bones, or put a silver round through the chest. Don&apos;t wait around reading Latin.
                  </div>

                  <div className="folio-actions">
                    <div className="page-turn-btns">
                      <button
                        type="button"
                        className="grimoire-ink-btn"
                        disabled={selectedIdx <= 0}
                        onClick={() => setSelectedIdx((i) => Math.max(0, i - 1))}
                      >
                        ← Prev
                      </button>
                      <button
                        type="button"
                        className="grimoire-ink-btn"
                        disabled={selectedIdx >= entries.length - 1}
                        onClick={() => setSelectedIdx((i) => Math.min(entries.length - 1, i + 1))}
                      >
                        Next →
                      </button>
                    </div>

                    <button
                      type="button"
                      className="wax-seal-summon-btn"
                      onClick={() => onSummonAboutLore(current.title)}
                    >
                      Ask {activeChar.split(" ")[0]} about {current.title}
                    </button>
                  </div>
                </motion.article>
              ) : (
                <div className="folio-empty">
                  <p>Select an entity from the left leaf to inspect John&apos;s notes.</p>
                </div>
              )}
            </AnimatePresence>
          </section>
        </div>
      </div>
    </div>
  );
}
