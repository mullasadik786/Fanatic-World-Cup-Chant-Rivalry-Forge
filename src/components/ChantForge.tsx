import { useState, useEffect, useRef } from "react";
import { Sparkles, Play, Pause, Save, History, Volume2, Mic, Check, ArrowRight, Shield, RefreshCw } from "lucide-react";
import { TeamData, ChantResult, SavedChant, TEAMS } from "../types";

interface ChantForgeProps {
  activeTeam: TeamData;
  onSaveChant: (chant: SavedChant) => void;
  savedChants: SavedChant[];
  onLoadSavedChant: (chant: SavedChant) => void;
}

const LOADING_STEPS = [
  "Rallying the club Ultras...",
  "Tuning the heavy stadium drums...",
  "Assembling the flag bearers...",
  "Warming up supporter vocal cords...",
  "Drafting the lyric sheets...",
  "Injecting maximum stadium passion...",
];

export default function ChantForge({ activeTeam, onSaveChant, savedChants, onLoadSavedChant }: ChantForgeProps) {
  const [vibe, setVibe] = useState("rhythmic");
  const [situation, setSituation] = useState("winning");
  const [targetName, setTargetName] = useState("");
  const [rivalId, setRivalId] = useState("");
  
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStepIdx, setLoadingStepIdx] = useState(0);
  const [generatedChant, setGeneratedChant] = useState<ChantResult | null>(null);
  const [activeTab, setActiveTab] = useState<"native" | "english">("native");
  
  // TTS State
  const [isTtsLoading, setIsTtsLoading] = useState(false);
  const [isPlayingTts, setIsPlayingTts] = useState(false);
  const [selectedVoice, setSelectedVoice] = useState("Fenrir"); // 'Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [forgeError, setForgeError] = useState<string | null>(null);

  // Karaoke/Teleprompter State
  const [currentLineIdx, setCurrentLineIdx] = useState<number | null>(null);
  const [isKaraokeRunning, setIsKaraokeRunning] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const karaokeIntervalRef = useRef<number | null>(null);
  const visualizerIntervalRef = useRef<number | null>(null);
  const [visualizerNodes, setVisualizerNodes] = useState<number[]>(Array(16).fill(10));

  // Loading steps rotation
  useEffect(() => {
    let interval: number;
    if (isLoading) {
      interval = window.setInterval(() => {
        setLoadingStepIdx((prev) => (prev + 1) % LOADING_STEPS.length);
      }, 2000);
    }
    return () => clearInterval(interval);
  }, [isLoading]);

  // Handle active team change - reset states
  useEffect(() => {
    setGeneratedChant(null);
    setTargetName("");
    setIsKaraokeRunning(false);
    setCurrentLineIdx(null);
    stopTtsPlayback();
    // Default rival
    if (activeTeam.rivals.length > 0) {
      setRivalId(activeTeam.rivals[0]);
    } else {
      setRivalId("");
    }
  }, [activeTeam]);

  const forgeChant = async () => {
    setIsLoading(true);
    setLoadingStepIdx(0);
    stopTtsPlayback();
    setGeneratedChant(null);
    setForgeError(null);

    const rivalName = rivalId ? TEAMS[rivalId]?.name : "";
    const targetPayload = targetName.trim() || activeTeam.nickname;

    try {
      const res = await fetch("/api/chant/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          team: activeTeam.name,
          rival: rivalName,
          vibe,
          situation,
          target: targetPayload,
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to generate chant");
      }

      const data: ChantResult = await res.json();
      setGeneratedChant(data);
    } catch (err: any) {
      setForgeError(err.message || "Failed to forge chant. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // Convert Base64 PCM data to Playable Buffer and play
  const playPcmBase64 = (base64Str: string, sampleRate: number = 24000) => {
    try {
      stopTtsPlayback();

      const binaryString = window.atob(base64Str);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      const buffer = bytes.buffer;
      const view = new DataView(buffer);
      const numSamples = len / 2;

      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const audioCtx = new AudioContextClass();
      audioCtxRef.current = audioCtx;

      const audioBuffer = audioCtx.createBuffer(1, numSamples, sampleRate);
      const channelData = audioBuffer.getChannelData(0);

      for (let i = 0; i < numSamples; i++) {
        const sample = view.getInt16(i * 2, true);
        channelData[i] = sample / 32768.0; // normalize
      }

      const source = audioCtx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioCtx.destination);
      activeSourceRef.current = source;

      setIsPlayingTts(true);

      // Trigger karaoke visual sync based on estimated length
      const totalDuration = audioBuffer.duration;
      startKaraokeSync(totalDuration);

      // Audio Visualizer effect
      startVisualizerAnimation();

      source.onended = () => {
        setIsPlayingTts(false);
        setIsKaraokeRunning(false);
        setCurrentLineIdx(null);
        stopVisualizerAnimation();
      };

      source.start(0);
    } catch (e: any) {
      console.error("PCM Playback failed:", e);
      setTtsError("Failed to decode and synthesize PCM voice audio.");
    }
  };

  const speakChant = async () => {
    if (!generatedChant) return;
    
    setIsTtsLoading(true);
    setTtsError(null);
    stopTtsPlayback();

    // Clean brackets/cues from the chant for clearer TTS voicing
    const cleanedText = generatedChant.chantNative
      .replace(/\[.*?\]/g, "")
      .replace(/\s+/g, " ")
      .trim();

    try {
      const res = await fetch("/api/chant/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: cleanedText,
          voice: selectedVoice,
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to vocalize chant");
      }

      const { audio } = await res.json();
      playPcmBase64(audio, 24000); // Gemini TTS works at 24kHz
    } catch (err: any) {
      setTtsError(err.message || "Failed to trigger Gemini TTS server-side.");
    } finally {
      setIsTtsLoading(false);
    }
  };

  const stopTtsPlayback = () => {
    if (activeSourceRef.current) {
      try {
        activeSourceRef.current.stop();
      } catch (e) {}
      activeSourceRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close();
      } catch (e) {}
      audioCtxRef.current = null;
    }
    setIsPlayingTts(false);
    setIsKaraokeRunning(false);
    setCurrentLineIdx(null);
    stopVisualizerAnimation();
  };

  const startKaraokeSync = (audioDuration: number) => {
    if (!generatedChant || generatedChant.lyricLines.length === 0) return;
    setIsKaraokeRunning(true);
    
    const linesCount = generatedChant.lyricLines.length;
    // Divide audio duration evenly among lyric lines
    const lineDurationMs = (audioDuration * 1000) / linesCount;
    
    let currentLine = 0;
    setCurrentLineIdx(0);

    if (karaokeIntervalRef.current) {
      clearInterval(karaokeIntervalRef.current);
    }

    karaokeIntervalRef.current = window.setInterval(() => {
      currentLine++;
      if (currentLine < linesCount) {
        setCurrentLineIdx(currentLine);
      } else {
        clearInterval(karaokeIntervalRef.current!);
        karaokeIntervalRef.current = null;
      }
    }, lineDurationMs);
  };

  // Animate a quick fake graphic visualizer while audio plays
  const startVisualizerAnimation = () => {
    if (visualizerIntervalRef.current) clearInterval(visualizerIntervalRef.current);
    visualizerIntervalRef.current = window.setInterval(() => {
      setVisualizerNodes(
        Array(16)
          .fill(0)
          .map(() => Math.floor(Math.random() * 45) + 5)
      );
    }, 100);
  };

  const stopVisualizerAnimation = () => {
    if (visualizerIntervalRef.current) {
      clearInterval(visualizerIntervalRef.current);
      visualizerIntervalRef.current = null;
    }
    setVisualizerNodes(Array(16).fill(10));
  };

  const saveChantToStash = () => {
    if (!generatedChant) return;
    const newSaved: SavedChant = {
      ...generatedChant,
      id: Math.random().toString(36).substr(2, 9),
      teamId: activeTeam.id,
      rivalId: rivalId || undefined,
      vibe,
      timestamp: Date.now(),
    };
    onSaveChant(newSaved);
  };

  // Clear intervals on unmount
  useEffect(() => {
    return () => {
      if (karaokeIntervalRef.current) clearInterval(karaokeIntervalRef.current);
      if (visualizerIntervalRef.current) clearInterval(visualizerIntervalRef.current);
    };
  }, []);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* Selector Options (Left Pane) */}
      <div className="lg:col-span-1 flex flex-col gap-6 bg-transparent p-6 border border-[#F2F2F2]/15 rounded-none">
        <div>
          <span className="micro-caps block mb-1">Configuration</span>
          <h3 className="font-editorial-serif font-bold text-xl text-white flex items-center gap-2">
            Lyric Configurator
          </h3>
        </div>
        
        {/* Vibe Selector */}
        <div>
          <label className="micro-caps block mb-2.5">
            Chant Vibe & Tempo
          </label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: "rhythmic", label: "🥁 Rhythmic", desc: "Heavy drumbeats" },
              { id: "aggressive", label: "🔥 Aggressive", desc: "Intimidating supporter waves" },
              { id: "playful", label: "🎭 Playful", desc: "Witty, satirical chants" },
              { id: "emotional", label: "👑 Emotional", desc: "Historic pride & anthems" },
            ].map((v) => (
              <button
                key={v.id}
                onClick={() => setVibe(v.id)}
                className={`p-3 rounded-none text-left border text-xs flex flex-col justify-between h-20 transition-all duration-300 cursor-pointer ${
                  vibe === v.id
                    ? "bg-white/10 text-white"
                    : "border-neutral-800 bg-transparent text-neutral-400 hover:text-white hover:border-neutral-700"
                }`}
                style={{
                  borderLeft: vibe === v.id ? `3px solid ${activeTeam.primaryColor}` : undefined,
                }}
              >
                <span className="font-bold block uppercase tracking-wide text-[10px]">{v.label}</span>
                <span className="text-[9px] text-[#737373] line-clamp-1 leading-tight font-editorial-serif italic">{v.desc}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Match Situation */}
        <div>
          <label className="micro-caps block mb-2.5">
            Stadium Scenario
          </label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: "winning", label: "Winning", desc: "Keep momentum high" },
              { id: "chasing", label: "Chasing Goal", desc: "Pour out heart and despair" },
              { id: "derail", label: "Derail Rival", desc: "Distract and mock rivals" },
              { id: "celebrating", label: "Triumph", desc: "Absolute final glory" },
            ].map((s) => (
              <button
                key={s.id}
                onClick={() => setSituation(s.id)}
                className={`p-3 rounded-none text-left border text-xs flex flex-col justify-between h-20 transition-all duration-300 cursor-pointer ${
                  situation === s.id
                    ? "bg-white/10 text-white"
                    : "border-neutral-800 bg-transparent text-neutral-400 hover:text-white hover:border-neutral-700"
                }`}
                style={{
                  borderLeft: situation === s.id ? `3px solid ${activeTeam.primaryColor}` : undefined,
                }}
              >
                <span className="font-bold block uppercase tracking-wide text-[10px]">{s.label}</span>
                <span className="text-[9px] text-[#737373] line-clamp-1 leading-tight font-editorial-serif italic">{s.desc}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Rival selector */}
        {activeTeam.rivals.length > 0 && (
          <div>
            <label className="micro-caps block mb-2">
              Facing Ultimate Rival
            </label>
            <select
              value={rivalId}
              onChange={(e) => setRivalId(e.target.value)}
              className="w-full bg-neutral-900 border border-neutral-800 text-xs text-neutral-300 px-4 py-3 rounded-none focus:outline-none focus:border-neutral-600 font-mono"
            >
              <option value="">No Direct Rival (General Support)</option>
              {activeTeam.rivals.map((rId) => (
                <option key={rId} value={rId}>
                  {TEAMS[rId]?.name.toUpperCase()} ({TEAMS[rId]?.nickname.toUpperCase()})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Specific Player Target */}
        <div>
          <label className="micro-caps block mb-2">
            Target / Focus (Optional)
          </label>
          <input
            type="text"
            value={targetName}
            onChange={(e) => setTargetName(e.target.value)}
            placeholder={`e.g., Captain, No. 10, ${activeTeam.nickname}`}
            maxLength={35}
            className="w-full bg-neutral-900 border border-neutral-800 text-xs text-neutral-300 px-4 py-3 rounded-none focus:outline-none focus:border-neutral-600 placeholder-neutral-600 font-mono"
          />
        </div>

        {/* Error Display */}
        {forgeError && (
          <div className="text-[#E63946] text-xs bg-red-950/10 border border-red-900/40 p-3 rounded-none flex items-start gap-2 font-mono">
            <span>⚠️</span>
            <span className="flex-1 leading-normal">{forgeError}</span>
          </div>
        )}

        {/* Forge Button */}
        <button
          onClick={forgeChant}
          disabled={isLoading}
          className="w-full py-4 rounded-none font-editorial-sans font-bold text-xs tracking-[0.2em] uppercase transition-all duration-300 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 flex items-center justify-center gap-2 mt-2"
          style={{
            backgroundColor: activeTeam.primaryColor,
            color: activeTeam.textColor,
          }}
        >
          {isLoading ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              Forcing Stadium Heat...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 fill-current" />
              Forge Passion Chant
            </>
          )}
        </button>

        {/* Local Saved Stash List inside panel */}
        {savedChants.length > 0 && (
          <div className="mt-4 border-t border-neutral-850 pt-4">
            <h4 className="micro-caps mb-3 flex items-center gap-1.5 text-neutral-400">
              <History className="w-3.5 h-3.5" />
              Session History ({savedChants.length})
            </h4>
            <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto pr-1">
              {savedChants.map((sc) => (
                <button
                  key={sc.id}
                  onClick={() => onLoadSavedChant(sc)}
                  className="w-full text-left p-3 rounded-none border border-neutral-900 bg-neutral-950/40 hover:bg-neutral-900 text-xs flex items-center justify-between transition-colors cursor-pointer"
                >
                  <div className="truncate pr-2">
                    <span className="font-editorial-serif font-bold text-[#F2F2F2] block truncate">{sc.title}</span>
                    <span className="text-[9px] font-mono uppercase tracking-widest text-[#737373]">
                      {TEAMS[sc.teamId]?.name} · {sc.vibe}
                    </span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-neutral-600" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Chant Viewer & Interactive Teleprompter (Middle & Right Pane) */}
      <div className="lg:col-span-2 flex flex-col gap-8">
        {isLoading ? (
          /* Loading Screen */
          <div className="flex-1 flex flex-col items-center justify-center bg-transparent border border-[#F2F2F2]/15 rounded-none min-h-[450px] p-8 text-center">
            <div className="relative w-16 h-16 mb-6">
              <div 
                className="absolute inset-0 rounded-none border border-neutral-800 animate-pulse"
                style={{ borderColor: `${activeTeam.primaryColor}20` }}
              />
              <div 
                className="absolute inset-0 rounded-none border border-t-transparent animate-spin"
                style={{ borderTopColor: activeTeam.primaryColor }}
              />
              <span className="absolute inset-0 flex items-center justify-center text-2xl animate-bounce">⚽</span>
            </div>
            <h4 className="font-editorial-serif font-bold text-xl text-white mb-2">Stadium Heat Incoming</h4>
            <p className="text-neutral-400 text-xs max-w-sm animate-pulse font-editorial-serif italic">
              "{LOADING_STEPS[loadingStepIdx]}"
            </p>
          </div>
        ) : generatedChant ? (
          /* Active Chant Presentation */
          <div className="flex-1 flex flex-col bg-transparent border border-[#F2F2F2]/15 rounded-none overflow-hidden relative">
            
            {/* Top Bar with Team Banner */}
            <div 
              className="px-6 py-5 flex items-center justify-between border-b border-[#F2F2F2]/15"
              style={{
                background: `linear-gradient(90deg, ${activeTeam.primaryColor}08, transparent)`
              }}
            >
              <div>
                <span className="micro-caps text-[#E63946] font-bold">
                  ★ Document No. {Math.floor(Math.random() * 900) + 100} // Forged Lyric Sheet
                </span>
                <h3 className="font-editorial-serif font-bold text-2xl text-white mt-1">{generatedChant.title}</h3>
              </div>

              {/* Action: Save */}
              <button
                onClick={saveChantToStash}
                className="px-4 py-2 border border-neutral-800 hover:bg-neutral-900 transition-colors cursor-pointer text-neutral-300 hover:text-white flex items-center gap-1.5 text-xs rounded-none font-mono uppercase tracking-wider"
                title="Save Chant to local collection"
              >
                <Save className="w-3.5 h-3.5 text-[#E63946]" />
                <span>Save to Stash</span>
              </button>
            </div>

            {/* Karaoke & Interactive Teleprompter Stage */}
            <div className="p-6 flex-1 flex flex-col justify-between">
              
              {/* Teleprompter Display Box */}
              <div className="bg-neutral-950/80 border border-neutral-900 rounded-none p-6 min-h-[240px] flex flex-col justify-center relative overflow-hidden mb-6">
                
                {/* Background stadium texture simulation */}
                <div className="absolute inset-0 bg-radial-gradient opacity-1 pointer-events-none" />

                {/* Lyric scrolling viewport */}
                <div className="flex flex-col gap-4 text-center transition-all duration-300">
                  {generatedChant.lyricLines.map((line, idx) => {
                    const isCurrent = currentLineIdx === idx;
                    return (
                      <div
                        key={idx}
                        className={`transition-all duration-300 py-2 px-4 rounded-none font-editorial-serif ${
                          isCurrent
                            ? "text-white text-xl font-bold italic scale-102 bg-white/5 border border-[#F2F2F2]/10"
                            : "text-neutral-500 text-sm opacity-50"
                        }`}
                        style={{
                          color: isCurrent ? activeTeam.primaryColor : undefined,
                        }}
                      >
                        {isCurrent && <span className="mr-2 text-xs">«</span>}
                        {line}
                        {isCurrent && <span className="ml-2 text-xs">»</span>}
                      </div>
                    );
                  })}
                </div>

                {/* General Lyrics block when not in Karaoke playback mode */}
                {!isKaraokeRunning && (
                  <div className="mt-6 border-t border-neutral-900 pt-6 text-left max-h-[180px] overflow-y-auto px-2">
                    <div className="flex gap-6 border-b border-neutral-900 mb-4 text-[10px] font-mono tracking-widest uppercase">
                      <button
                        onClick={() => setActiveTab("native")}
                        className={`pb-2 border-b transition-colors cursor-pointer ${
                          activeTab === "native" ? "text-white" : "text-neutral-500 border-transparent"
                        }`}
                        style={{ borderBottomColor: activeTab === "native" ? activeTeam.primaryColor : "transparent" }}
                      >
                        Native Club Chant
                      </button>
                      <button
                        onClick={() => setActiveTab("english")}
                        className={`pb-2 border-b transition-colors cursor-pointer ${
                          activeTab === "english" ? "text-white" : "text-neutral-500 border-transparent"
                        }`}
                        style={{ borderBottomColor: activeTab === "english" ? activeTeam.primaryColor : "transparent" }}
                      >
                        English Translation
                      </button>
                    </div>

                    <p className="text-neutral-300 text-sm whitespace-pre-line leading-relaxed font-editorial-serif italic">
                      {activeTab === "native" ? generatedChant.chantNative : generatedChant.chantEnglish}
                    </p>
                  </div>
                )}
              </div>

              {/* TTS & Sound Engine controls */}
              <div className="border-t border-[#F2F2F2]/10 pt-6 mt-auto">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  
                  {/* Left: Metadata info */}
                  <div className="text-xs flex flex-col gap-1.5 font-mono">
                    <span className="flex items-center gap-1.5 text-neutral-400">
                      <strong className="text-white uppercase tracking-wider text-[9px] block">Rhythm Guide:</strong>
                      <span className="font-editorial-serif italic text-xs">{generatedChant.rhythmDescription}</span>
                    </span>
                    <span className="flex items-center gap-1.5 text-neutral-400">
                      <strong className="text-white uppercase tracking-wider text-[9px] block">Tempo Meter:</strong>
                      <span className="text-xs">{generatedChant.bpm} BPM</span>
                    </span>
                  </div>

                  {/* Right: TTS Playback Controller */}
                  <div className="flex items-end gap-3 self-start md:self-auto">
                    
                    {/* Voice Select */}
                    <div className="flex flex-col gap-1 text-left">
                      <label className="text-[9px] text-neutral-500 uppercase font-mono tracking-wider">Supporter Voice</label>
                      <select
                        value={selectedVoice}
                        onChange={(e) => setSelectedVoice(e.target.value)}
                        className="bg-neutral-900 text-neutral-300 border border-neutral-800 text-[11px] px-2.5 py-1.5 rounded-none focus:outline-none font-mono"
                      >
                        <option value="Fenrir">Fenrir (Deep Ultra)</option>
                        <option value="Zephyr">Zephyr (Arena Mic)</option>
                        <option value="Puck">Puck (Capo Lead)</option>
                        <option value="Charon">Charon (Echo Chamber)</option>
                        <option value="Kore">Kore (Vocal Leader)</option>
                      </select>
                    </div>

                    {/* Speech Trigger */}
                    {isPlayingTts ? (
                      <button
                        onClick={stopTtsPlayback}
                        className="px-4 py-2 rounded-none font-mono text-xs tracking-widest uppercase transition-all bg-[#E63946] text-white cursor-pointer flex items-center gap-1.5"
                      >
                        <Pause className="w-3 h-3 fill-current" />
                        Mute Voice
                      </button>
                    ) : (
                      <button
                        onClick={speakChant}
                        disabled={isTtsLoading}
                        className="px-4 py-2 rounded-none font-mono text-xs tracking-widest uppercase transition-all bg-neutral-800 hover:bg-neutral-700 text-white disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                      >
                        {isTtsLoading ? (
                          <>
                            <RefreshCw className="w-3 h-3 animate-spin" />
                            Voicing...
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3 h-3 fill-current" />
                            AI Voice Shout
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {/* TTS Error display */}
                {ttsError && (
                  <div className="mt-3 text-[#E63946] text-xs bg-red-950/10 border border-red-900/40 px-3 py-2 rounded-none flex items-center gap-2 font-mono">
                    <span>⚠️</span>
                    <span>{ttsError}</span>
                  </div>
                )}

                {/* Audio Visualizer node effect */}
                {isPlayingTts && (
                  <div className="mt-4 flex items-center justify-center gap-2 bg-neutral-950 border border-neutral-900 px-4 py-3 rounded-none">
                    <span className="micro-caps mr-2 flex items-center gap-1.5 text-[#E63946]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#E63946] animate-pulse" />
                      Live Signal
                    </span>
                    <div className="flex items-end gap-1 h-6">
                      {visualizerNodes.map((val, idx) => (
                        <div
                          key={idx}
                          className="w-1 rounded-none transition-all duration-100"
                          style={{
                            height: `${val}%`,
                            backgroundColor: activeTeam.primaryColor,
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Empty state */
          <div className="flex-1 flex flex-col items-center justify-center bg-transparent border border-[#F2F2F2]/15 rounded-none min-h-[450px] p-8 text-center">
            <span className="text-4xl mb-4 animate-bounce">🥁</span>
            <h4 className="font-editorial-serif font-bold text-xl text-white mb-2">No Active Chant Forged</h4>
            <p className="text-neutral-400 text-xs max-w-sm leading-relaxed mb-6 font-editorial-serif italic">
              Select your favorite country support and rivals on the left panel, customize the stadium situation, and click **"Forge Passion Chant"** to generate club stadium lyrics with Google AI!
            </p>
            
            <button
              onClick={forgeChant}
              className="px-5 py-3 rounded-none font-mono text-xs tracking-widest uppercase transition-all duration-300 hover:bg-neutral-800 border border-neutral-700 text-white cursor-pointer"
              style={{
                borderColor: activeTeam.primaryColor,
              }}
            >
              Quick Forge Default
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

