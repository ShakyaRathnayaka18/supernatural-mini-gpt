import React, { useEffect, useRef, useState } from "react";

const DEAN_PLAYLIST = [
  {
    side: "A-01",
    artist: "Kansas",
    title: "Carry On Wayward Son",
    query: "Kansas Carry On Wayward Son",
    fallbackUrl:
      "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/71/4e/97/714e9707-b396-30a2-83ee-9a0a411a77dc/mzaf_17771455412700079863.plus.aac.p.m4a",
  },
  {
    side: "A-02",
    artist: "AC/DC",
    title: "Back In Black",
    query: "AC DC Back in Black",
    fallbackUrl:
      "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/08/2e/ac/082eac8c-1d0e-f72f-7b37-b8e037ff1579/mzaf_7587164327744022409.plus.aac.p.m4a",
  },
  {
    side: "A-03",
    artist: "Blue Öyster Cult",
    title: "(Don't Fear) The Reaper",
    query: "Blue Oyster Cult Dont Fear The Reaper",
    fallbackUrl:
      "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview116/v4/4a/10/e8/4a10e8a0-e6fe-44ae-357f-15ea81f402eb/mzaf_15709773690911352688.plus.aac.p.m4a",
  },
  {
    side: "B-01",
    artist: "CCR",
    title: "Bad Moon Rising",
    query: "Creedence Clearwater Revival Bad Moon Rising",
    fallbackUrl:
      "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/38/cc/0e/38cc0ecd-6362-406c-a436-cda02b1b2ec6/mzaf_14867378299499617461.plus.aac.p.m4a",
  },
  {
    side: "B-02",
    artist: "Survivor",
    title: "Eye of the Tiger",
    query: "Survivor Eye of the Tiger",
    fallbackUrl:
      "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/fe/fa/9e/fefa9edd-c023-4d1c-1012-08bfb0ec69e6/mzaf_4651653238471209843.plus.aac.p.m4a",
  },
];

/** Subtle synthesized mechanical plastic cassette-deck button "clunk" via Web Audio API. */
function playDeckClick() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(165, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(52, ctx.currentTime + 0.045);
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.055);
    setTimeout(() => ctx.close(), 120);
  } catch (_) {}
}

/**
 * Realistic 1967 Chevy Impala Cassette Deck playing real Dean Winchester classic-rock tracks
 * via the free Apple iTunes Search API (direct HTML5 <audio> streams, zero API keys).
 */
export function ImpalaCassetteDeck() {
  const [trackIdx, setTrackIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0); // 0..1
  const [counter, setCounter] = useState("000");
  const [volume, setVolume] = useState(0.75);
  const [audioUrls, setAudioUrls] = useState(() =>
    DEAN_PLAYLIST.map((t) => t.fallbackUrl)
  );
  const audioRef = useRef(null);

  const track = DEAN_PLAYLIST[trackIdx];

  // Refresh fresh direct preview URLs from the free iTunes Search API on mount
  useEffect(() => {
    let cancelled = false;
    async function hydrateUrls() {
      const updated = [...DEAN_PLAYLIST.map((t) => t.fallbackUrl)];
      await Promise.all(
        DEAN_PLAYLIST.map(async (item, i) => {
          try {
            const res = await fetch(
              `https://itunes.apple.com/search?term=${encodeURIComponent(item.query)}&media=music&entity=song&limit=1`
            );
            if (!res.ok) return;
            const data = await res.json();
            if (data.results?.[0]?.previewUrl) {
              updated[i] = data.results[0].previewUrl;
            }
          } catch (_) {}
        })
      );
      if (!cancelled) setAudioUrls(updated);
    }
    hydrateUrls();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  // Auto-play when switching tracks while deck is already engaged
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.load();
    setProgress(0);
    setCounter("000");
    if (isPlaying) {
      audio.play().catch(() => setIsPlaying(false));
    }
  }, [trackIdx]);

  function togglePlay() {
    playDeckClick();
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  }

  function stepTrack(delta) {
    playDeckClick();
    setTrackIdx((i) => (i + delta + DEAN_PLAYLIST.length) % DEAN_PLAYLIST.length);
  }

  function handleTimeUpdate() {
    const audio = audioRef.current;
    if (!audio || !audio.duration) return;
    const pct = Math.min(1, audio.currentTime / audio.duration);
    setProgress(pct);
    setCounter(String(Math.floor(audio.currentTime * 3)).padStart(3, "0"));
  }

  function handleEnded() {
    setTrackIdx((i) => (i + 1) % DEAN_PLAYLIST.length);
  }

  // Left magnetic tape spool shrinks as right spool grows!
  const leftSpoolR = (21 - progress * 7).toFixed(1);
  const rightSpoolR = (14 + progress * 7).toFixed(1);

  return (
    <div className={`impala-cassette-deck ${isPlaying ? "playing" : ""}`}>
      <audio
        ref={audioRef}
        src={audioUrls[trackIdx]}
        preload="none"
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleEnded}
      />

      <div className="deck-top-strip">
        <span className="deck-brand">IMPALA &apos;67 DECK</span>
        <span className="deck-counter" title="Mechanical tape counter">
          {counter}
        </span>
      </div>

      {/* Realistic Animated Cassette Shell + Recessed Window */}
      <div className="cassette-bay">
        <svg viewBox="0 0 240 132" className="cassette-realistic-svg" role="img" aria-label={`Cassette tape: ${track.artist} - ${track.title}`}>
          <defs>
            <linearGradient id="cassettePlastic" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#26211e" />
              <stop offset="50%" stopColor="#161311" />
              <stop offset="100%" stopColor="#0d0b0a" />
            </linearGradient>
            <linearGradient id="tapeLabelPaper" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e8d6b2" />
              <stop offset="100%" stopColor="#cbb284" />
            </linearGradient>
            <linearGradient id="windowReflection" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="rgba(255,255,255,0.16)" />
              <stop offset="45%" stopColor="rgba(255,255,255,0.03)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0)" />
            </linearGradient>
          </defs>

          {/* Outer matte black cassette shell + 4 corner brass screws */}
          <rect x="4" y="4" width="232" height="124" rx="5" fill="url(#cassettePlastic)" stroke="#3d332c" strokeWidth="2" />
          {[
            [13, 13],
            [227, 13],
            [13, 119],
            [227, 119],
          ].map(([cx, cy], idx) => (
            <g key={idx}>
              <circle cx={cx} cy={cy} r="3.4" fill="#090807" stroke="#6b5c4d" strokeWidth="0.9" />
              <line x1={cx - 1.8} y1={cy} x2={cx + 1.8} y2={cy} stroke="#4f4338" strokeWidth="0.9" />
            </g>
          ))}

          {/* Vintage Aged Paper Cassette Label with Classic-Rock Crimson/Amber Stripes */}
          <rect x="18" y="13" width="204" height="84" rx="2" fill="url(#tapeLabelPaper)" stroke="#7a623c" strokeWidth="1" />
          <rect x="18" y="34" width="204" height="4" fill="#8b0000" />
          <rect x="18" y="39" width="204" height="2.5" fill="#c97b0e" />

          {/* Handwritten Sharpie Label Text */}
          <text x="26" y="29" fill="#1a120b" fontSize="12.5" fontFamily="Caveat, cursive" fontWeight="700">
            Dean&apos;s Mix — {track.artist}
          </text>
          <text x="214" y="28" textAnchor="end" fill="#7a1212" fontSize="7.5" fontFamily="Courier Prime, monospace" fontWeight="700">
            {track.side}
          </text>

          {/* Recessed Smoky Acrylic Reel Window */}
          <rect x="42" y="47" width="156" height="40" rx="4" fill="#0a0807" stroke="#473a2f" strokeWidth="1.5" />

          {/* Dynamic Brown Magnetic Tape Spools (left shrinks, right grows!) */}
          <circle cx="80" cy="67" r={leftSpoolR} fill="#361f12" stroke="#1f1109" strokeWidth="1" />
          <circle cx="160" cy="67" r={rightSpoolR} fill="#361f12" stroke="#1f1109" strokeWidth="1" />
          {/* Tape strip visible across center guide */}
          <line x1="80" y1="81" x2="160" y2="81" stroke="#4a2b18" strokeWidth="2.4" opacity="0.85" />

          {/* Left Spinning Toothed Cassette Hub */}
          <g className="cassette-hub">
            <circle cx="80" cy="67" r="11" fill="#e6dfd1" stroke="#241c17" strokeWidth="1.5" />
            <circle cx="80" cy="67" r="5" fill="#0d0b0a" />
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <line
                key={deg}
                x1="80"
                y1="57"
                x2="80"
                y2="61.5"
                stroke="#1c1612"
                strokeWidth="2.1"
                transform={`rotate(${deg}, 80, 67)`}
              />
            ))}
          </g>

          {/* Right Spinning Toothed Cassette Hub */}
          <g className="cassette-hub">
            <circle cx="160" cy="67" r="11" fill="#e6dfd1" stroke="#241c17" strokeWidth="1.5" />
            <circle cx="160" cy="67" r="5" fill="#0d0b0a" />
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <line
                key={deg}
                x1="160"
                y1="57"
                x2="160"
                y2="61.5"
                stroke="#1c1612"
                strokeWidth="2.1"
                transform={`rotate(${deg}, 160, 67)`}
              />
            ))}
          </g>

          {/* Subtle Window Acrylic Sheen */}
          <rect x="42" y="47" width="156" height="40" rx="4" fill="url(#windowReflection)" pointerEvents="none" />

          {/* Bottom Trapezoid Tape Head Bridge */}
          <polygon points="44,128 56,102 184,102 196,128" fill="#1c1816" stroke="#3b312a" strokeWidth="1.3" />
          <circle cx="72" cy="116" r="4" fill="#080706" stroke="#4f4238" strokeWidth="1" />
          <circle cx="168" cy="116" r="4" fill="#080706" stroke="#4f4238" strokeWidth="1" />
          <rect x="108" y="111" width="24" height="9" rx="1" fill="#080706" stroke="#4f4238" strokeWidth="0.9" />
        </svg>
      </div>

      {/* Current Track Readout + Bouncing Analog VU Level Bars */}
      <div className="deck-track-row">
        <span className="deck-song-name" title={`${track.artist} — ${track.title}`}>
          {track.title}
        </span>
        <div className="deck-vu-bars" aria-hidden="true">
          <span className="vu-bar b1" />
          <span className="vu-bar b2" />
          <span className="vu-bar b3" />
          <span className="vu-bar b4" />
        </div>
      </div>

      {/* Chunky 1980s Mechanical Transport Buttons & Volume Dial */}
      <div className="deck-controls-row">
        <button type="button" className="mech-key" onClick={() => stepTrack(-1)} title="Previous Track">
          « PREV
        </button>
        <button
          type="button"
          className={`mech-key play-key ${isPlaying ? "engaged" : ""}`}
          onClick={togglePlay}
        >
          {isPlaying ? "❚❚ STOP" : "▶ PLAY"}
        </button>
        <button type="button" className="mech-key" onClick={() => stepTrack(1)} title="Next Track">
          NEXT »
        </button>
      </div>

      <div className="deck-vol-row">
        <span>VOL</span>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={volume}
          onChange={(e) => setVolume(parseFloat(e.target.value))}
          aria-label="Cassette player volume"
        />
      </div>
    </div>
  );
}
