import React, { useState, useRef, useCallback } from 'react';
import {
  Upload, FileText, Wand2, Loader2, ArrowRight, AlertCircle,
  X, Sparkles, Layers, RefreshCw, CheckCircle2, BookOpen,
  HelpCircle, ChevronDown, ChevronUp
} from 'lucide-react';

const SAMPLE_STORIES = [
  {
    title: "The Loyal Mongoose",
    source: "Panchatantra",
    indianStyle: "pattachitra",
    japaneseStyle: "anime90s",
    text: `In a quiet village lived a farmer and his wife who raised a loyal mongoose like their own child alongside their infant son. One day, while the mother went to draw water from the well, a venomous black cobra crept into the cradle. With courageous fury, the faithful mongoose fought the serpent and tore it to pieces to save the sleeping baby. When the mother returned, she saw the mongoose's mouth drenched in blood. Blinded by hasty grief and suspecting the worst, she hurled a heavy water jar upon the innocent protector. But stepping inside the nursery, she saw the dead cobra beside her laughing, unharmed child. Wailing in agony, she realized that thoughtless haste creates wounds that tears can never heal.`
  },
  {
    title: "The Blue Jackal",
    source: "Panchatantra",
    indianStyle: "warli",
    japaneseStyle: "sumie",
    text: `A hungry jackal once wandered into a town at night and fell into a vat of indigo dye. When he emerged, his fur was bright blue. No animal in the forest had ever seen such a creature. The terrified animals bowed before him, and the cunning jackal declared himself king, sent by the gods. He ruled wisely for a time, but one moonlit night, hearing other jackals howl in the distance, he could not resist and joined their chorus. The moment the animals heard his true voice, they realized they had been tricked. The jackals drove him away, and the blue king lost everything — for a disguise can fool the eyes but never silence the heart's true voice.`
  },
  {
    title: "The Wise Crow and the Golden Chain",
    source: "Hitopadesha",
    indianStyle: "madhubani",
    japaneseStyle: "ukiyoe",
    text: `A wise crow and his mate built their nest atop a great banyan tree. But a fearsome black cobra had taken residence in the hollow below and would devour their hatchlings every spring. The heartbroken crows sought counsel from a clever fox. The fox devised a plan: he instructed the crow to steal a golden necklace from the queen bathing in the royal pool and drop it into the cobra's hollow, in full view of the palace guards. The crow did exactly that. When the guards chased the necklace into the tree hollow, they discovered the deadly cobra and slew it immediately. The crows lived in peace ever after. For the fox had taught: 'A foe mightier in strength can be vanquished by one mightier in wit.'`
  }
];

const INDIAN_STYLES = [
  { id: 'madhubani', name: 'Madhubani (Mithila)', region: 'Bihar, India', desc: 'Intricate fine double lines, geometric motifs, and vibrant natural pigments.' },
  { id: 'warli', name: 'Warli Tribal Art', region: 'Maharashtra, India', desc: 'Rhythmic white-rice geometric stick figures on terracotta red clay.' },
  { id: 'pattachitra', name: 'Pattachitra Scroll', region: 'Odisha, India', desc: 'Ornate scroll paintings with bold contour lines and mythological borders.' }
];

const JAPANESE_STYLES = [
  { id: 'ukiyoe', name: 'Ukiyo-e Woodblock', era: 'Edo Period', desc: 'Hokusai & Hiroshige woodcut contours, wave foam, and subtle bokashi gradients.' },
  { id: 'sumie', name: 'Sumi-e Ink Wash', era: 'Muromachi Period', desc: 'Dynamic Zen calligraphy brushwork, splashing haboku ink, and negative space.' },
  { id: 'anime90s', name: '90s Retro Cel Anime', era: 'Showa/Heisei Era', desc: 'Hand-painted cel shading, 35mm grain, expressive character eyes, and nostalgic warmth.' }
];

const SOURCE_OPTIONS = [
  'Panchatantra', 'Jataka Tales', 'Hitopadesha', 'Indian Regional Folklore'
];

export default function StoryUploader({ onStoryReady }) {
  const [inputMethod, setInputMethod] = useState('upload'); // 'upload' | 'paste' | 'sample'
  const [title, setTitle] = useState('');
  const [source, setSource] = useState('Panchatantra');
  const [storyText, setStoryText] = useState('');
  const [indianStyle, setIndianStyle] = useState('madhubani');
  const [japaneseStyle, setJapaneseStyle] = useState('ukiyoe');
  const [fileName, setFileName] = useState('');

  const [isGenerating, setIsGenerating] = useState(false);
  const [progressMessage, setProgressMessage] = useState('');
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressSteps, setProgressSteps] = useState([]);
  const [formError, setFormError] = useState('');
  const [showGuide, setShowGuide] = useState(false);

  const fileInputRef = useRef(null);
  const dragRef = useRef(null);

  // --- File handling ---
  const handleFileSelect = useCallback((file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.txt')) {
      setFormError('Please select a .txt file containing your story.');
      return;
    }
    if (file.size > 100000) {
      setFormError('File is too large (max 100 KB). Please use a shorter story.');
      return;
    }
    setFormError('');
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target.result;
      setStoryText(text);
      if (!title) {
        // Auto-detect title from filename
        const baseName = file.name.replace(/\.txt$/i, '').replace(/[-_]/g, ' ');
        setTitle(baseName.replace(/\b\w/g, c => c.toUpperCase()));
      }
    };
    reader.readAsText(file);
  }, [title]);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    dragRef.current?.classList.remove('border-amber-400', 'bg-amber-950/30');
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFileSelect(file);
  }, [handleFileSelect]);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    dragRef.current?.classList.add('border-amber-400', 'bg-amber-950/30');
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    dragRef.current?.classList.remove('border-amber-400', 'bg-amber-950/30');
  }, []);

  // --- Sample story loading ---
  const loadSample = (sample) => {
    setFormError('');
    setTitle(sample.title);
    setSource(sample.source);
    setIndianStyle(sample.indianStyle);
    setJapaneseStyle(sample.japaneseStyle);
    setStoryText(sample.text);
    setFileName('');
    setInputMethod('paste'); // switch to paste tab to show the loaded text
  };

  // --- Submission with SSE progress ---
  const handleSubmit = async (e) => {
    e.preventDefault();
    const text = storyText.trim();
    if (!text || text.length < 50) {
      setFormError('Please provide a story with at least 50 characters.');
      return;
    }

    setFormError('');
    setIsGenerating(true);
    setProgressSteps([]);
    setProgressPercent(0);
    setProgressMessage('📝 Segmenting your story into Kamishibai panels...');

    try {
      // Step 1: Segment the story
      const segmentRes = await fetch('/api/narrative/segment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim() || 'My Indian Folk Tale',
          source,
          story_text: text,
          indian_style: indianStyle,
          japanese_style: japaneseStyle,
        }),
      });

      if (!segmentRes.ok) {
        const err = await segmentRes.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to segment story.');
      }

      const storyData = await segmentRes.json();
      setProgressPercent(10);
      setProgressMessage('🎨 Generating artwork and audio — please wait...');

      // Step 2: Stream generation progress via SSE
      await new Promise((resolve, reject) => {
        const eventSource = new EventSource(
          `/api/story/generate-with-progress/${storyData.story_id}?force=true`
        );

        eventSource.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            setProgressMessage(data.message || '');
            setProgressPercent(Math.max(10, data.progress || 0));
            setProgressSteps(prev => [...prev, data.message]);

            if (data.step === 'complete') {
              eventSource.close();
              resolve(storyData);
            }
          } catch (parseErr) {
            console.warn('SSE parse error:', parseErr);
          }
        };

        eventSource.onerror = () => {
          eventSource.close();
          // Even if SSE fails, the story was segmented — proceed anyway
          resolve(storyData);
        };

        // Safety timeout: 3 minutes
        setTimeout(() => {
          eventSource.close();
          resolve(storyData);
        }, 180000);
      });

      setProgressPercent(100);
      setProgressMessage('✅ Your Kamishibai story is ready!');
      setIsGenerating(false);

      // Save to sessionStorage as backup + notify parent
      sessionStorage.setItem('current_custom_story', JSON.stringify(storyData));
      if (onStoryReady) onStoryReady(storyData);

    } catch (err) {
      console.error(err);
      setIsGenerating(false);
      setFormError(err.message || 'Something went wrong. Please try again.');
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto bg-[#1a0f0a] border border-amber-900/60 rounded-2xl p-6 md:p-8 shadow-2xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-amber-900/50 pb-5 mb-6">
        <div>
          <h2 className="text-xl md:text-2xl font-serif font-bold text-amber-200 flex items-center gap-2.5">
            <Upload className="w-6 h-6 text-amber-400 flex-shrink-0" />
            <span>Upload Your Story (物語をアップロード)</span>
          </h2>
          <p className="text-xs md:text-sm text-amber-300/75 font-sans mt-1">
            Upload a .txt file, paste your story, or try a sample — we'll transform it into a Kamishibai experience
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowGuide(!showGuide)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-950/50 border border-blue-800/50 text-blue-300 text-xs font-medium hover:bg-blue-900/40 transition-colors self-start"
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span>{showGuide ? 'Hide' : 'How to Use'}</span>
          {showGuide ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>
      </div>

      {/* How-to Guide (collapsible) */}
      {showGuide && (
        <div className="mb-6 p-4 rounded-xl bg-blue-950/30 border border-blue-800/40 text-xs text-blue-200/90 space-y-2 animate-panel-reveal">
          <h4 className="font-bold text-blue-100 text-sm flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-blue-400" />
            How to Create Your Kamishibai Story
          </h4>
          <ol className="list-decimal list-inside space-y-1.5 ml-1">
            <li><strong>Choose your input method</strong> — Upload a .txt file, paste your story text, or pick a sample story to try.</li>
            <li><strong>Give it a title</strong> — Name your story (e.g., "The Clever Fox").</li>
            <li><strong>Select art styles</strong> — Choose one Indian folk art style and one Japanese traditional art style to blend.</li>
            <li><strong>Click "Transform"</strong> — Our AI will split your story into 4–6 theatrical panels, generate artwork for each, and create narration audio in English, Hindi, and Japanese.</li>
            <li><strong>Watch it come alive</strong> — View your story in the Digital Butai (wooden theater stage) with animated card sliding, sound effects, and multilingual narration!</li>
          </ol>
          <p className="text-blue-300/70 italic mt-2">
            💡 Tip: Stories from the Panchatantra, Jataka Tales, or Hitopadesha work best — animal fables with a moral lesson!
          </p>
        </div>
      )}

      {/* Error display */}
      {formError && (
        <div className="mb-4 p-3.5 rounded-xl bg-red-950/60 border border-red-700/60 text-red-200 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
            <span>{formError}</span>
          </div>
          <button type="button" onClick={() => setFormError('')} className="p-1 rounded hover:bg-black/30 text-red-300">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Generation Progress Overlay */}
      {isGenerating && (
        <div className="mb-6 p-5 rounded-xl bg-gradient-to-br from-[#1a1008] to-[#0f0a06] border border-amber-700/50 space-y-4 animate-panel-reveal">
          <div className="flex items-center gap-3">
            <Loader2 className="w-5 h-5 text-amber-400 animate-spin flex-shrink-0" />
            <p className="text-sm text-amber-100 font-serif">{progressMessage}</p>
          </div>

          {/* Progress bar */}
          <div className="w-full h-3 bg-black/50 rounded-full overflow-hidden border border-amber-900/40">
            <div
              className="h-full bg-gradient-to-r from-amber-600 to-amber-400 transition-all duration-500 ease-out rounded-full"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="text-right text-xs text-amber-400 font-mono">{progressPercent}%</p>

          {/* Step log */}
          {progressSteps.length > 0 && (
            <div className="max-h-28 overflow-y-auto text-[11px] text-amber-300/70 space-y-0.5 font-mono">
              {progressSteps.slice(-8).map((step, i) => (
                <p key={i}>{step}</p>
              ))}
            </div>
          )}
        </div>
      )}

      {!isGenerating && (
        <form onSubmit={handleSubmit} className="space-y-6 animate-panel-reveal">
          {/* Input Method Tabs */}
          <div className="flex items-center p-1 bg-black/40 border border-amber-900/40 rounded-xl gap-1">
            {[
              { id: 'upload', label: '📄 Upload File', icon: Upload },
              { id: 'paste', label: '✍️ Paste Text', icon: FileText },
              { id: 'sample', label: '🎲 Try a Sample', icon: Sparkles },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setInputMethod(tab.id)}
                className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold transition-colors duration-200 ${
                  inputMethod === tab.id
                    ? 'bg-amber-600 text-white shadow-md'
                    : 'text-amber-300/75 hover:text-amber-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab: Upload File */}
          {inputMethod === 'upload' && (
            <div
              ref={dragRef}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onClick={() => fileInputRef.current?.click()}
              className="p-8 rounded-xl border-2 border-dashed border-amber-800/50 bg-black/20 hover:border-amber-500 hover:bg-amber-950/20 cursor-pointer transition-colors text-center space-y-3"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt"
                className="hidden"
                onChange={(e) => handleFileSelect(e.target.files?.[0])}
              />
              <Upload className="w-10 h-10 text-amber-500 mx-auto" />
              <p className="text-sm text-amber-200 font-medium">
                {fileName ? (
                  <span className="flex items-center justify-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-400" />
                    <span>{fileName}</span>
                  </span>
                ) : (
                  'Drag & drop your .txt story file here, or click to browse'
                )}
              </p>
              <p className="text-xs text-amber-400/60">
                Supported: Plain text (.txt) files up to 100 KB
              </p>
            </div>
          )}

          {/* Tab: Paste Text */}
          {inputMethod === 'paste' && (
            <div>
              <label className="block text-xs font-semibold text-amber-300 mb-1.5">
                Story Text (Indian Folk Narrative)
              </label>
              <textarea
                rows={7}
                value={storyText}
                onChange={(e) => setStoryText(e.target.value)}
                placeholder="Paste or type your Indian folk tale here...&#10;&#10;Example: 'Long ago, in a dense forest, there lived a clever fox who...'"
                required
                className="w-full p-3.5 bg-black/40 border border-amber-900/60 rounded-xl text-xs md:text-sm text-amber-100 placeholder-amber-700/80 focus:outline-none focus:border-amber-400 leading-relaxed font-serif transition-colors"
              />
              <div className="flex items-center justify-between mt-1.5">
                <span className="text-[11px] text-amber-500/60">
                  {storyText.length} characters {storyText.length < 50 && storyText.length > 0 ? '(min 50)' : ''}
                </span>
              </div>
            </div>
          )}

          {/* Tab: Sample Stories */}
          {inputMethod === 'sample' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {SAMPLE_STORIES.map((sample) => (
                <button
                  key={sample.title}
                  type="button"
                  onClick={() => loadSample(sample)}
                  className="p-4 rounded-xl bg-gradient-to-br from-[#24150e] to-[#160c07] border border-amber-900/50 hover:border-amber-500/80 transition-colors text-left group"
                >
                  <h4 className="text-sm font-serif font-bold text-amber-100 group-hover:text-amber-300 mb-1">
                    {sample.title}
                  </h4>
                  <p className="text-[11px] text-amber-400/80 mb-2">{sample.source}</p>
                  <p className="text-[11px] text-amber-200/70 leading-relaxed line-clamp-3">
                    {sample.text.slice(0, 120)}...
                  </p>
                </button>
              ))}
            </div>
          )}

          {/* Title and Source (always visible) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-amber-300 mb-1.5">
                Story Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. The Clever Fox and the Crow"
                required
                className="w-full px-3.5 py-2.5 bg-black/40 border border-amber-900/60 rounded-lg text-sm text-amber-100 placeholder-amber-700 focus:outline-none focus:border-amber-400 transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-amber-300 mb-1.5">
                Folklore Source
              </label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-black/40 border border-amber-900/60 rounded-lg text-sm text-amber-100 focus:outline-none focus:border-amber-400 transition-colors"
              >
                {SOURCE_OPTIONS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Style Selection */}
          <div className="space-y-4">
            <label className="text-xs font-bold text-amber-200 uppercase tracking-wider flex items-center gap-2">
              <Layers className="w-4 h-4 text-amber-400" />
              <span>Visual Style Fusion</span>
            </label>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Indian Styles */}
              <div className="p-4 rounded-xl bg-black/30 border border-amber-900/50">
                <span className="text-xs font-bold text-amber-400 block mb-2">
                  Indian Folk Art
                </span>
                <div className="space-y-2">
                  {INDIAN_STYLES.map((style) => (
                    <label
                      key={style.id}
                      className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                        indianStyle === style.id
                          ? 'border-amber-400 bg-amber-950/60 shadow-md ring-1 ring-amber-400/40'
                          : 'border-amber-900/40 bg-black/20 hover:border-amber-700/60'
                      }`}
                    >
                      <input
                        type="radio"
                        name="indianStyleUpload"
                        checked={indianStyle === style.id}
                        onChange={() => setIndianStyle(style.id)}
                        className="mt-1 accent-amber-500"
                      />
                      <div>
                        <strong className="text-xs text-amber-100">{style.name}</strong>
                        <span className="text-[10px] text-amber-400/70 ml-1">({style.region})</span>
                        <p className="text-[11px] text-amber-300/70 mt-0.5">{style.desc}</p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* Japanese Styles */}
              <div className="p-4 rounded-xl bg-black/30 border border-amber-900/50">
                <span className="text-xs font-bold text-amber-400 block mb-2">
                  Japanese Art Style
                </span>
                <div className="space-y-2">
                  {JAPANESE_STYLES.map((style) => (
                    <label
                      key={style.id}
                      className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                        japaneseStyle === style.id
                          ? 'border-amber-400 bg-amber-950/60 shadow-md ring-1 ring-amber-400/40'
                          : 'border-amber-900/40 bg-black/20 hover:border-amber-700/60'
                      }`}
                    >
                      <input
                        type="radio"
                        name="japStyleUpload"
                        checked={japaneseStyle === style.id}
                        onChange={() => setJapaneseStyle(style.id)}
                        className="mt-1 accent-amber-500"
                      />
                      <div>
                        <strong className="text-xs text-amber-100">{style.name}</strong>
                        <span className="text-[10px] text-amber-400/70 ml-1">({style.era})</span>
                        <p className="text-[11px] text-amber-300/70 mt-0.5">{style.desc}</p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Live fusion preview */}
            <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-600/40 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span className="text-xs text-amber-300">Active Blend:</span>
                <span className="text-xs font-serif font-bold text-amber-100">
                  {INDIAN_STYLES.find(s => s.id === indianStyle)?.name} × {JAPANESE_STYLES.find(s => s.id === japaneseStyle)?.name}
                </span>
              </div>
            </div>
          </div>

          {/* Submit */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={!storyText.trim() || storyText.trim().length < 50}
              className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white font-bold text-sm tracking-wider uppercase transition-colors shadow-xl shadow-amber-950/80 disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center gap-2.5 border border-amber-400/50"
            >
              <Wand2 className="w-5 h-5" />
              <span>Transform into Kamishibai Theatrical Panels</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}
    </div>
  );
}