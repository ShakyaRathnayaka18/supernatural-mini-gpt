import React from "react";
import { CASSETTE_TRACKS, CHARACTERS, NEWSPAPER_CLIPPINGS } from "../data/characters";

/**
 * HuntersJournal.neocities.org + Crybaby.moe tribute:
 * Sharp-edged bloodstained hunter cards with Dean's blue Caveat notes,
 * 3-ring brass binder yellowed newspaper clippings, and tucked-away control_panel.exe.
 * Zero Lucide icons — pure Neocities typography & tactile paper/metal borders.
 */
export function DossierWall({
  activeChar,
  onSelectCharAndChat,
  onInvestigateClipping,
  fx,
  onToggleFx,
  tapeIdx,
  onNextTape,
  temperature,
  onChangeTemp,
  useLore,
  onToggleLore,
}) {
  return (
    <div className="evidence-wall">
      <div className="wall-section-bar">
        <h2 className="cursed-section-title">HUNTER &amp; ENTITY CASE FILES</h2>
        <span className="wall-stamp">SINGER SALVAGE ARCHIVE</span>
      </div>

      <div className="hunter-cards-grid">
        {Object.entries(CHARACTERS).map(([name, cfg]) => {
          const isSelected = name === activeChar;
          return (
            <article
              key={name}
              className={`journal-entry-card ${isSelected ? "selected-vessel" : ""}`}
            >
              <img
                src={`/portraits/${cfg.id}.png`}
                alt=""
                aria-hidden="true"
                className="dossier-card-portrait"
              />
              <span className="bloodstain-blob" aria-hidden="true" />

              <div className="entry-date-stamp">{cfg.stampDate}</div>
              <h3 className="entry-hunter-name">{name}</h3>
              <p className="entry-typewriter-body">{cfg.bio}</p>

              <div className="entry-weapon-line">
                <strong>ARSENAL:</strong> {cfg.weapon}
              </div>

              <div className="dean-blue-note">
                <span className="dean-prefix">- DEAN: </span>
                {cfg.deanNote}
              </div>

              <button
                type="button"
                className="summon-vessel-btn"
                onClick={() => onSelectCharAndChat(name)}
              >
                Speak with {cfg.shortName} →
              </button>
            </article>
          );
        })}
      </div>

      <div className="wall-lower-split">
        <div className="clippings-column">
          <div className="wall-section-bar">
            <h2 className="cursed-section-title">TORN PRESS CLIPPINGS (1983–2007)</h2>
            <span className="wall-stamp">3-RING BINDER</span>
          </div>

          <div className="news-clippings-grid">
            {NEWSPAPER_CLIPPINGS.map((clip) => (
              <article key={clip.headline} className="aged-news-clipping">
                <div className="binder-rings" aria-hidden="true">
                  <span className="brass-ring" />
                  <span className="brass-ring" />
                  <span className="brass-ring" />
                </div>

                <div className="news-paper-sheet">
                  <div className="news-dateline">{clip.date}</div>
                  <h4 className="news-headline">{clip.headline}</h4>
                  <p className="news-columns-body">{clip.excerpt}</p>
                  <button
                    type="button"
                    className="news-investigate-link"
                    onClick={() => onInvestigateClipping(clip.query)}
                  >
                    Investigate: {clip.query} →
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* crybaby.moe Haunted Win98 control_panel.exe (tucks all FX & AI knobs out of the main desk!) */}
        <aside className="ritual-exe-panel" aria-label="Atmosphere and Archive Settings">
          <div className="exe-titlebar">
            <span className="exe-title">control_panel.exe</span>
            <span className="exe-close-box">×</span>
          </div>

          <div className="exe-body">
            <label className="exe-check-row">
              <input type="checkbox" checked={fx.candle} onChange={() => onToggleFx("candle")} />
              <span>candlelight flicker vignette</span>
            </label>
            <label className="exe-check-row">
              <input type="checkbox" checked={fx.ash} onChange={() => onToggleFx("ash")} />
              <span>drifting brimstone ash</span>
            </label>
            <label className="exe-check-row">
              <input type="checkbox" checked={fx.crt} onChange={() => onToggleFx("crt")} />
              <span>ghostfacers VHS scanlines</span>
            </label>
            <label className="exe-check-row">
              <input type="checkbox" checked={fx.squiggly} onChange={() => onToggleFx("squiggly")} />
              <span>cursed writhing ink headers</span>
            </label>

            <div className="exe-divider" />

            <label className="exe-check-row">
              <input type="checkbox" checked={useLore} onChange={onToggleLore} />
              <span>auto-consult 960 lore files</span>
            </label>
            <div className="exe-slider-row">
              <div className="exe-slider-head">
                <label htmlFor="exe-temp">creativity</label>
                <span>{temperature.toFixed(2)}</span>
              </div>
              <input
                id="exe-temp"
                type="range"
                min="0.2"
                max="1.0"
                step="0.05"
                value={temperature}
                onChange={(e) => onChangeTemp(parseFloat(e.target.value))}
              />
            </div>

            <div className="exe-divider" />

            <div className="impala-deck-mini">
              <div className="deck-head">
                <span>1967 IMPALA TAPE BOX</span>
                <button type="button" onClick={onNextTape} className="exe-mini-btn">
                  FLIP
                </button>
              </div>
              <div className="deck-now-playing">
                {CASSETTE_TRACKS[tapeIdx].side} — {CASSETTE_TRACKS[tapeIdx].title}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
