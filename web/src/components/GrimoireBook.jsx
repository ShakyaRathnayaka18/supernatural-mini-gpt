import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PageFlip } from "page-flip";

const CATEGORIES = [
  { id: "ALL", label: "All" },
  { id: "Creatures & Spirits", label: "Creatures" },
  { id: "Demons", label: "Demons" },
  { id: "Angels", label: "Angels" },
  { id: "Weapons & Mystical Artifacts", label: "Relics" },
  { id: "Symbols & Rituals", label: "Rituals" },
  { id: "Witches", label: "Witches" },
  { id: "Hunters", label: "Hunters" },
  { id: "Episodes", label: "Episodes" },
];

/**
 * Synthesizes a subtle dry-paper page-turn rustle via Web Audio API.
 */
function playPaperFlipSound(audioCtxRef) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === "suspended") {
      ctx.resume();
    }

    const duration = 0.19;
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < length; i++) {
      const t = i / length;
      const env = Math.sin(Math.PI * t) * Math.pow(1 - t, 0.7);
      data[i] = (Math.random() * 2 - 1) * env * 0.25;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1400, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(2600, ctx.currentTime + duration * 0.6);
    filter.Q.value = 1.1;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.22, ctx.currentTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  } catch {
    // Audio playback optional
  }
}

/**
 * Picks the best matching hand-drawn black-ink diary illustration for every
 * main category or iconic chapter. Blended directly into the weathered paper
 * with mix-blend-mode: multiply.
 */
function getIllustrationForEntry(title = "", category = "", index = 0) {
  const hay = `${title} ${category}`.toLowerCase();
  if (hay.includes("wendigo")) {
    return { src: "/journal/illus-wendigo.png", alt: "Wendigo ink illustration", tall: true, isWendigo: true };
  }
  if (hay.includes("leviathan")) {
    return { src: "/journal/illus-leviathan.png", alt: "Leviathan ink illustration", tall: false };
  }
  if (hay.includes("dragon")) {
    return { src: "/journal/illus-dragon.png", alt: "Dragon ink illustration", tall: false };
  }
  if (hay.includes("angel") || hay.includes("archangel") || hay.includes("seraph") || hay.includes("castiel")) {
    return { src: "/journal/illus-angel.png", alt: "Archangel ink illustration", tall: true };
  }
  if (hay.includes("demon") || hay.includes("azazel") || hay.includes("hell") || hay.includes("crowley") || hay.includes("lucifer")) {
    return { src: "/journal/illus-demon.png", alt: "Demon ink illustration", tall: true };
  }
  if (hay.includes("colt") || hay.includes("blade") || hay.includes("weapon") || hay.includes("relic") || hay.includes("artifact") || hay.includes("knife")) {
    return { src: "/journal/illus-relics.png", alt: "Hunter relic ink illustration", tall: false };
  }
  if (hay.includes("witch") || hay.includes("hex") || hay.includes("coven") || hay.includes("spell")) {
    return { src: "/journal/illus-witches.png", alt: "Witchcraft raven ink illustration", tall: true };
  }
  if (hay.includes("ritual") || hay.includes("symbol") || hay.includes("sigil") || hay.includes("trap") || hay.includes("ward")) {
    return { src: "/journal/illus-rituals.png", alt: "Occult seal ink illustration", tall: false };
  }
  if (hay.includes("hunter") || hay.includes("winchester") || hay.includes("bobby") || hay.includes("men of letters")) {
    return { src: "/journal/illus-hunters.png", alt: "Hunter compass ink illustration", tall: false };
  }

  const fallbacks = [
    { src: "/journal/illus-rituals.png", alt: "Occult seal illustration", tall: false },
    { src: "/journal/illus-witches.png", alt: "Raven ink illustration", tall: true },
    { src: "/journal/illus-demon.png", alt: "Demon ink illustration", tall: true },
    { src: "/journal/illus-hunters.png", alt: "Compass ink illustration", tall: false },
  ];
  return fallbacks[index % fallbacks.length];
}

/**
 * Cleans wiki parentheticals like "Wendigo (creature)" -> "Wendigo" so headings
 * read like a real handwritten diary instead of a wiki database dump.
 */
function cleanDiaryTitle(raw = "") {
  return raw.replace(/\s*\([^)]*\)\s*/g, "").trim() || raw;
}

/**
 * Inner PageFlip mount component.
 * Uses a hidden React-owned template (`sourceRef`) and clones `.jw-page` nodes into a fresh
 * StPageFlip host (`hostRef`) with delegated clicks so React 19 StrictMode double-mounting
 * never loses DOM pages when `pf.destroy()` runs.
 */
function FlipBookSurface({
  pages,
  activeChar,
  onSummonAboutLore,
  onFlipIndexChange,
  flipRef,
  soundEnabled,
  audioCtxRef,
  onJumpToPage,
}) {
  const sourceRef = useRef(null);
  const hostRef = useRef(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  useEffect(() => {
    const srcEl = sourceRef.current;
    const hostEl = hostRef.current;
    if (!srcEl || !hostEl) return;

    hostEl.innerHTML = "";
    const bookRoot = document.createElement("div");
    bookRoot.className = "jw-pf-root";

    const templatePages = srcEl.querySelectorAll(".jw-page");
    templatePages.forEach((node) => {
      bookRoot.appendChild(node.cloneNode(true));
    });
    hostEl.appendChild(bookRoot);

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const isNarrow = typeof window !== "undefined" && window.innerWidth < 860;

    const pf = new PageFlip(bookRoot, {
      width: 455,
      height: 590,
      size: "fixed",
      minWidth: 280,
      maxWidth: 520,
      minHeight: 420,
      maxHeight: 620,
      drawShadow: true,
      flippingTime: prefersReduced ? 120 : 720,
      usePortrait: isNarrow,
      startZIndex: 2,
      autoSize: false,
      maxShadowOpacity: 0.68,
      showCover: false,
      mobileScrollSupport: true,
      clickEventForward: true,
      useMouseEvents: true,
      swipeDistance: 28,
      showPageCorners: true,
      disableFlipByClick: false,
    });

    const clonedPages = bookRoot.querySelectorAll(".jw-page");
    if (clonedPages.length > 0) {
      pf.loadFromHTML(clonedPages);
    }

    pf.on("flip", (e) => {
      onFlipIndexChange(e.data);
      if (soundEnabledRef.current) {
        playPaperFlipSound(audioCtxRef);
      }
    });

    flipRef.current = pf;
    onFlipIndexChange(0);

    return () => {
      flipRef.current = null;
      try {
        pf.destroy();
      } catch {
        // Ignore cleanup errors
      }
      if (hostEl) {
        hostEl.innerHTML = "";
      }
    };
  }, [pages, activeChar]);

  const handleHostPointerDown = (e) => {
    if (
      e.target.closest("[data-jump-page]") ||
      e.target.closest("[data-ask-lore]") ||
      e.target.closest(".jw-diary-scroll") ||
      e.target.closest(".jw-index-list")
    ) {
      e.stopPropagation();
    }
  };

  const handleHostClick = (e) => {
    const jumpBtn = e.target.closest("[data-jump-page]");
    if (jumpBtn) {
      e.stopPropagation();
      const targetIdx = Number(jumpBtn.getAttribute("data-jump-page"));
      if (!Number.isNaN(targetIdx)) {
        onJumpToPage(targetIdx);
      }
      return;
    }
    const askBtn = e.target.closest("[data-ask-lore]");
    if (askBtn) {
      e.stopPropagation();
      const title = askBtn.getAttribute("data-ask-lore");
      if (title) {
        onSummonAboutLore(title);
      }
    }
  };

  return (
    <div className="jw-flip-stage">
      {/* Hidden React-owned diary page templates */}
      <div ref={sourceRef} style={{ display: "none" }} aria-hidden="true">
        {/* PAGE 0 (LEFT): CLEAN HANDWRITTEN DIARY CONTENTS */}
        <div className="jw-page jw-page-left" data-density="soft">
          <div className="jw-punch-holes right-holes" aria-hidden="true">
            <span className="jw-hole" />
            <span className="jw-hole" />
            <span className="jw-hole" />
          </div>

          <div className="jw-diary-sheet">
            <h2 className="jw-diary-heading">John Winchester&apos;s Journal</h2>

            <ul className="jw-index-list">
              {pages.map((item, i) => (
                <li key={`${item.title}-${i}`}>
                  <button
                    type="button"
                    className="jw-index-btn"
                    data-jump-page={i + 1}
                  >
                    <span className="jw-idx-name">{cleanDiaryTitle(item.title)}</span>
                    <span className="jw-idx-dots" />
                    <span className="jw-idx-pg">{i + 2}</span>
                  </button>
                </li>
              ))}
            </ul>

            <div className="jw-page-foot">
              <span className="jw-quiet-pg">1</span>
            </div>
          </div>
        </div>

        {/* PAGES 1..N: CLEAN AUTHENTIC ILLUSTRATED HANDWRITTEN DIARY PAGES */}
        {pages.map((entry, idx) => {
          const pageIndex = idx + 1;
          const isLeft = pageIndex % 2 === 0;
          const cleanBody = (entry.text || "").trim();
          const displayTitle = cleanDiaryTitle(entry.title);
          const illus = getIllustrationForEntry(entry.title, entry.category, idx);

          return (
            <div
              key={`${entry.title}-${idx}`}
              className={`jw-page ${isLeft ? "jw-page-left" : "jw-page-right"} ${
                illus.isWendigo ? "has-anasazi" : ""
              }`}
              data-density="soft"
            >
              <div
                className={`jw-punch-holes ${isLeft ? "right-holes" : "left-holes"}`}
                aria-hidden="true"
              >
                <span className="jw-hole" />
                <span className="jw-hole" />
                <span className="jw-hole" />
              </div>

              {/* Iconic Anasazi protective glyphs strip along the inner edge on Wendigo page */}
              {illus.isWendigo && (
                <img
                  src="/journal/illus-anasazi.png"
                  alt=""
                  aria-hidden="true"
                  className="jw-anasazi-strip"
                  draggable={false}
                />
              )}

              <div className="jw-diary-sheet">
                <h3 className="jw-diary-heading">{displayTitle}</h3>

                {/* Full-height scrollable diary body with hand-drawn illustration wrapped right into the prose */}
                <div className="jw-diary-scroll">
                  <figure
                    className={`jw-illus-figure ${isLeft ? "float-left" : "float-right"} ${
                      illus.tall ? "is-tall" : "is-wide"
                    }`}
                  >
                    <img
                      src={illus.src}
                      alt={illus.alt}
                      className="jw-illus-img"
                      draggable={false}
                    />
                  </figure>
                  <p className="jw-diary-prose">{cleanBody}</p>
                </div>

                <div className="jw-page-foot">
                  <button
                    type="button"
                    className="jw-ink-ask-link"
                    data-ask-lore={entry.title}
                  >
                    Ask {activeChar.split(" ")[0]} →
                  </button>
                  <span className="jw-quiet-pg">{pageIndex + 1}</span>
                </div>
              </div>
            </div>
          );
        })}

        {/* Keep even page count for clean 2-page spread closure */}
        {(pages.length + 1) % 2 !== 0 && (
          <div className="jw-page jw-page-right" data-density="soft">
            <div className="jw-punch-holes left-holes" aria-hidden="true">
              <span className="jw-hole" />
              <span className="jw-hole" />
              <span className="jw-hole" />
            </div>
            <div className="jw-diary-sheet jw-blank-back">
              <img
                src="/journal/illus-rituals.png"
                alt=""
                aria-hidden="true"
                className="jw-back-seal"
                draggable={false}
              />
              <button
                type="button"
                className="jw-ink-ask-link"
                data-jump-page={0}
              >
                ← Back to start
              </button>
              <div className="jw-page-foot">
                <span className="jw-quiet-pg">{pages.length + 2}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Live StPageFlip Mount Host */}
      <div
        ref={hostRef}
        className="jw-flipbook-mount"
        onMouseDownCapture={handleHostPointerDown}
        onTouchStartCapture={handleHostPointerDown}
        onClick={handleHostClick}
      />

      {/* Brushed Chrome 3-Ring Metal Spine */}
      <div className="jw-chrome-spine" aria-hidden="true">
        <div className="jw-spine-rail" />
        <div className="jw-chrome-ring top-ring" />
        <div className="jw-chrome-ring mid-ring" />
        <div className="jw-chrome-ring bot-ring" />
      </div>
    </div>
  );
}

/**
 * John Winchester's Authentic Weathered Leather 3-Ring Diary.
 * Powered by StPageFlip (`page-flip`) with real weathered paper & distressed leather textures
 * and historical black-ink illustrations blended directly onto the lined pages.
 */
export function GrimoireBook({ activeChar, onSummonAboutLore }) {
  const [query, setQuery] = useState("");
  const [activeCat, setActiveCat] = useState("ALL");
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const flipRef = useRef(null);
  const audioCtxRef = useRef(null);

  const searchArchive = useCallback(async (q, cat) => {
    setLoading(true);
    try {
      let items = [];
      if (!q.trim() && cat === "ALL") {
        const seedQueries = ["Wendigo", "Archangels", "Dragons", "Azazel", "The Colt", "Leviathan", "Angel Blade"];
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
      setEntries(items.slice(0, 16));
      setCurrentPage(0);
    } catch (err) {
      console.error("Journal fetch failed:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    searchArchive("", "ALL");
  }, [searchArchive]);

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      if (e.key === "ArrowRight") {
        flipRef.current?.flipNext("bottom");
      } else if (e.key === "ArrowLeft") {
        flipRef.current?.flipPrev("bottom");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const totalPages = entries.length + 1 + ((entries.length + 1) % 2 !== 0 ? 1 : 0);

  const bookKey = useMemo(
    () => `${activeCat}::${entries.map((e) => e.title).join("|")}`,
    [activeCat, entries]
  );

  const handleJumpToPage = useCallback((pageIdx) => {
    if (!flipRef.current) return;
    try {
      flipRef.current.flip(pageIdx, "top");
    } catch {
      flipRef.current.turnToPage(pageIdx);
    }
  }, []);

  return (
    <div className="jw-desk">
      {/* Top Wooden-Desk Search & Category Tabs */}
      <div className="jw-desk-toolbar">
        <form
          className="jw-search-bar"
          onSubmit={(e) => {
            e.preventDefault();
            searchArchive(query, activeCat);
          }}
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search journal (Wendigo, Archangels, Dragons, Colt...)"
            className="jw-search-input"
          />
          <button type="submit" className="jw-brass-btn">
            {loading ? "Searching..." : "Search"}
          </button>
        </form>

        <div className="jw-divider-tabs" role="tablist" aria-label="Journal categories">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={activeCat === c.id}
              className={`jw-manila-tab ${activeCat === c.id ? "active" : ""}`}
              onClick={() => {
                setActiveCat(c.id);
                searchArchive(query, c.id);
              }}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* REAL DISTRESSED LEATHER 3-RING BINDER */}
      <div className="jw-leather-binder">
        <div className="jw-leather-stitching" aria-hidden="true" />

        {/* Left inside leather pocket with HW blind-emboss + tucked clippings */}
        <aside className="jw-left-pocket" aria-label="Tucked clippings">
          <button
            type="button"
            className="jw-tucked-clip clip-fire"
            onClick={() => {
              setQuery("Azazel");
              searchArchive("Azazel", "ALL");
            }}
            title="Nov 2, 1983 House Fire"
          >
            <span className="clip-head">LAWRENCE JOURNAL</span>
            <span className="clip-sub">HOUSE FIRE KILLS MOTHER OF TWO</span>
          </button>

          <button
            type="button"
            className="jw-tucked-clip clip-mystery"
            onClick={() => {
              setQuery("Trickster");
              searchArchive("Trickster", "ALL");
            }}
            title="Broward County Mystery Spot"
          >
            <span className="clip-head">BROWARD COUNTY</span>
            <span className="clip-sub">MYSTERY SPOT</span>
          </button>

          <button
            type="button"
            className="jw-tucked-clip clip-missing"
            onClick={() => {
              setQuery("Wendigo");
              searchArchive("Wendigo", "ALL");
            }}
            title="Blackwater Ridge Missing Person"
          >
            <span className="clip-head">MISSING PERSON</span>
            <span className="clip-sub">BLACKWATER RIDGE</span>
          </button>

          <div className="jw-pocket-flap" aria-hidden="true">
            <span className="jw-hw-emboss">HW</span>
          </div>
        </aside>

        {/* CENTER INTERACTIVE 3D PAGE-FLIP DIARY */}
        <div className="jw-book-well">
          {loading && entries.length === 0 ? (
            <div className="jw-loading-sheet">Opening journal...</div>
          ) : entries.length === 0 ? (
            <div className="jw-loading-sheet">
              No pages found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <FlipBookSurface
              key={bookKey}
              pages={entries}
              activeChar={activeChar}
              onSummonAboutLore={onSummonAboutLore}
              onFlipIndexChange={setCurrentPage}
              flipRef={flipRef}
              soundEnabled={soundEnabled}
              audioCtxRef={audioCtxRef}
              onJumpToPage={handleJumpToPage}
            />
          )}
        </div>

        {/* Right-side stitched leather clasp strap */}
        <div className="jw-clasp-strap" aria-hidden="true">
          <span className="jw-clasp-stud" />
        </div>
      </div>

      {/* Minimal Bottom Flip Controls */}
      <div className="jw-desk-footer">
        <div className="jw-nav-controls">
          <button
            type="button"
            className="jw-brass-btn"
            disabled={currentPage <= 0}
            onClick={() => flipRef.current?.flipPrev("bottom")}
          >
            ← Prev
          </button>
          <button
            type="button"
            className="jw-brass-btn"
            disabled={currentPage === 0}
            onClick={() => handleJumpToPage(0)}
          >
            Contents
          </button>
          <button
            type="button"
            className="jw-brass-btn"
            disabled={currentPage >= totalPages - 2}
            onClick={() => flipRef.current?.flipNext("bottom")}
          >
            Next →
          </button>
        </div>

        <div className="jw-page-status">
          <span>
            Pages {currentPage + 1}–{Math.min(totalPages, currentPage + 2)} of {totalPages}
          </span>
        </div>

        <button
          type="button"
          className={`jw-sfx-btn ${soundEnabled ? "on" : "off"}`}
          onClick={() => setSoundEnabled((s) => !s)}
        >
          Sound: {soundEnabled ? "On" : "Off"}
        </button>
      </div>
    </div>
  );
}
