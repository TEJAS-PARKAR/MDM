import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  ArrowLeft,
  BookOpen,
  Sparkles,
  ChevronDown,
  MessageSquareHeart
} from 'lucide-react';
import DigitalButai from '../components/DigitalButai';
import NarratorPanel from '../components/NarratorPanel';
import { openFeedbackModal } from '../components/FeedbackWidget';
import { FuriganaText } from '../utils/japaneseText';

export default function StagePage() {
  const router = useRouter();
  const { story_id, custom } = router.query;

  const [story, setStory] = useState(null);
  const [currentPanelIndex, setCurrentPanelIndex] = useState(0);
  const [currentLanguage, setCurrentLanguage] = useState('en');
  const [isNarratorOpen, setIsNarratorOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [storyList, setStoryList] = useState([]);

  const butaiRef = useRef(null);
  const narratorContainerRef = useRef(null);

  // Load available presets list
  useEffect(() => {
    const loadAll = async () => {
      try {
        const [presetsRes, userRes] = await Promise.all([
          fetch('/api/narrative/presets'),
          fetch('/api/story/my-stories'),
        ]);
        const presets = presetsRes.ok ? await presetsRes.json() : [];
        const userStories = userRes.ok ? await userRes.json() : [];
        const combined = [
          ...(Array.isArray(presets) ? presets : []),
          ...(Array.isArray(userStories) ? userStories : []),
        ];
        setStoryList(combined);
      } catch (err) {
        console.error('Error loading stories list:', err);
      }
    };
    loadAll();
  }, []);

  // Load selected story once router query is ready
  useEffect(() => {
    if (!router.isReady) return;

    const activeId = story_id || 'monkey-and-crocodile';
    setIsLoading(true);
    setError(null);
    setCurrentPanelIndex(0);

    const loadStory = async () => {
      // Try sessionStorage first (for stories just generated)
      if (custom === 'true') {
        try {
          const stored = sessionStorage.getItem('current_custom_story');
          if (stored) {
            const parsed = JSON.parse(stored);
            if (parsed.story_id === activeId) {
              setStory(parsed);
              setIsLoading(false);
              return;
            }
          }
        } catch (e) {
          console.warn('Could not load custom story from session:', e);
        }

        // Try backend user stories API
        try {
          const res = await fetch(`/api/story/my-stories/${activeId}`);
          if (res.ok) {
            const data = await res.json();
            setStory(data);
            setIsLoading(false);
            return;
          }
        } catch (e) {
          console.warn('Could not load user story from backend:', e);
        }
      }

      // Load from presets API
      try {
        const res = await fetch(`/api/narrative/presets/${activeId}`);
        if (!res.ok) throw new Error(`Could not load story '${activeId}'`);
        const data = await res.json();
        setStory(data);
        setIsLoading(false);
      } catch (err) {
        console.error('Fetch story error:', err);
        setError(err.message);
        setIsLoading(false);
      }
    };

    loadStory();
  }, [router.isReady, story_id, custom]);

  // Complete Keyboard Shortcut Listener (Space, Left/Right Arrows, U/N)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (document.body.dataset.modalOpen === 'true') return;
      const activeTag = document.activeElement?.tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag)) return;

      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        butaiRef.current?.togglePlayPause();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        butaiRef.current?.advancePanel();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        butaiRef.current?.previousPanel();
      } else if (e.key === 'u' || e.key === 'U' || e.key === 'n' || e.key === 'N') {
        setIsNarratorOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Smoothly scroll Behind-the-Butai drawer into view when opened
  useEffect(() => {
    if (isNarratorOpen && narratorContainerRef.current) {
      const timer = setTimeout(() => {
        narratorContainerRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest'
        });
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [isNarratorOpen]);

  const handleSwitchStory = (newId) => {
    router.push({
      pathname: '/stage',
      query: { story_id: newId }
    });
  };

  return (
    <div className="min-h-screen flex flex-col justify-between selection:bg-amber-600 selection:text-white">
      <Head>
        <title>
          {story ? `${story.title} • Digital Butai Stage` : 'Digital Butai • AI Kamishibai'}
        </title>
      </Head>

      {/* STAGE HEADER BAR */}
      <header className="w-full border-b border-amber-900/40 bg-[#120906]/95 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="p-2 rounded-lg bg-black/40 hover:bg-black/60 border border-amber-900/50 text-amber-300 hover:text-white transition-colors flex-shrink-0"
              title="Back to Story Studio"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>

            <div className="w-9 h-9 rounded-xl brass-bracket flex items-center justify-center text-amber-950 font-bold text-lg shadow border border-amber-800 flex-shrink-0">
              舞台
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-serif font-bold text-sm sm:text-base text-amber-100 truncate">
                  {story ? story.title : 'Loading Kamishibai...'}
                </h1>
                {story?.source_tradition && (
                  <span className="hidden md:inline-block text-[10px] font-sans px-2 py-0.5 rounded bg-amber-950/80 border border-amber-800/60 text-amber-300 whitespace-nowrap">
                    {story.source_tradition}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-amber-400/75 font-serif truncate">
                {currentLanguage === 'ja' ? (
                  <FuriganaText text={story?.title_translations?.ja || ''} />
                ) : (
                  story?.title_translations?.[currentLanguage] || story?.title_translations?.hi || ''
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0">
            {/* Story Switcher Dropdown */}
            {storyList.length > 0 && (
              <div className="relative">
                <select
                  value={story?.story_id || ''}
                  onChange={(e) => handleSwitchStory(e.target.value)}
                  className="px-3 py-1.5 bg-[#1e100a] border border-amber-900/60 rounded-lg text-xs font-medium text-amber-200 focus:outline-none focus:border-amber-400 cursor-pointer pr-7 appearance-none max-w-[140px] sm:max-w-none truncate transition-colors"
                >
                  {storyList.map((s) => (
                    <option key={s.story_id || s.id} value={s.story_id || s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-amber-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            )}

            {/* Behind the Butai Toggle Button */}
            <button
              type="button"
              onClick={() => setIsNarratorOpen((prev) => !prev)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                isNarratorOpen
                  ? 'bg-amber-600 text-white border-amber-400 shadow-md'
                  : 'bg-black/40 border-amber-900/50 text-amber-300 hover:bg-amber-950/50 hover:text-white'
              }`}
              title="Toggle Storyteller's Script & Stage Notes (Shortcut: U)"
            >
              <BookOpen className="w-4 h-4" />
              <span className="hidden sm:inline">Behind the Butai (裏舞台)</span>
            </button>

            {/* Quick Feedback Button */}
            <button
              type="button"
              onClick={openFeedbackModal}
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border bg-black/40 border-amber-900/50 text-amber-300 hover:bg-amber-950/50 hover:text-white transition-colors"
              title="Send Feedback"
            >
              <MessageSquareHeart className="w-3.5 h-3.5 text-amber-400" />
              <span>Feedback</span>
            </button>
          </div>
        </div>
      </header>

      {/* MAIN STAGE PLAYSPACE */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1 flex flex-col justify-center">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-24 space-y-4">
            <div className="w-12 h-12 rounded-full border-4 border-amber-600 border-t-transparent animate-spin" />
            <p className="text-amber-200 font-serif text-sm">Preparing Digital Butai stage cards...</p>
          </div>
        ) : error ? (
          <div className="max-w-md mx-auto text-center py-16 p-6 rounded-2xl bg-[#1c0f0a] border border-red-900/60 space-y-4">
            <p className="text-red-300 text-sm">{error}</p>
            <button
              type="button"
              onClick={() => handleSwitchStory('monkey-and-crocodile')}
              className="px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-600 text-white text-xs font-bold transition-colors"
            >
              Load Flagship Tale
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* DIGITAL BUTAI STAGE COMPONENT */}
            <DigitalButai
              ref={butaiRef}
              story={story}
              currentPanelIndex={currentPanelIndex}
              onPanelChange={setCurrentPanelIndex}
              currentLanguage={currentLanguage}
              onLanguageChange={setCurrentLanguage}
              onToggleNarratorView={() => setIsNarratorOpen((prev) => !prev)}
              isNarratorOpen={isNarratorOpen}
            />

            {/* FUSION STYLE & MORAL BANNER */}
            <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#150c07] border border-amber-900/40 flex items-start gap-3">
                <Sparkles className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-amber-200 uppercase tracking-wider">
                      Fusion Art Matrix:
                    </span>
                    <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-amber-950 border border-amber-800/40 text-amber-300">
                      {story?.indian_style} × {story?.japanese_style}
                    </span>
                  </div>
                  <p className="text-xs text-amber-300/75 font-serif leading-relaxed">
                    {story?.fusion_style_summary}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#150c07] border border-amber-900/40 flex items-start gap-3">
                <BookOpen className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />
                <div className="space-y-1">
                  <span className="text-xs font-bold text-amber-200 uppercase tracking-wider">
                    Core Folkloric Moral (教訓):
                  </span>
                  <p className="text-xs text-amber-200/90 font-serif italic leading-loose">
                    &ldquo;
                    {currentLanguage === 'ja' ? (
                      <FuriganaText text={story?.moral?.ja || story?.moral?.en || ''} />
                    ) : (
                      story?.moral?.[currentLanguage] || story?.moral?.en || ''
                    )}
                    &rdquo;
                  </p>
                </div>
              </div>
            </div>

            {/* NARRATOR PANEL (BEHIND THE BUTAI - URA-BUTAI) */}
            {isNarratorOpen && (
              <div ref={narratorContainerRef} className="max-w-5xl mx-auto pt-2 animate-panel-reveal">
                <NarratorPanel
                  story={story}
                  currentPanelIndex={currentPanelIndex}
                  currentLanguage={currentLanguage}
                  onClose={() => setIsNarratorOpen(false)}
                />
              </div>
            )}
          </div>
        )}
      </main>

      {/* FOOTER */}
      <footer className="w-full border-t border-amber-900/30 bg-[#0e0705] py-4 px-4 text-center text-[11px] text-amber-500/70">
        <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
          <span>Press [Space] for Narration • [← / →] for Cards • [U] for Behind the Butai • AI Kamishibai 2026</span>
          <span>•</span>
          <button
            type="button"
            onClick={openFeedbackModal}
            className="text-amber-400 hover:text-amber-200 underline underline-offset-2 transition-colors"
          >
            Give Feedback
          </button>
        </p>
      </footer>
    </div>
  );
}