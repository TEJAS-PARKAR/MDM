import React, {
  useState,
  useEffect,
  useRef,
  useImperativeHandle,
  forwardRef
} from 'react';
import {
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Maximize,
  Minimize,
  Sparkles,
  MoveRight,
  Eye
} from 'lucide-react';
import LanguageSelector from './LanguageSelector';
import { FuriganaText } from '../utils/japaneseText';

const SLIDE_DURATION_MS = 520;

const DigitalButai = forwardRef(function DigitalButai(
  {
    story,
    currentPanelIndex,
    onPanelChange,
    currentLanguage,
    onLanguageChange,
    onToggleNarratorView,
    isNarratorOpen
  },
  ref
) {
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [autoPlay, setAutoPlay] = useState(true);
  const [slideState, setSlideState] = useState(null); // { direction: 'next' | 'prev', topPanel, bottomPanel }
  const [isNukikata, setIsNukikata] = useState(false);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);

  const audioRef = useRef(null);
  const stageContainerRef = useRef(null);
  const thumbnailRefs = useRef([]);
  const slideTimerRef = useRef(null);
  const autoAdvanceTimerRef = useRef(null);

  // Refs for latest state inside audio callbacks & imperative handlers
  const autoPlayRef = useRef(autoPlay);
  const panelIndexRef = useRef(currentPanelIndex);
  const isSlidingRef = useRef(Boolean(slideState));
  const doorsOpenRef = useRef(doorsOpen);
  const isPlayingRef = useRef(isPlaying);

  const panels = story?.panels || [];
  const panelsLengthRef = useRef(panels.length);

  autoPlayRef.current = autoPlay;
  panelIndexRef.current = currentPanelIndex;
  isSlidingRef.current = Boolean(slideState);
  doorsOpenRef.current = doorsOpen;
  isPlayingRef.current = isPlaying;
  panelsLengthRef.current = panels.length;

  const currentPanel = panels[currentPanelIndex] || null;
  const nextPanel = panels[currentPanelIndex + 1] || null;

  const playSfx = (sfxName) => {
    try {
      const sfx = new Audio(`/audio/${sfxName}.wav`);
      sfx.volume = 0.7;
      sfx.play().catch(() => {});
    } catch (e) {}
  };

  const clearPendingTimers = () => {
    if (slideTimerRef.current) {
      clearTimeout(slideTimerRef.current);
      slideTimerRef.current = null;
    }
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearPendingTimers();
  }, []);

  // Keep fullscreen state in sync if user exits with Escape
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // Preload adjacent card images so slides never flash unloaded frames
  useEffect(() => {
    if (!story?.story_id || panels.length === 0) return;
    const indicesToPreload = [
      currentPanelIndex - 1,
      currentPanelIndex + 1,
      currentPanelIndex + 2
    ];
    indicesToPreload.forEach((idx) => {
      const p = panels[idx];
      if (p) {
        const img = new Image();
        img.src = `/panels/${story.story_id}_panel_${p.panel_id}.jpg`;
      }
    });
  }, [currentPanelIndex, story?.story_id, panels]);

  // Smoothly scroll active thumbnail into view
  useEffect(() => {
    const thumbEl = thumbnailRefs.current[currentPanelIndex];
    if (thumbEl) {
      thumbEl.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest'
      });
    }
  }, [currentPanelIndex]);

  const toggleDoors = () => {
    if (!doorsOpenRef.current) {
      playSfx('hyoshigi');
    }
    setDoorsOpen((prev) => !prev);
  };

  const getAudioUrl = (panelId, lang) => {
    if (!story) return '';
    return `/audio/${story.story_id}_panel_${panelId}_${lang}.mp3`;
  };

  const getImageUrl = (panelId) => {
    if (!story) return '';
    return `/panels/${story.story_id}_panel_${panelId}.jpg`;
  };

  // Update audio source when panel, language, or story changes
  useEffect(() => {
    if (!audioRef.current || !currentPanel) return;

    const audioUrl = getAudioUrl(currentPanel.panel_id, currentLanguage);
    const wasPlaying = isPlayingRef.current;

    setAudioProgress(0);
    audioRef.current.src = audioUrl;
    audioRef.current.playbackRate = playbackSpeed;
    audioRef.current.muted = isMuted;

    if (wasPlaying && doorsOpenRef.current) {
      audioRef.current.play().catch((e) => {
        console.warn('Audio autoplay blocked by browser policy:', e);
        setIsPlaying(false);
      });
    }
  }, [currentPanelIndex, currentLanguage, story?.story_id]);

  // Physical Card Sliding to Next Panel (top card slides out right, revealing next card seated underneath)
  const advancePanel = () => {
    const idx = panelIndexRef.current;
    if (idx >= panelsLengthRef.current - 1 || isSlidingRef.current) return;

    clearPendingTimers();
    playSfx('paper_slide');
    setIsNukikata(false);

    const targetIdx = idx + 1;
    setSlideState({
      direction: 'next',
      topPanel: panels[idx],
      bottomPanel: panels[targetIdx]
    });

    slideTimerRef.current = setTimeout(() => {
      onPanelChange(targetIdx);
      setSlideState(null);
      slideTimerRef.current = null;
    }, SLIDE_DURATION_MS);
  };

  // Physical Card Sliding Back to Previous Panel (previous card slides in from right over current card)
  const previousPanel = () => {
    const idx = panelIndexRef.current;
    if (idx <= 0 || isSlidingRef.current) return;

    clearPendingTimers();
    playSfx('paper_slide');
    setIsNukikata(false);

    const targetIdx = idx - 1;
    setSlideState({
      direction: 'prev',
      topPanel: panels[targetIdx],
      bottomPanel: panels[idx]
    });

    slideTimerRef.current = setTimeout(() => {
      onPanelChange(targetIdx);
      setSlideState(null);
      slideTimerRef.current = null;
    }, SLIDE_DURATION_MS);
  };

  const togglePlayPause = () => {
    if (!doorsOpenRef.current) {
      toggleDoors();
    }

    if (!audioRef.current) return;

    if (isPlayingRef.current) {
      if (autoAdvanceTimerRef.current) {
        clearTimeout(autoAdvanceTimerRef.current);
        autoAdvanceTimerRef.current = null;
      }
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current
        .play()
        .then(() => {
          setIsPlaying(true);
        })
        .catch((e) => {
          console.warn('Audio play prevented:', e);
          setIsPlaying(false);
        });
    }
  };

  const triggerNukikata = () => {
    if (isSlidingRef.current) return;
    playSfx('paper_slide');
    setIsNukikata((prev) => !prev);
  };

  useImperativeHandle(ref, () => ({
    togglePlayPause,
    advancePanel,
    previousPanel,
    triggerNukikata
  }));

  // Audio event listeners
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleEnded = () => {
      setAudioProgress(100);

      if (autoPlayRef.current && panelIndexRef.current < panelsLengthRef.current - 1) {
        autoAdvanceTimerRef.current = setTimeout(() => {
          autoAdvanceTimerRef.current = null;
          advancePanel();
        }, 1050);
      } else {
        setIsPlaying(false);
      }
    };

    const handleTimeUpdate = () => {
      if (audio.duration && Number.isFinite(audio.duration)) {
        setAudioProgress((audio.currentTime / audio.duration) * 100);
      }
    };

    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('timeupdate', handleTimeUpdate);

    return () => {
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
    };
  }, [story?.story_id]);

  const handleSeekAudio = (e) => {
    const audio = audioRef.current;
    if (!audio || !audio.duration || !Number.isFinite(audio.duration)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * audio.duration;
    setAudioProgress(ratio * 100);
  };

  const toggleFullscreen = () => {
    if (!stageContainerRef.current) return;
    if (!document.fullscreenElement) {
      stageContainerRef.current.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const cyclePlaybackSpeed = () => {
    const speeds = [0.8, 1.0, 1.25];
    const nextIdx = (speeds.indexOf(playbackSpeed) + 1) % speeds.length;
    const nextSpeed = speeds[nextIdx];
    setPlaybackSpeed(nextSpeed);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextSpeed;
    }
  };

  const getPanelDialogueText = (panel) => {
    if (!panel?.dialogue) return '';
    return panel.dialogue[currentLanguage] || panel.dialogue.en || '';
  };

  const isSliding = Boolean(slideState);
  const topCardPanel = slideState ? slideState.topPanel : currentPanel;
  const underneathPanel = slideState ? slideState.bottomPanel : nextPanel;

  const topCardClass = slideState
    ? slideState.direction === 'next'
      ? 'animate-card-slide-out'
      : 'animate-card-slide-in'
    : `kamishibai-card ${isNukikata ? 'card-nukikata-half' : 'card-current'}`;

  return (
    <div ref={stageContainerRef} className="flex flex-col items-center w-full max-w-5xl mx-auto select-none">
      {/* Hidden Audio Player */}
      <audio ref={audioRef} preload="auto" />

      {/* TOP CONTROLS & LANGUAGE SWITCHER */}
      <div className="w-full mb-3">
        <LanguageSelector
          currentLanguage={currentLanguage}
          onLanguageChange={onLanguageChange}
          showSubtitles={showSubtitles}
          onToggleSubtitles={() => setShowSubtitles(!showSubtitles)}
          isMuted={isMuted}
          onToggleMute={() => {
            const next = !isMuted;
            setIsMuted(next);
            if (audioRef.current) audioRef.current.muted = next;
          }}
          isPlayingAudio={isPlaying}
        />
      </div>

      {/* THE DIGITAL BUTAI (WOODEN KAMISHIBAI STAGE) */}
      <div className="relative w-full aspect-[4/3] max-h-[640px] rounded-2xl p-4 md:p-6 butai-frame butai-wood-grain shadow-stage">
        {/* Brass Ornamental Corner Brackets */}
        <div className="absolute top-2 left-2 w-8 h-8 md:w-12 md:h-12 brass-bracket rounded-tl-lg pointer-events-none" />
        <div className="absolute top-2 right-2 w-8 h-8 md:w-12 md:h-12 brass-bracket rounded-tr-lg pointer-events-none" />
        <div className="absolute bottom-2 left-2 w-8 h-8 md:w-12 md:h-12 brass-bracket rounded-bl-lg pointer-events-none" />
        <div className="absolute bottom-2 right-2 w-8 h-8 md:w-12 md:h-12 brass-bracket rounded-br-lg pointer-events-none" />

        {/* Top Header Plate with Calligraphy */}
        <div className="absolute top-2 left-1/2 -translate-x-1/2 px-4 py-0.5 rounded-full bg-[#1e110b] border border-amber-600/50 text-[11px] font-serif tracking-widest text-amber-300/90 shadow-inner flex items-center gap-2 whitespace-nowrap z-10">
          <span>◆</span>
          <span>伝統紙芝居 舞台 • DIGITAL BUTAI</span>
          <span>◆</span>
        </div>

        {/* INNER CARD VIEWPORT (Where the paper cards slide) */}
        <div className="relative w-full h-full rounded-xl overflow-hidden bg-[#0c0806] border-4 border-[#2b170e] shadow-2xl flex items-center justify-center">
          {/* UNDERNEATH CARD */}
          {underneathPanel && (
            <div
              className={`absolute inset-0 w-full h-full ${
                slideState?.direction === 'next' ? 'card-next-settled' : 'card-next-underneath'
              }`}
            >
              <img
                src={getImageUrl(underneathPanel.panel_id)}
                alt={`Panel ${underneathPanel.panel_id}`}
                className="w-full h-full object-cover"
              />
              {showSubtitles && (
                <div className="absolute bottom-3 left-3 right-3 p-3.5 bg-black/85 border border-amber-900/60 rounded-xl shadow-2xl space-y-1.5">
                  {underneathPanel.scene_description && (
                    <p className="text-[11px] md:text-xs font-sans italic text-amber-300/85 text-center leading-snug border-b border-amber-900/40 pb-1">
                      {underneathPanel.scene_description}
                    </p>
                  )}
                  <p className="text-sm md:text-base font-serif text-amber-100 text-center leading-loose">
                    {currentLanguage === 'ja' ? (
                      <FuriganaText text={getPanelDialogueText(underneathPanel)} />
                    ) : (
                      getPanelDialogueText(underneathPanel)
                    )}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ACTIVE / TRANSITIONING TOP KAMISHIBAI CARD */}
          {topCardPanel ? (
            <div className={`absolute inset-0 w-full h-full ${topCardClass}`}>
              <img
                src={getImageUrl(topCardPanel.panel_id)}
                alt={`Panel ${topCardPanel.panel_id}`}
                className="w-full h-full object-cover"
              />

              {/* Subtitles Overlay (Scene Context + Dialogue) */}
              {showSubtitles && (
                <div className="absolute bottom-3 left-3 right-3 p-3.5 bg-black/85 border border-amber-900/60 rounded-xl shadow-2xl space-y-1.5">
                  {topCardPanel.scene_description && (
                    <p className="text-[11px] md:text-xs font-sans italic text-amber-300/85 text-center leading-snug border-b border-amber-900/40 pb-1">
                      {topCardPanel.scene_description}
                    </p>
                  )}
                  <p className="text-sm md:text-base font-serif text-amber-100 text-center leading-loose">
                    {currentLanguage === 'ja' ? (
                      <FuriganaText text={getPanelDialogueText(topCardPanel)} />
                    ) : (
                      getPanelDialogueText(topCardPanel)
                    )}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="text-amber-300 font-serif text-center p-6">
              <p className="text-lg">Select a Kamishibai story to place cards inside the Butai.</p>
            </div>
          )}

          {/* TRADITIONAL FOLDING WOODEN DOORS (TOBIRA) OVERLAY */}
          <div
            className={`absolute inset-0 flex stage-doors-overlay ${
              doorsOpen ? 'doors-open pointer-events-none' : 'doors-closed'
            }`}
          >
            {/* Left Door */}
            <div className="w-1/2 h-full butai-wood-grain border-r-2 border-amber-900/80 shadow-2xl flex flex-col items-end justify-center pr-6 stage-door-left relative">
              <div className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-24 brass-bracket rounded-l" />
              <div className="w-12 h-12 rounded-full brass-bracket flex items-center justify-center text-amber-950 font-bold shadow-lg mr-2 border border-amber-900">
                開
              </div>
            </div>

            {/* Right Door */}
            <div className="w-1/2 h-full butai-wood-grain border-l-2 border-amber-900/80 shadow-2xl flex flex-col items-start justify-center pl-6 stage-door-right relative">
              <div className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-24 brass-bracket rounded-r" />
              <div className="w-12 h-12 rounded-full brass-bracket flex items-center justify-center text-amber-950 font-bold shadow-lg ml-2 border border-amber-900">
                幕
              </div>
            </div>

            {/* Center Latch Button when doors are closed */}
            {!doorsOpen && (
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-auto bg-black/25">
                <button
                  type="button"
                  onClick={toggleDoors}
                  className="group px-7 py-3 rounded-full brass-bracket text-amber-950 font-bold text-sm tracking-wider shadow-2xl hover:scale-105 active:scale-95 transition-transform duration-200 flex items-center gap-2 border-2 border-amber-800"
                >
                  <Sparkles className="w-4 h-4 text-amber-900 group-hover:rotate-45 transition-transform duration-200" />
                  <span>OPEN BUTAI DOORS (拍子木)</span>
                </button>
                <p className="text-xs text-amber-200/90 font-serif mt-3 px-4 text-center drop-shadow">
                  Click to open the traditional stage doors and commence the story
                </p>
              </div>
            )}
          </div>
        </div>

        {/* BOTTOM STAGE SLOT (Slide Slot Details) */}
        <div className="absolute bottom-1 left-8 right-8 h-2 bg-[#120a06] rounded-full border-t border-amber-900/40 shadow-inner" />
      </div>

      {/* STAGE CONTROLS BAR */}
      <div className="w-full mt-3 p-3 bg-[#180e08]/95 border border-amber-900/60 rounded-xl shadow-xl flex flex-wrap items-center justify-between gap-3">
        {/* Left: Previous / Play / Next */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={previousPanel}
            disabled={currentPanelIndex <= 0 || isSliding}
            className="p-2.5 rounded-lg bg-amber-950/40 border border-amber-800/40 text-amber-300 hover:text-white hover:bg-amber-900/50 disabled:opacity-30 disabled:pointer-events-none transition-colors duration-150"
            title="Previous Card (←)"
          >
            <SkipBack className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={togglePlayPause}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white font-semibold text-sm shadow-lg shadow-amber-950/60 active:scale-95 transition-transform duration-150 border border-amber-400/50"
            title={isPlaying ? 'Pause Narration (Space)' : 'Play Narration (Space)'}
          >
            {isPlaying ? (
              <>
                <Pause className="w-4 h-4 fill-current" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current ml-0.5" />
                <span>Play</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={advancePanel}
            disabled={currentPanelIndex >= panels.length - 1 || isSliding}
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-amber-950/40 border border-amber-800/40 text-amber-200 hover:text-white hover:bg-amber-900/50 disabled:opacity-30 disabled:pointer-events-none transition-colors duration-150"
            title="Slide Out Next Card (→)"
          >
            <span className="text-xs font-medium hidden sm:inline">Next Card</span>
            <SkipForward className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={triggerNukikata}
            disabled={isSliding}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors duration-150 disabled:opacity-40 ${
              isNukikata
                ? 'bg-amber-500 text-amber-950 font-bold border-amber-300 shadow-md'
                : 'bg-black/30 border-amber-900/50 text-amber-300 hover:bg-amber-950/40'
            }`}
            title="Traditional Kamishibai half-pull to tease audience suspense"
          >
            <MoveRight className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Half-Pull (抜き方)</span>
          </button>
        </div>

        {/* Center: Card Indicator & Auto-Play */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1 bg-black/40 border border-amber-900/40 rounded-full text-xs font-serif text-amber-300">
            <span>Card</span>
            <strong className="text-white">{currentPanelIndex + 1}</strong>
            <span className="text-amber-500">/</span>
            <span>{panels.length || 0}</span>
          </div>

          <button
            type="button"
            onClick={() => setAutoPlay(!autoPlay)}
            className={`px-2.5 py-1 rounded-full text-xs border transition-colors duration-150 ${
              autoPlay
                ? 'bg-amber-900/60 border-amber-600 text-amber-200'
                : 'bg-black/30 border-amber-950 text-amber-500/60 hover:text-amber-300'
            }`}
            title="Auto-slide to next card when narration ends"
          >
            Auto-Play: <strong>{autoPlay ? 'ON' : 'OFF'}</strong>
          </button>
        </div>

        {/* Right: Stage Speed, Behind-the-Butai Narrator, Doors, Fullscreen */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={cyclePlaybackSpeed}
            className="px-2.5 py-1.5 rounded-lg bg-black/30 border border-amber-900/40 text-xs font-medium text-amber-300 hover:bg-amber-900/30 transition-colors"
            title="Narration Speed"
          >
            {playbackSpeed}x
          </button>

          <button
            type="button"
            onClick={onToggleNarratorView}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors duration-150 ${
              isNarratorOpen
                ? 'bg-amber-700/80 border-amber-400 text-white shadow-md'
                : 'bg-black/30 border-amber-900/50 text-amber-300 hover:bg-amber-900/30'
            }`}
            title="Toggle Narrator Rear View with stage directions and trilingual text (U)"
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Behind Butai (裏舞台)</span>
          </button>

          <button
            type="button"
            onClick={toggleDoors}
            className="p-2 rounded-lg bg-black/30 border border-amber-900/40 text-amber-300 hover:text-white hover:bg-amber-900/30 transition-colors"
            title={doorsOpen ? 'Close Doors (閉幕)' : 'Open Doors (開幕)'}
          >
            <span className="text-xs font-serif">{doorsOpen ? '閉幕' : '開幕'}</span>
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-2 rounded-lg bg-black/30 border border-amber-900/40 text-amber-300 hover:text-white hover:bg-amber-900/30 transition-colors"
            title="Fullscreen Theatrical Mode"
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* CLICKABLE AUDIO PROGRESS BAR (Scrubber) */}
      <div
        onClick={handleSeekAudio}
        role="progressbar"
        aria-valuenow={Math.round(audioProgress)}
        aria-valuemin={0}
        aria-valuemax={100}
        title="Click to seek narration"
        className="w-full mt-2 h-2 bg-black/50 rounded-full overflow-hidden border border-amber-900/40 cursor-pointer group"
      >
        <div
          className="h-full bg-gradient-to-r from-amber-600 to-amber-400 transition-[width] duration-150 ease-linear group-hover:brightness-110"
          style={{ width: `${audioProgress}%` }}
        />
      </div>

      {/* PANEL THUMBNAIL REEL */}
      <div className="flex items-center gap-2.5 overflow-x-auto w-full mt-3 py-2.5 px-2">
        {panels.map((p, idx) => {
          const isCurrent = idx === currentPanelIndex;
          return (
            <button
              key={p.panel_id}
              ref={(el) => {
                thumbnailRefs.current[idx] = el;
              }}
              type="button"
              onClick={() => {
                if (idx !== currentPanelIndex && !isSliding) {
                  clearPendingTimers();
                  setIsNukikata(false);
                  playSfx('paper_slide');
                  onPanelChange(idx);
                }
              }}
              className={`flex-shrink-0 relative w-20 md:w-24 aspect-[4/3] rounded-lg overflow-hidden border-2 transition-transform duration-200 ease-out ${
                isCurrent
                  ? 'border-amber-400 scale-105 shadow-md shadow-amber-900/50 brightness-105'
                  : 'border-amber-900/40 opacity-65 hover:opacity-100 hover:border-amber-600'
              }`}
            >
              <img
                src={getImageUrl(p.panel_id)}
                alt={`Thumbnail ${p.panel_id}`}
                className="w-full h-full object-cover"
              />
              <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-bold text-amber-200">
                #{p.panel_id}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
});

export default DigitalButai;
