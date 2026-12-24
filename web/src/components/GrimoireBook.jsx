import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PageFlip } from "page-flip";

const CATEGORIES = [
  { id: "ALL", label: "ALL" },
  { id: "Creatures & Spirits", label: "CREATURES" },
  { id: "Demons", label: "DEMONS" },
  { id: "Angels", label: "ANGELS" },
  { id: "Weapons & Mystical Artifacts", label: "RELICS" },
  { id: "Symbols & Rituals", label: "RITUALS" },
  { id: "Witches", label: "WITCHES" },
  { id: "Hunters", label: "HUNTERS" },
];

const PLANNER_DATES = [
  "NOV 2, 1983",
  "OCT 18, 1990",
  "OCT 19, 1990",
  "OCT 22, 1990",
  "OCT 25, 1990",
  "OCT 28, 1990",
  "NOV 04, 1990",
  "NOV 11, 1990",
  "NOV 17, 1990",
  "NOV 24, 1990",
  "DEC 03, 1990",
  "DEC 12, 1990",
];

const PLANNER_HOURS = ["8am", "9", "10", "11", "Noon", "1pm", "2", "3", "4", "5"];

/**
 * Synthesizes a subtle, dry-paper page-turn rustle via Web Audio API.
 * Zero external files needed; respects user mute toggle.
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
      // Soft attack, papery mid-swish, quick dry decay
      const env = Math.sin(Math.PI * t) * Math.pow(1 - t, 0.7);
      data[i] = (Math.random() * 2 - 1) * env * 0.28;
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
    gain.gain.linearRampToValueAtTime(0.24, ctx.currentTime + 0.04);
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
 * Extracts a punchy thick-marker kill/weakness callout from the lore text,
 * mimicking John Winchester's circled "FIRE" / "[ PART MAN / PART BEAST ]" notes.
 */
function extractKillCallout(title = "", text = "", category = "") {
  const hay = `${title} ${text}`.toLowerCase();
  if (hay.includes("wendigo") || hay.includes("flamethrower") || hay.includes("flare")) {
    return { boxed: "PART MAN / PART BEAST", circled: "FIRE" };
  }
  if (hay.includes("borax")) {
    return { boxed: "LEVIATHAN // PURGATORY", circled: "BORAX" };
  }
  if (hay.includes("angel blade") || category.toLowerCase().includes("angel")) {
    return { boxed: "CELESTIAL // HIGH THREAT", circled: "ANGEL BLADE" };
  }
  if (hay.includes("the colt") || hay.includes("colt")) {
    return { boxed: "SAMUEL COLT // 1835", circled: "13 BULLETS" };
  }
  if (hay.includes("decapitat")) {
    return { boxed: "LIVES IN PACKS", circled: "DECAPITATE" };
  }
  if (hay.includes("silver")) {
    return { boxed: "SHAPESHIFTER / BEAST", circled: "SILVER" };
  }
  if (hay.includes("salt") && hay.includes("burn")) {
    return { boxed: "VENGEFUL SPIRIT", circled: "SALT & BURN" };
  }
  if (hay.includes("holy water") || hay.includes("exorcis") || category.toLowerCase().includes("demon")) {
    return { boxed: "BLACK EYES // SULFUR", circled: "DEVIL'S TRAP" };
  }
  if (hay.includes("dead man")) {
    return { boxed: "BLOOD FEEDER", circled: "DEAD MAN'S BLOOD" };
  }
  if (hay.includes("iron")) {
    return { boxed: "COLD IRON WEAKNESS", circled: "PURE IRON" };
  }
  if (hay.includes("fire") || hay.includes("burn")) {
    return { boxed: "HIGHLY HOSTILE", circled: "FIRE" };
  }
  return { boxed: "FIELD VERIFIED", circled: "SALT & IRON" };
}

/**
 * Hand-drawn raw ink sketches rendered with mix-blend-mode: multiply
 * directly onto John's pale-blue ruled day-planner sheets.
 */
function JournalInkSketch({ title, category, index }) {
  const lower = `${title} ${category}`.toLowerCase();

  // Authentic extracted Wendigo silhouette from John Winchester's real journal page!
  if (lower.includes("wendigo")) {
    return (
      <img
        src="/journal/wendigo-sketch.png"
        alt="John Winchester hand-drawn Wendigo ink sketch"
        className="jw-wendigo-sketch"
        draggable={false}
      />
    );
  }

  // Hand-drawn rough pentagram / devil's trap in black & red ballpoint ink
  if (lower.includes("demon") || lower.includes("azazel") || lower.includes("hell") || index % 3 === 0) {
    return (
      <svg className="jw-ink-svg" viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="50" fill="none" stroke="#1e1712" strokeWidth="2.2" strokeDasharray="12 3 28 2" />
        <circle cx="60" cy="60" r="44" fill="none" stroke="#8f1313" strokeWidth="1.2" />
        <polygon
          points="60,14 73,98 18,44 102,44 47,98"
          fill="none"
          stroke="#1e1712"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <text x="54" y="11" fontSize="8" fill="#8f1313" fontFamily="Patrick Hand SC, cursive">N</text>
        <text x="106" y="63" fontSize="8" fill="#8f1313" fontFamily="Patrick Hand SC, cursive">E</text>
        <text x="5" y="63" fontSize="8" fill="#8f1313" fontFamily="Patrick Hand SC, cursive">W</text>
        <text x="55" y="116" fontSize="8" fill="#8f1313" fontFamily="Patrick Hand SC, cursive">S</text>
      </svg>
    );
  }

  // Angel banishing sigil in crimson ink
  if (lower.includes("angel") || lower.includes("archangel") || index % 3 === 1) {
    return (
      <svg className="jw-ink-svg" viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="46" fill="none" stroke="#8f1313" strokeWidth="2.4" strokeDasharray="18 4 30 3" />
        <path d="M60 16 L60 104 M24 44 L96 76 M96 44 L24 76" stroke="#8f1313" strokeWidth="2" />
        <circle cx="60" cy="60" r="14" fill="none" stroke="#1e1712" strokeWidth="1.8" />
        <path d="M35 28 Q60 40 85 28 M35 92 Q60 80 85 92" fill="none" stroke="#1e1712" strokeWidth="1.6" />
      </svg>
    );
  }

  // Hunter's Enochian / Salt-circle diagram
  return (
    <svg className="jw-ink-svg" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="47" fill="none" stroke="#1e1712" strokeWidth="2" />
      <rect x="28" y="28" width="64" height="64" fill="none" stroke="#1e1712" strokeWidth="1.6" transform="rotate(45 60 60)" />
      <circle cx="60" cy="60" r="20" fill="none" stroke="#8f1313" strokeWidth="1.8" />
      <path d="M60 22 L60 98 M22 60 L98 60" stroke="#1e1712" strokeWidth="1.3" strokeDasharray="4 3" />
    </svg>
  );
}

/**
 * Tiny 1990 3-month calendar footer printed at the bottom of real Day-Timer planner sheets.
 */
function PlannerMiniCalendar({ pageNum }) {
  return (
    <div className="jw-mini-cal" aria-hidden="true">
      <span>OCT 1990 // S M T W T F S</span>
      <span>NOV 1990 // DAY-TIMER INC.</span>
      <span>P.{String(pageNum).padStart(2, "0")}</span>
    </div>
  );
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
  query,
  activeCat,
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

    // Clear host and clone fresh pages from React-owned template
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
      height: 585,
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
      maxShadowOpacity: 0.62,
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
        // Ignore cleanup errors if already unmounted
      }
      if (hostEl) {
        hostEl.innerHTML = "";
      }
    };
  }, [pages, activeChar]);

  // Delegated click & pointer-down protection for interactive buttons inside cloned pages
  const handleHostPointerDown = (e) => {
    if (
      e.target.closest("[data-jump-page]") ||
      e.target.closest("[data-ask-lore]") ||
      e.target.closest(".jw-lore-prose") ||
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
      {/* Hidden React-owned page templates (never mutated by StPageFlip) */}
      <div ref={sourceRef} style={{ display: "none" }} aria-hidden="true">
        {/* PAGE 0 (LEFT): JOHN'S HANDWRITTEN INDEX & CASE LOG */}
        <div className="jw-page jw-page-left" data-density="soft">
          <div className="jw-punch-holes right-holes" aria-hidden="true">
            <span className="jw-hole" />
            <span className="jw-hole" />
            <span className="jw-hole" />
          </div>

          <div className="jw-planner-sheet">
            <header className="jw-sheet-top">
              <div className="jw-sheet-month">
                <strong>OCTOBER 1990</strong>
                <span>DAY-TIMER // FIELD INDEX</span>
              </div>
              <span className="jw-red-count">INDEX</span>
            </header>

            <div className="jw-sheet-body">
              <div className="jw-hours-rail" aria-hidden="true">
                {PLANNER_HOURS.map((h) => (
                  <span key={h}>{h}</span>
                ))}
              </div>

              <div className="jw-handwritten-col">
                <h2 className="jw-ink-title">
                  JOHN WINCHESTER&apos;S JOURNAL
                </h2>
                <p className="jw-red-subnote">
                  {query.trim()
                    ? `FILTERED: "${query.toUpperCase()}" (${pages.length} ENTRIES)`
                    : activeCat !== "ALL"
                    ? `TAB: ${activeCat.toUpperCase()} (${pages.length} ENTRIES)`
                    : `960 LORE ARCHIVE — CLICK ANY CASE TO FLIP`}
                </p>

                <ul className="jw-index-list">
                  {pages.map((item, i) => (
                    <li key={`${item.title}-${i}`}>
                      <button
                        type="button"
                        className="jw-index-btn"
                        data-jump-page={i + 1}
                      >
                        <span className="jw-idx-mark">✦</span>
                        <span className="jw-idx-name">{item.title}</span>
                        <span className="jw-idx-dots" />
                        <span className="jw-idx-pg">p.{i + 2}</span>
                      </button>
                    </li>
                  ))}
                </ul>

                <div className="jw-bobby-sticky">
                  <span className="jw-paperclip" aria-hidden="true" />
                  <strong>BOBBY&apos;S NOTE:</strong> Drag any page corner to flip, or click a case above. Don&apos;t lose this book, boys.
                </div>
              </div>
            </div>

            <PlannerMiniCalendar pageNum={1} />
          </div>
        </div>

        {/* PAGES 1..N: AUTHENTIC 1990s DAY-PLANNER LORE PAGES */}
        {pages.map((entry, idx) => {
          const pageIndex = idx + 1;
          const isLeft = pageIndex % 2 === 0;
          const dateLabel = PLANNER_DATES[idx % PLANNER_DATES.length];
          const callout = extractKillCallout(entry.title, entry.text, entry.category);
          const cleanBody = (entry.text || "").trim();

          return (
            <div
              key={`${entry.title}-${idx}`}
              className={`jw-page ${isLeft ? "jw-page-left" : "jw-page-right"}`}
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

              <div className="jw-planner-sheet">
                <header className="jw-sheet-top">
                  <div className="jw-sheet-month">
                    <strong>{dateLabel}</strong>
                    <span>{entry.category.toUpperCase()}</span>
                  </div>
                  <span className="jw-red-count">{48 + idx} OF 87</span>
                </header>

                <div className="jw-sheet-body">
                  <div className="jw-hours-rail" aria-hidden="true">
                    {PLANNER_HOURS.map((h) => (
                      <span key={h}>{h}</span>
                    ))}
                  </div>

                  <div className="jw-handwritten-col">
                    <div className="jw-entry-head-row">
                      <div>
                        <h3 className="jw-entry-title">{entry.title}</h3>
                        <div className="jw-marker-box">{callout.boxed}</div>
                      </div>
                      <div className="jw-sketch-wrap">
                        <JournalInkSketch
                          title={entry.title}
                          category={entry.category}
                          index={idx}
                        />
                      </div>
                    </div>

                    <div className="jw-lore-prose">{cleanBody}</div>

                    <div className="jw-page-bottom-row">
                      <div className="jw-circled-kill" title="John's circled weakness note">
                        {callout.circled}
                      </div>

                      <button
                        type="button"
                        className="jw-ask-clip-btn"
                        data-ask-lore={entry.title}
                      >
                        <span className="jw-paperclip small" aria-hidden="true" />
                        Ask {activeChar.split(" ")[0]}
                      </button>
                    </div>
                  </div>
                </div>

                <PlannerMiniCalendar pageNum={pageIndex + 1} />
              </div>
            </div>
          );
        })}

        {/* Ensure an even number of pages so the last spread closes neatly */}
        {(pages.length + 1) % 2 !== 0 && (
          <div className="jw-page jw-page-right" data-density="soft">
            <div className="jw-punch-holes left-holes" aria-hidden="true">
              <span className="jw-hole" />
              <span className="jw-hole" />
              <span className="jw-hole" />
            </div>
            <div className="jw-planner-sheet">
              <header className="jw-sheet-top">
                <div className="jw-sheet-month">
                  <strong>PROJECT UPDATE</strong>
                  <span>END OF SECTION</span>
                </div>
                <span className="jw-red-count">NOTES</span>
              </header>
              <div className="jw-sheet-body">
                <div className="jw-hours-rail" aria-hidden="true">
                  {PLANNER_HOURS.map((h) => (
                    <span key={h}>{h}</span>
                  ))}
                </div>
                <div className="jw-handwritten-col jw-back-note">
                  <h3 className="jw-entry-title">END OF CURRENT FILE</h3>
                  <p className="jw-red-subnote">
                    SEARCH THE BAR ABOVE TO PULL ANY OF THE 960 ARCHIVED SUPERNATURAL LORE FILES INTO JOHN&apos;S BINDER.
                  </p>
                  <div className="jw-marker-box">35-111 // LAWRENCE, KS</div>
                  <button
                    type="button"
                    className="jw-ask-clip-btn"
                    data-jump-page={0}
                  >
                    ← Flip Back to Index
                  </button>
                </div>
              </div>
              <PlannerMiniCalendar pageNum={pages.length + 2} />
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

      {/* Floating Chrome 3-Ring Metal Spine (matches JohnWinchesterJournal_1.webp & 5.webp) */}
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
 * John Winchester's Authentic 1990s Saddle-Tan Stitched Leather 3-Ring Day-Planner Journal.
 * Powered by StPageFlip (`page-flip`) for realistic 3D corner-drag & curl page turning.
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
        // Put Wendigo FIRST so John's iconic Wendigo sketch page opens right beside the Index!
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
      // Cap active binder pages to 16 per search so StPageFlip stays crisp & snappy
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

  // Keyboard arrow flipping when not typing in input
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
      {/* Top Wooden-Desk Archive Search & Manila Divider Tabs */}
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
            placeholder="Search John's 960 lore files (Wendigo, Archangels, Dragons, Colt...)"
            className="jw-search-input"
          />
          <button type="submit" className="jw-brass-btn">
            {loading ? "SEARCHING..." : "SEARCH JOURNAL"}
          </button>
        </form>

        <div className="jw-divider-tabs" role="tablist" aria-label="Lore categories">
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

      {/* SADDLE-TAN STITCHED LEATHER 3-RING BINDER */}
      <div className="jw-leather-binder">
        {/* Stitched perimeter seam */}
        <div className="jw-leather-stitching" aria-hidden="true" />

        {/* Left inside leather pocket with HW blind-emboss + tucked clippings */}
        <aside className="jw-left-pocket" aria-label="Tucked case clippings">
          <button
            type="button"
            className="jw-tucked-clip clip-fire"
            onClick={() => {
              setQuery("Azazel");
              searchArchive("Azazel", "ALL");
            }}
            title="Inspect Nov 2, 1983 House Fire case"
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
            title="Inspect Broward County Mystery Spot clipping"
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
            title="Inspect Blackwater Ridge Missing Person clipping"
          >
            <span className="clip-head">MISSING PERSON</span>
            <span className="clip-sub">BLACKWATER RIDGE</span>
          </button>

          <div className="jw-pocket-flap" aria-hidden="true">
            <span className="jw-hw-emboss">HW</span>
          </div>
        </aside>

        {/* CENTER INTERACTIVE 3D PAGE-FLIP BOOK */}
        <div className="jw-book-well">
          {loading && entries.length === 0 ? (
            <div className="jw-loading-sheet">
              Opening John Winchester&apos;s binder...
            </div>
          ) : entries.length === 0 ? (
            <div className="jw-loading-sheet">
              No field pages matched &ldquo;{query}&rdquo;. Try another monster or relic.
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
              query={query}
              activeCat={activeCat}
              onJumpToPage={handleJumpToPage}
            />
          )}
        </div>

        {/* Right-side stitched leather clasp strap with brass snap stud */}
        <div className="jw-clasp-strap" aria-hidden="true">
          <span className="jw-clasp-stud" />
        </div>
      </div>

      {/* Bottom Wooden-Desk Controls */}
      <div className="jw-desk-footer">
        <div className="jw-nav-controls">
          <button
            type="button"
            className="jw-brass-btn"
            disabled={currentPage <= 0}
            onClick={() => flipRef.current?.flipPrev("bottom")}
          >
            ← Prev Page
          </button>
          <button
            type="button"
            className="jw-brass-btn"
            disabled={currentPage === 0}
            onClick={() => handleJumpToPage(0)}
          >
            Index
          </button>
          <button
            type="button"
            className="jw-brass-btn"
            disabled={currentPage >= totalPages - 2}
            onClick={() => flipRef.current?.flipNext("bottom")}
          >
            Next Page →
          </button>
        </div>

        <div className="jw-page-status">
          <span>
            SPREAD {currentPage + 1}–{Math.min(totalPages, currentPage + 2)} OF {totalPages}
          </span>
          <span className="jw-hint-sep">•</span>
          <span>DRAG ANY CORNER TO FLIP</span>
        </div>

        <button
          type="button"
          className={`jw-sfx-btn ${soundEnabled ? "on" : "off"}`}
          onClick={() => setSoundEnabled((s) => !s)}
        >
          PAPER SFX: {soundEnabled ? "ON" : "OFF"}
        </button>
      </div>
    </div>
  );
}
