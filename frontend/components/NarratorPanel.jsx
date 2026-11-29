import React from 'react';
import {
  BookOpen, Volume2, Info, Compass,
  MessageSquare, X
} from 'lucide-react';
import { FuriganaText } from '../utils/japaneseText';

export default function NarratorPanel({
  story,
  currentPanelIndex,
  currentLanguage,
  onClose
}) {
  const panel = story?.panels?.[currentPanelIndex];

  const playSfx = (sfxName) => {
    try {
      const sfx = new Audio(`/audio/${sfxName}.wav`);
      sfx.volume = 0.8;
      sfx.play().catch(() => {});
    } catch (e) {}
  };

  if (!panel) return null;

  return (
    <div className="w-full bg-[#18110c] border border-amber-900/60 rounded-2xl shadow-2xl overflow-hidden washi-paper">
      {/* HEADER: Behind the Butai */}
      <div className="flex items-center justify-between px-5 py-3.5 bg-[#25150e] border-b border-amber-900/60 text-amber-200">
        <div className="flex items-center gap-2.5">
          <BookOpen className="w-5 h-5 text-amber-400" />
          <div>
            <h3 className="font-serif font-bold text-sm tracking-wide flex flex-wrap items-center gap-2">
              <span>BEHIND THE BUTAI (裏舞台 • URA-BUTAI)</span>
              <span className="px-2 py-0.5 rounded bg-amber-950/80 border border-amber-800/60 text-[11px] text-amber-300">
                Card #{panel.panel_id} Back
              </span>
            </h3>
            <p className="text-[11px] text-amber-300/75 font-sans">
              Storyteller&apos;s script, physical stage manipulation notes, and cultural annotations
            </p>
          </div>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-black/30 hover:bg-black/60 text-amber-400 hover:text-white transition-colors"
            title="Close Narrator View"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="p-5 space-y-5">
        {/* SECTION 1: STAGE DIRECTIONS (ENSHUTSU 演出) */}
        <div className="p-4 rounded-xl bg-amber-950/35 border border-amber-800/50">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
            <Compass className="w-4 h-4 text-amber-400" />
            <span>Stage Direction &amp; Card Manipulation (演出ノート)</span>
          </div>
          <p className="text-sm font-serif italic text-amber-100/95 leading-relaxed bg-black/40 p-3.5 rounded-lg border border-amber-900/50">
            {panel.stage_notes}
          </p>
        </div>

        {/* SECTION 2: INTERACTIVE SOUND EFFECTS SOUNDBOARD */}
        <div className="p-3.5 rounded-xl bg-[#24160f] text-amber-100 border border-amber-900/50">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300 uppercase tracking-wider">
              <Volume2 className="w-4 h-4 text-amber-400" />
              <span>Storyteller&apos;s Soundboard (効果音)</span>
            </div>
            <span className="text-[11px] text-amber-400/75">Click to trigger live sound effect</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => playSfx('hyoshigi')}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-amber-950/80 hover:bg-amber-900 border border-amber-600/40 text-amber-200 text-xs font-medium transition-transform duration-150 active:scale-95 shadow"
            >
              <span>🪵</span>
              <span>Hyoshigi (拍子木)</span>
            </button>

            <button
              type="button"
              onClick={() => playSfx('taiko')}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-amber-950/80 hover:bg-amber-900 border border-amber-600/40 text-amber-200 text-xs font-medium transition-transform duration-150 active:scale-95 shadow"
            >
              <span>🥁</span>
              <span>Taiko (太鼓)</span>
            </button>

            <button
              type="button"
              onClick={() => playSfx('paper_slide')}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-amber-950/80 hover:bg-amber-900 border border-amber-600/40 text-amber-200 text-xs font-medium transition-transform duration-150 active:scale-95 shadow"
            >
              <span>📜</span>
              <span>Paper Slide (紙引き)</span>
            </button>
          </div>
        </div>

        {/* SECTION 3: MULTILINGUAL SCRIPT SIDE-BY-SIDE */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
            <MessageSquare className="w-4 h-4 text-amber-400" />
            <span>Multilingual Narration Script (三言語台本)</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* English Card */}
            <div
              className={`p-3.5 rounded-xl border transition-colors duration-200 ${
                currentLanguage === 'en'
                  ? 'bg-blue-950/50 border-blue-400/70 shadow-md ring-1 ring-blue-400/30'
                  : 'bg-black/35 border-amber-900/50'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold text-blue-200 mb-1.5">
                <span className="flex items-center gap-1.5">
                  <span>🇬🇧</span> English Narration
                </span>
                {currentLanguage === 'en' && (
                  <span className="px-1.5 py-0.5 rounded bg-blue-500/30 border border-blue-400/40 text-[10px] text-blue-100 font-semibold">
                    Active
                  </span>
                )}
              </div>
              <p className="text-xs font-serif text-amber-100/90 leading-relaxed">
                {panel.dialogue.en}
              </p>
            </div>

            {/* Hindi Card */}
            <div
              className={`p-3.5 rounded-xl border transition-colors duration-200 ${
                currentLanguage === 'hi'
                  ? 'bg-orange-950/50 border-orange-400/70 shadow-md ring-1 ring-orange-400/30'
                  : 'bg-black/35 border-amber-900/50'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold text-orange-200 mb-1.5">
                <span className="flex items-center gap-1.5">
                  <span>🇮🇳</span> हिन्दी (कथावाचन)
                </span>
                {currentLanguage === 'hi' && (
                  <span className="px-1.5 py-0.5 rounded bg-orange-500/30 border border-orange-400/40 text-[10px] text-orange-100 font-semibold">
                    Active
                  </span>
                )}
              </div>
              <p className="text-xs font-serif text-amber-100/90 leading-relaxed">
                {panel.dialogue.hi}
              </p>
            </div>

            {/* Japanese Card */}
            <div
              className={`p-3.5 rounded-xl border transition-colors duration-200 ${
                currentLanguage === 'ja'
                  ? 'bg-red-950/50 border-red-400/70 shadow-md ring-1 ring-red-400/30'
                  : 'bg-black/35 border-amber-900/50'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold text-red-200 mb-1.5">
                <span className="flex items-center gap-1.5">
                  <span>🇯🇵</span> 日本語 (語り)
                </span>
                {currentLanguage === 'ja' && (
                  <span className="px-1.5 py-0.5 rounded bg-red-500/30 border border-red-400/40 text-[10px] text-red-100 font-semibold">
                    Active
                  </span>
                )}
              </div>
              <p className="text-xs font-serif text-amber-100/90 leading-loose">
                <FuriganaText text={panel.dialogue.ja} />
              </p>
            </div>
          </div>
        </div>

        {/* SECTION 4: CROSS-CULTURAL BRIDGE & EDUCATIONAL ANNOTATIONS */}
        {panel.cultural_notes && (
          <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-800/50 flex items-start gap-3">
            <Info className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed text-amber-100/90 font-serif">
              <strong className="font-sans font-bold text-amber-300 block mb-0.5">
                Cross-Cultural Folkloric Bridge (文化の架け橋):
              </strong>
              {panel.cultural_notes}
            </div>
          </div>
        )}

        {/* SECTION 5: VISUAL DIFFUSION PROMPT METADATA */}
        <div className="p-3 rounded-lg bg-black/40 border border-amber-900/40 text-[11px] text-amber-300/80 font-mono">
          <span className="font-bold text-amber-200 font-sans">Diffusion Style Prompt: </span>
          {panel.image_prompt}
        </div>
      </div>
    </div>
  );
}
