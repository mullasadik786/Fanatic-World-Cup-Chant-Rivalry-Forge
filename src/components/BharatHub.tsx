import { useState, useEffect, useRef } from "react";
import { Sparkles, Globe, Play, Pause, Save, Check, RefreshCw, Volume2, ShieldAlert, BookOpen, Trash2 } from "lucide-react";
import { SavedChant, TEAMS } from "../types";

const INDIAN_LANGUAGES = [
  { id: "assamese", name: "Assamese", native: "অসমীয়া" },
  { id: "bengali", name: "Bengali", native: "বাংলা" },
  { id: "bodo", name: "Bodo", native: "बड़ो" },
  { id: "dogri", name: "Dogri", native: "डोगरी" },
  { id: "gujarati", name: "Gujarati", native: "ગુજરાતી" },
  { id: "hindi", name: "Hindi", native: "हिन्दी" },
  { id: "kannada", name: "Kannada", native: "ಕನ್ನಡ" },
  { id: "kashmiri", name: "Kashmiri", native: "کٲشُر" },
  { id: "konkani", name: "Konkani", native: "कोंकणी" },
  { id: "maithili", name: "Maithili", native: "मैथिली" },
  { id: "malayalam", name: "Malayalam", native: "മലയാളം" },
  { id: "manipuri", name: "Manipuri", native: "মণিপুরী" },
  { id: "marathi", name: "Marathi", native: "मराठी" },
  { id: "nepali", name: "Nepali", native: "नेपाली" },
  { id: "odia", name: "Odia", native: "ଓଡ଼ିଆ" },
  { id: "punjabi", name: "Punjabi", native: "ਪੰਜਾਬੀ" },
  { id: "sanskrit", name: "Sanskrit", native: "संस्कृतम्" },
  { id: "santali", name: "Santali", native: "संताली" },
  { id: "sindhi", name: "Sindhi", native: "سنڌي" },
  { id: "tamil", name: "Tamil", native: "தமிழ்" },
  { id: "telugu", name: "Telugu", native: "తెలుగు" },
  { id: "urdu", name: "Urdu", native: "اردو" }
];

const THEMES = [
  { id: "warrior", label: "Warrior Spirit ⚔️", desc: "Heroic, high-voltage epic chant" },
  { id: "victory", label: "Championship Glory 🏆", desc: "Triumphant, stadium roar" },
  { id: "rhythm", label: "Acoustic Beat 🥁", desc: "Fast-tempo repetitive clap loops" },
  { id: "pride", label: "Devoted Alliance 🦁", desc: "Deep cultural respect & identity" }
];

interface BharatHubProps {
  onSaveChant: (chant: SavedChant) => void;
  savedChants: SavedChant[];
}

export default function BharatHub({ onSaveChant, savedChants }: BharatHubProps) {
  const [selectedLang, setSelectedLang] = useState(INDIAN_LANGUAGES[5]); // Default Hindi
  const [activeSubTab, setActiveSubTab] = useState<"generate" | "translate">("generate");
  
  // Generation State
  const [selectedTheme, setSelectedTheme] = useState("warrior");
  const [keyword, setKeyword] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedResult, setGeneratedResult] = useState<{
    native: string;
    english: string;
    pronunciation: string;
    info: string;
  } | null>(null);

  // Translation State
  const [sourceText, setSourceText] = useState("We will fight, we will win, our stadium is a fortress of iron!");
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationResult, setTranslationResult] = useState<{
    native: string;
    english: string;
    pronunciation: string;
    info: string;
  } | null>(null);

  // Error State
  const [error, setError] = useState<string | null>(null);

  // Metronome Sound engine
  const [isPlayingMetronome, setIsPlayingMetronome] = useState(false);
  const [bpm, setBpm] = useState(120);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const nextNoteTimeRef = useRef<number>(0);
  const timerIdRef = useRef<number | null>(null);
  const [activeBeatIndex, setActiveBeatIndex] = useState(0);

  // Clean metronome on unmount
  useEffect(() => {
    return () => {
      if (timerIdRef.current) {
        window.clearInterval(timerIdRef.current);
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close();
      }
    };
  }, []);

  const handleToggleMetronome = () => {
    if (isPlayingMetronome) {
      if (timerIdRef.current) {
        window.clearInterval(timerIdRef.current);
        timerIdRef.current = null;
      }
      setIsPlayingMetronome(false);
      setActiveBeatIndex(0);
    } else {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      if (audioCtxRef.current.state === "suspended") {
        audioCtxRef.current.resume();
      }
      nextNoteTimeRef.current = audioCtxRef.current.currentTime;
      
      const secondsPerBeat = 60.0 / bpm;
      let beatCounter = 0;
      
      timerIdRef.current = window.setInterval(() => {
        if (!audioCtxRef.current) return;
        const lookahead = 0.1; // schedule 100ms ahead
        
        while (nextNoteTimeRef.current < audioCtxRef.current.currentTime + lookahead) {
          const time = nextNoteTimeRef.current;
          const osc = audioCtxRef.current.createOscillator();
          const gain = audioCtxRef.current.createGain();
          osc.connect(gain);
          gain.connect(audioCtxRef.current.destination);

          // Every 4th beat is high pitched
          const isDownbeat = beatCounter % 4 === 0;
          osc.frequency.setValueAtTime(isDownbeat ? 1000 : 500, time);
          
          gain.gain.setValueAtTime(0.3, time);
          gain.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
          
          osc.start(time);
          osc.stop(time + 0.1);

          nextNoteTimeRef.current += secondsPerBeat;
          beatCounter++;
          
          // Update visual beat indicator
          const currentBeatIndex = (beatCounter - 1) % 4;
          setActiveBeatIndex(currentBeatIndex);
        }
      }, 50);
      
      setIsPlayingMetronome(true);
    }
  };

  const handleBpmChange = (newBpm: number) => {
    setBpm(newBpm);
    if (isPlayingMetronome) {
      // Toggle to reset scheduling rate
      handleToggleMetronome();
      setTimeout(() => {
        setBpm(newBpm);
        handleToggleMetronome();
      }, 50);
    }
  };

  // Generate constitutional chant
  const handleGenerate = async () => {
    setIsGenerating(true);
    setError(null);
    setGeneratedResult(null);

    try {
      const res = await fetch("/api/bharat/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: selectedLang.name,
          theme: selectedTheme,
          keyword: keyword.trim() || undefined
        })
      });

      if (!res.ok) {
        throw new Error("Announcer's line busy. Please try generating again!");
      }

      const data = await res.json();
      setGeneratedResult(data);
    } catch (err: any) {
      setError(err.message || "Failed to forge Indian constitutional chant.");
    } finally {
      setIsGenerating(false);
    }
  };

  // Translate stadium materials
  const handleTranslate = async () => {
    if (!sourceText.trim()) {
      setError("Please write some supporter chant text to translate.");
      return;
    }
    
    setIsTranslating(true);
    setError(null);
    setTranslationResult(null);

    try {
      const res = await fetch("/api/bharat/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: sourceText,
          targetLanguage: selectedLang.name
        })
      });

      if (!res.ok) {
        throw new Error("Translation system is cooling down. Try again!");
      }

      const data = await res.json();
      setTranslationResult(data);
    } catch (err: any) {
      setError(err.message || "Failed to translate supporter text.");
    } finally {
      setIsTranslating(false);
    }
  };

  // Save constitutional chant to Stash
  const handleSaveToStash = () => {
    const currentResult = activeSubTab === "generate" ? generatedResult : translationResult;
    if (!currentResult) return;

    onSaveChant({
      id: "bharat_" + Date.now(),
      teamId: "india_constitution_" + selectedLang.id,
      title: `🇮🇳 ${selectedLang.name}: ${selectedTheme.toUpperCase()}`,
      chantNative: currentResult.native,
      chantEnglish: currentResult.english,
      rhythmDescription: currentResult.info + " (Phonetic: " + currentResult.pronunciation + ")",
      bpm: bpm,
      lyricLines: currentResult.native.split("\n"),
      vibe: `Bharat (${selectedLang.name})`,
      timestamp: Date.now()
    });
  };

  const activeResult = activeSubTab === "generate" ? generatedResult : translationResult;

  return (
    <div className="border border-[#F2F2F2]/15 bg-[#0D0D0D] dark:bg-[#0D0D0D] light:bg-[#FAF9F6] light:border-neutral-200 text-[#F2F2F2] light:text-neutral-900 rounded-none p-6 md:p-8 flex flex-col gap-6 transition-all">
      
      {/* Editorial Header */}
      <div className="border-b border-[#F2F2F2]/10 light:border-neutral-200 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="micro-caps text-[#E63946] font-bold">Bharat Vocalizer // Schedule VIII</span>
            <h2 className="font-editorial-serif text-2xl font-bold uppercase tracking-tight text-white light:text-neutral-900 mt-1">
              Indian Constitutional Languages Bridge
            </h2>
            <p className="text-xs italic text-neutral-400 light:text-neutral-600 mt-1 max-w-xl">
              Explore sporty stadium chants and slogans engineered across the 22 constitutional languages recognized under the Constitution of India.
            </p>
          </div>
          <div className="flex items-center gap-2 px-3 py-1 bg-white/5 light:bg-neutral-100 border border-white/10 light:border-neutral-300 font-mono text-[10px] text-neutral-400 light:text-neutral-600">
            <Globe className="w-3.5 h-3.5 text-[#E63946]" />
            <span>22 LANGUAGES OF INDIA</span>
          </div>
        </div>
      </div>

      {/* Grid of 22 Languages */}
      <div>
        <label className="micro-caps block mb-3 font-semibold text-neutral-400 light:text-neutral-600">
          Select Constitutional Target Language ({INDIAN_LANGUAGES.length} recognized schedules)
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 max-h-48 overflow-y-auto p-1 bg-black/40 light:bg-neutral-100 border border-[#F2F2F2]/10 light:border-neutral-200 rounded-none scrollbar-thin">
          {INDIAN_LANGUAGES.map((lang) => {
            const isSelected = selectedLang.id === lang.id;
            return (
              <button
                key={lang.id}
                onClick={() => {
                  setSelectedLang(lang);
                  setGeneratedResult(null);
                  setTranslationResult(null);
                  setError(null);
                }}
                className={`p-2 border text-left rounded-none transition-all cursor-pointer flex flex-col ${
                  isSelected
                    ? "bg-[#E63946] border-[#E63946] text-white"
                    : "border-transparent hover:border-[#F2F2F2]/30 hover:bg-white/5 light:hover:bg-neutral-200 text-neutral-400 light:text-neutral-700"
                }`}
              >
                <span className="text-[11px] font-bold tracking-tight">{lang.name}</span>
                <span className="text-[9px] opacity-75 font-mono">{lang.native}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Workflow Switch */}
      <div className="flex border-b border-[#F2F2F2]/10 light:border-neutral-200 pb-px">
        {[
          { id: "generate", label: "🥁 Forge New Indian Chant" },
          { id: "translate", label: "🗣️ stadium material translator" }
        ].map((tab) => {
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveSubTab(tab.id as any);
                setError(null);
              }}
              className={`px-6 py-2.5 text-xs font-bold uppercase tracking-widest border-b-2 cursor-pointer transition-all ${
                isActive
                  ? "border-[#E63946] text-white light:text-neutral-900"
                  : "border-transparent text-neutral-500 hover:text-neutral-300 light:hover:text-neutral-700"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        
        {/* Input/Configuration Panel */}
        <div className="flex flex-col gap-5">
          {activeSubTab === "generate" ? (
            <>
              {/* Generation Settings */}
              <div>
                <label className="micro-caps block mb-2">Chant Vibe & Core Theme</label>
                <div className="grid grid-cols-2 gap-2">
                  {THEMES.map((theme) => {
                    const isSelected = selectedTheme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        onClick={() => setSelectedTheme(theme.id)}
                        className={`p-3 text-left border rounded-none transition-all cursor-pointer ${
                          isSelected
                            ? "border-[#E63946] bg-[#E63946]/10 text-white light:text-neutral-900"
                            : "border-[#F2F2F2]/10 bg-transparent text-neutral-400 light:text-neutral-600 hover:border-[#F2F2F2]/30"
                        }`}
                      >
                        <span className="text-xs font-bold block">{theme.label}</span>
                        <span className="text-[9px] opacity-75 block mt-0.5 font-mono leading-tight">{theme.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="micro-caps block mb-1.5">Custom Keyword / Team Focus (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. 'Golden Lions', 'Kolkata Devils', 'Speed'"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  className="w-full bg-black/60 light:bg-white text-xs border border-[#F2F2F2]/20 light:border-neutral-300 p-3 outline-none text-[#F2F2F2] light:text-neutral-900 rounded-none focus:border-[#E63946]"
                />
              </div>

              <button
                onClick={handleGenerate}
                disabled={isGenerating}
                className="w-full bg-[#E63946] hover:bg-[#C1272D] text-white py-3.5 px-6 font-bold text-xs uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer transition-all duration-300 rounded-none disabled:opacity-50"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Engraving {selectedLang.name} Cadence...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Forge {selectedLang.name} Anthem</span>
                  </>
                )}
              </button>
            </>
          ) : (
            <>
              {/* Translation Settings */}
              <div>
                <label className="micro-caps block mb-1.5">Original Supporter Slogan / Chant (English)</label>
                <textarea
                  rows={4}
                  placeholder="Type any chant lyric sheet here to translate..."
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  className="w-full bg-black/60 light:bg-white text-xs border border-[#F2F2F2]/20 light:border-neutral-300 p-3 outline-none text-[#F2F2F2] light:text-neutral-900 rounded-none focus:border-[#E63946] resize-none leading-relaxed"
                />
              </div>

              <button
                onClick={handleTranslate}
                disabled={isTranslating}
                className="w-full bg-[#E63946] hover:bg-[#C1272D] text-white py-3.5 px-6 font-bold text-xs uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer transition-all duration-300 rounded-none disabled:opacity-50"
              >
                {isTranslating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Translating to {selectedLang.name}...</span>
                  </>
                ) : (
                  <>
                    <Globe className="w-4 h-4" />
                    <span>Translate to {selectedLang.name}</span>
                  </>
                )}
              </button>
            </>
          )}

          {/* Error display */}
          {error && (
            <div className="text-[#E63946] text-xs bg-red-950/10 border border-red-900/40 p-3 rounded-none flex items-start gap-2 font-mono">
              <span className="text-sm">⚠️</span>
              <span className="flex-1 leading-normal">{error}</span>
            </div>
          )}

          {/* Metronome Practice Deck */}
          <div className="p-4 border border-[#F2F2F2]/10 light:border-neutral-300 bg-black/30 light:bg-neutral-50 rounded-none flex flex-col gap-3">
            <span className="micro-caps block text-[#E63946] font-bold">Chant Tempo & Metronome practicing deck</span>
            <div className="flex items-center justify-between gap-4">
              <div className="flex-1">
                <span className="text-[10px] text-neutral-400 font-mono">TEMPO: {bpm} BPM</span>
                <input
                  type="range"
                  min="80"
                  max="160"
                  value={bpm}
                  onChange={(e) => handleBpmChange(parseInt(e.target.value))}
                  className="w-full h-1 bg-neutral-800 accent-[#E63946] rounded-none cursor-pointer mt-1"
                />
              </div>
              <button
                onClick={handleToggleMetronome}
                className={`py-2 px-4 font-mono text-[11px] font-bold border transition-all rounded-none cursor-pointer flex items-center gap-1.5 ${
                  isPlayingMetronome
                    ? "bg-[#E63946] border-[#E63946] text-white animate-pulse"
                    : "border-neutral-700 text-neutral-300 hover:bg-white/5"
                }`}
              >
                {isPlayingMetronome ? (
                  <>
                    <Pause className="w-3.5 h-3.5 fill-current" />
                    <span>STOP BEAT</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>PLAY BEAT</span>
                  </>
                )}
              </button>
            </div>

            {/* Beat indicators */}
            <div className="flex justify-between gap-2 mt-1">
              {[0, 1, 2, 3].map((idx) => {
                const isActive = isPlayingMetronome && activeBeatIndex === idx;
                return (
                  <div
                    key={idx}
                    className={`h-2 flex-1 border transition-all ${
                      isActive
                        ? idx === 0
                          ? "bg-red-500 border-red-500 shadow-lg shadow-red-500/50"
                          : "bg-neutral-200 border-neutral-200"
                        : "bg-transparent border-neutral-800"
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Output Presentation Panel */}
        <div className="border border-[#F2F2F2]/10 light:border-neutral-300 bg-black/40 light:bg-neutral-100/50 p-6 rounded-none min-h-[300px] flex flex-col justify-between">
          {activeResult ? (
            <div className="flex flex-col gap-5 h-full">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#E63946]" />
                  <span className="font-mono text-[10px] uppercase tracking-widest text-[#E63946] font-bold">
                    Official schedule {selectedLang.name} transcript
                  </span>
                </div>
                <button
                  onClick={handleSaveToStash}
                  className="text-[10px] font-mono tracking-wider uppercase text-neutral-300 hover:text-white border border-neutral-700 hover:border-neutral-400 px-3 py-1 rounded-none flex items-center gap-1 cursor-pointer transition-all bg-black/40"
                >
                  <Save className="w-3 h-3 text-[#E63946]" />
                  <span>Stash Chant</span>
                </button>
              </div>

              {/* Native Script (Large Typography) */}
              <div className="flex flex-col gap-1">
                <span className="text-[10px] uppercase font-mono text-neutral-500">Native constitutional script</span>
                <p className="font-editorial-serif text-2xl md:text-3xl font-bold tracking-tight text-white light:text-neutral-900 leading-snug whitespace-pre-line">
                  {activeResult.native}
                </p>
              </div>

              {/* Phonetic Pronunciation */}
              {activeResult.pronunciation && (
                <div className="flex flex-col gap-1 bg-white/5 light:bg-neutral-200/50 p-3 border-l-2 border-red-500">
                  <span className="text-[9px] uppercase font-mono text-neutral-500">Phonetic English vocal guide</span>
                  <p className="font-mono text-xs text-neutral-300 light:text-neutral-800 leading-normal italic">
                    "{activeResult.pronunciation}"
                  </p>
                </div>
              )}

              {/* English Meaning */}
              <div className="flex flex-col gap-1">
                <span className="text-[10px] uppercase font-mono text-neutral-500">English translation</span>
                <p className="text-xs text-neutral-400 light:text-neutral-700 leading-relaxed">
                  {activeResult.english}
                </p>
              </div>

              {/* Cultural Backstory / Linguistics */}
              {activeResult.info && (
                <div className="border-t border-white/5 pt-4 flex flex-col gap-1">
                  <span className="text-[9px] uppercase font-mono text-neutral-500">Linguistic schedule index notes</span>
                  <p className="text-[10px] text-neutral-500 light:text-neutral-600 leading-relaxed italic">
                    {activeResult.info}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center text-center my-auto p-6">
              <Globe className="w-10 h-10 text-neutral-700 light:text-neutral-400 stroke-1 animate-pulse" />
              <span className="font-editorial-serif text-base text-neutral-400 light:text-neutral-600 font-bold mt-3">
                Vocalizing Arena Stanzas
              </span>
              <p className="text-xs text-neutral-500 light:text-neutral-500 max-w-xs mt-1 leading-normal">
                Choose a language, hit forge, or translate a chant to inspect the constitutional phonetic sheet and practice with the metronome.
              </p>
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
