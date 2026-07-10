import { useState, useEffect, useRef } from "react";
import { Play, Square, Volume2, Music, Zap, Flame, RefreshCw } from "lucide-react";
import { TeamData } from "../types";

interface SoundboardProps {
  activeTeam: TeamData;
  bpm: number;
  setBpm: (bpm: number) => void;
}

interface RhythmPattern {
  name: string;
  grid: ("drum" | "clap" | null)[];
}

const PATTERNS: RhythmPattern[] = [
  {
    name: "Classic Stomp-Clap",
    grid: ["drum", "drum", "clap", null, "drum", "drum", "clap", null],
  },
  {
    name: "Thunderclap March",
    grid: ["drum", null, "clap", null, "drum", null, "clap", null],
  },
  {
    name: "Samba Bounce",
    grid: ["drum", "clap", null, "drum", "clap", "drum", null, "clap"],
  },
  {
    name: "Aggressive Anthem Charge",
    grid: ["drum", "drum", "drum", null, "clap", "clap", "clap", null],
  },
];

export default function Soundboard({ activeTeam, bpm, setBpm }: SoundboardProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [activePatternIdx, setActivePatternIdx] = useState(0);
  const [currentStep, setCurrentStep] = useState<number | null>(null);
  const [volume, setVolume] = useState(0.8);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const sequenceTimerRef = useRef<number | null>(null);
  const nextNoteTimeRef = useRef(0.0);
  const stepIdxRef = useRef(0);
  const volumeNodeRef = useRef<GainNode | null>(null);

  const activePattern = PATTERNS[activePatternIdx];

  // Initialize Audio Context lazily
  const getAudioContext = (): AudioContext => {
    if (!audioCtxRef.current) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      audioCtxRef.current = new AudioContextClass();
    }
    if (audioCtxRef.current.state === "suspended") {
      audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  };

  // Synchronize gain node volume when slider changes
  useEffect(() => {
    if (volumeNodeRef.current && audioCtxRef.current) {
      volumeNodeRef.current.gain.setValueAtTime(volume, audioCtxRef.current.currentTime);
    }
  }, [volume]);

  // Synthesis Helper: Booming Stadium Bass Drum
  const playDrum = (ctx: AudioContext, destination: AudioNode, time: number) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(destination);

    // Dynamic pitch drop (exponential sweep) to simulate a huge drum skin
    osc.frequency.setValueAtTime(120, time);
    osc.frequency.exponentialRampToValueAtTime(30, time + 0.35);

    // Booming envelope
    gain.gain.setValueAtTime(1.5, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.4);

    osc.start(time);
    osc.stop(time + 0.45);
  };

  // Synthesis Helper: Realistic Multi-Impact Stadium Handclap
  const playClap = (ctx: AudioContext, destination: AudioNode, time: number) => {
    // Generate white noise buffer
    const bufferSize = ctx.sampleRate * 0.25; // 0.25 seconds
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = buffer;

    // Filter white noise around typical clap frequencies
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1000;
    filter.Q.value = 3.0;

    const gain = ctx.createGain();

    noiseSource.connect(filter);
    filter.connect(gain);
    gain.connect(destination);

    // Multiple decay peaks simulate hundreds of supporters clapping slightly out of sync
    const duration = 0.18;
    gain.gain.setValueAtTime(0.0, time);
    
    // Clap spike 1
    gain.gain.linearRampToValueAtTime(0.8, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.1, time + 0.03);

    // Clap spike 2
    gain.gain.linearRampToValueAtTime(0.7, time + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.15, time + 0.06);

    // Main collective clap spike
    gain.gain.linearRampToValueAtTime(1.0, time + 0.07);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    noiseSource.start(time);
    noiseSource.stop(time + duration + 0.02);
  };

  // Synthesis Helper: Supporter Airhorn
  const playAirhorn = (ctx: AudioContext, destination: AudioNode, time: number) => {
    // Airhorns are composed of rich, buzzing, closely-spaced frequencies with minor wobbles
    const frequencies = [220, 222, 440, 443, 660, 880];
    const oscillators: OscillatorNode[] = [];
    const mainGain = ctx.createGain();

    mainGain.connect(destination);
    mainGain.gain.setValueAtTime(0.0, time);
    mainGain.gain.linearRampToValueAtTime(0.7, time + 0.05); // quick fade in
    mainGain.gain.setValueAtTime(0.7, time + 0.7);
    mainGain.gain.exponentialRampToValueAtTime(0.001, time + 0.95); // fade out

    frequencies.forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, time);

      // Add a vibrato LFO
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 35; // Fast buzzing vibration
      lfoGain.gain.value = 8; // pitch drift depth

      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      
      osc.connect(mainGain);
      
      lfo.start(time);
      osc.start(time);
      
      lfo.stop(time + 1.0);
      osc.stop(time + 1.0);
    });
  };

  // Synthesis Helper: Referee Whistle
  const playWhistle = (ctx: AudioContext, destination: AudioNode, time: number) => {
    // Referee whistle uses two high-pitched frequencies creating a beating frequency effect
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = "sine";
    osc2.type = "sine";
    osc1.frequency.setValueAtTime(2200, time);
    osc2.frequency.setValueAtTime(2218, time); // Slightly offset for acoustic "beating" ring

    // LFO to create the rapid fluttering breath inside the whistle pea
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 18; // Flutter frequency
    lfoGain.gain.value = 35; // Flutter amplitude

    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);
    lfoGain.connect(osc2.frequency);

    gain.connect(destination);
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(0.6, time + 0.02);
    gain.gain.setValueAtTime(0.6, time + 0.4);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.5);

    osc1.connect(gain);
    osc2.connect(gain);

    lfo.start(time);
    osc1.start(time);
    osc2.start(time);

    lfo.stop(time + 0.55);
    osc1.stop(time + 0.55);
    osc2.stop(time + 0.55);
  };

  // Manual Trigger Wrappers (Safe for immediate playback)
  const triggerManualSound = (soundType: "drum" | "clap" | "horn" | "whistle") => {
    try {
      const ctx = getAudioContext();
      
      // Independent quick-play destination to avoid master gain scheduler
      const quickVolume = ctx.createGain();
      quickVolume.gain.setValueAtTime(volume * 0.9, ctx.currentTime);
      quickVolume.connect(ctx.destination);

      if (soundType === "drum") {
        playDrum(ctx, quickVolume, ctx.currentTime);
      } else if (soundType === "clap") {
        playClap(ctx, quickVolume, ctx.currentTime);
      } else if (soundType === "horn") {
        playAirhorn(ctx, quickVolume, ctx.currentTime);
      } else if (soundType === "whistle") {
        playWhistle(ctx, quickVolume, ctx.currentTime);
      }
    } catch (e) {
      console.error("Audio trigger failed:", e);
    }
  };

  // Scheduler Clock: Web Audio precise scheduling loop
  const scheduleNextNote = () => {
    if (!audioCtxRef.current || !volumeNodeRef.current) return;

    const secondsPerBeat = 60.0 / bpm;
    // Each step in grid of 8 is a sixteenth note (quarter of a beat) or an eighth note (half a beat)
    // Let's schedule steps as eighth notes: 2 steps per beat
    const stepDuration = secondsPerBeat / 2;

    while (nextNoteTimeRef.current < audioCtxRef.current.currentTime + 0.1) {
      const time = nextNoteTimeRef.current;
      const stepIdx = stepIdxRef.current;
      const sound = activePattern.grid[stepIdx];

      // Schedule sound in advance
      if (sound === "drum") {
        playDrum(audioCtxRef.current, volumeNodeRef.current, time);
      } else if (sound === "clap") {
        playClap(audioCtxRef.current, volumeNodeRef.current, time);
      }

      // Visual state update synced close to the schedule
      const delayMs = Math.max(0, (time - audioCtxRef.current.currentTime) * 1000);
      const currentStepToSet = stepIdx;
      setTimeout(() => {
        if (isPlaying) {
          setCurrentStep(currentStepToSet);
        }
      }, delayMs);

      // Advance clock
      nextNoteTimeRef.current += stepDuration;
      stepIdxRef.current = (stepIdx + 1) % activePattern.grid.length;
    }
  };

  // Sequencer loop hook
  useEffect(() => {
    if (isPlaying) {
      const ctx = getAudioContext();
      
      // Master volume node for sequencer
      const masterNode = ctx.createGain();
      masterNode.gain.setValueAtTime(volume, ctx.currentTime);
      masterNode.connect(ctx.destination);
      volumeNodeRef.current = masterNode;

      nextNoteTimeRef.current = ctx.currentTime + 0.05;
      stepIdxRef.current = 0;

      const runScheduler = () => {
        scheduleNextNote();
        sequenceTimerRef.current = window.setTimeout(runScheduler, 25);
      };
      runScheduler();
    } else {
      if (sequenceTimerRef.current) {
        clearTimeout(sequenceTimerRef.current);
        sequenceTimerRef.current = null;
      }
      setCurrentStep(null);
    }

    return () => {
      if (sequenceTimerRef.current) {
        clearTimeout(sequenceTimerRef.current);
      }
    };
  }, [isPlaying, activePatternIdx, bpm]);

  const toggleSequence = () => {
    try {
      getAudioContext();
      setIsPlaying(!isPlaying);
    } catch (e) {
      alert("Audio features are blocked by browser. Please interact with the page first.");
    }
  };

  return (
    <div 
      className="rounded-none border border-[#F2F2F2]/15 bg-transparent p-6 shadow-none transition-all duration-300 relative overflow-hidden"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 border-b border-[#F2F2F2]/15 pb-5">
        <div>
          <span className="micro-caps block mb-1">Rhythm Synthesis</span>
          <h3 className="font-editorial-serif font-bold text-xl text-white tracking-wide">Stadium Soundboard & Loops</h3>
          <p className="text-neutral-400 text-xs mt-1.5 leading-relaxed font-editorial-serif italic">
            Synthesize authentic crowd patterns and trigger acoustic stadium sound effects to foster atmosphere.
          </p>
        </div>

        {/* Master Sequencer Play/Stop */}
        <button
          onClick={toggleSequence}
          id="stadium-sequencer-toggle"
          className="flex items-center gap-2 px-5 py-3 rounded-none font-mono text-xs tracking-widest uppercase transition-all duration-300 cursor-pointer self-start md:self-auto bg-[#E63946] text-white hover:bg-red-700"
        >
          {isPlaying ? (
            <>
              <Square className="w-3.5 h-3.5 fill-current" />
              Stop Beat Loop
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              Start Beat Loop
            </>
          )}
        </button>
      </div>

      {/* Rhythm Loops Selection */}
      <div className="mb-6">
        <label className="micro-caps block mb-3.5 flex items-center gap-1.5">
          <Music className="w-3.5 h-3.5 text-red-500" />
          Select Crowd Drum Loop
        </label>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {PATTERNS.map((pattern, idx) => (
            <button
              key={pattern.name}
              onClick={() => setActivePatternIdx(idx)}
              className={`px-3 py-2 rounded-none text-left border text-xs font-mono uppercase tracking-wide transition-all duration-300 cursor-pointer flex flex-col justify-between h-20 ${
                activePatternIdx === idx
                  ? "border-neutral-500 bg-white/5 text-white"
                  : "border-neutral-900 bg-transparent text-neutral-400 hover:border-neutral-800 hover:text-white"
              }`}
              style={{
                borderLeft: activePatternIdx === idx ? `3px solid ${activeTeam.primaryColor}` : undefined,
              }}
            >
              <span className="font-bold text-[10px] tracking-tight leading-tight">{pattern.name}</span>
              <div className="flex gap-1 mt-1.5">
                {pattern.grid.map((step, sIdx) => (
                  <span
                    key={sIdx}
                    className={`h-1.5 w-1.5 rounded-none ${
                      step === "drum"
                        ? "bg-amber-500"
                        : step === "clap"
                        ? "bg-cyan-500"
                        : "bg-neutral-800"
                    }`}
                  />
                ))}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Grid Sequencer Visualizer */}
      {isPlaying && (
        <div className="mb-6 bg-neutral-950 border border-neutral-900 p-4 rounded-none">
          <div className="flex items-center justify-between mb-3">
            <span className="micro-caps">
              Active Beat Matrix
            </span>
            <div className="flex items-center gap-3 font-mono text-[9px] uppercase tracking-wider">
              <span className="flex items-center gap-1 text-amber-500">
                <span className="h-1.5 w-1.5 rounded-none bg-amber-500" /> Drum
              </span>
              <span className="flex items-center gap-1 text-cyan-400">
                <span className="h-1.5 w-1.5 rounded-none bg-cyan-400" /> Clap
              </span>
            </div>
          </div>
          <div className="grid grid-cols-8 gap-1.5">
            {activePattern.grid.map((step, sIdx) => {
              const isActive = currentStep === sIdx;
              let stepBg = "bg-neutral-900";
              if (step === "drum") stepBg = isActive ? "bg-amber-400 scale-105" : "bg-amber-950/20 border border-amber-900/30";
              if (step === "clap") stepBg = isActive ? "bg-cyan-400 scale-105" : "bg-cyan-950/20 border border-cyan-900/30";
              
              return (
                <div
                  key={sIdx}
                  className={`h-12 rounded-none flex flex-col items-center justify-center transition-all duration-100 ${stepBg} ${
                    isActive && !step ? "bg-neutral-800 border-neutral-700 scale-105" : ""
                  }`}
                >
                  <span className={`text-[9px] font-mono ${isActive ? "text-black font-bold" : "text-neutral-500"}`}>
                    {sIdx + 1}
                  </span>
                  {isActive && (
                    <span 
                      className="absolute -bottom-1 h-1 w-4 rounded-none animate-ping"
                      style={{ backgroundColor: activeTeam.primaryColor }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Soundboard Controllers (Volume & BPM) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6 bg-neutral-950 p-4 border border-neutral-900 rounded-none">
        {/* BPM Slider */}
        <div className="flex flex-col justify-center">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="micro-caps flex items-center gap-1">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: isPlaying ? "4s" : "0s" }} />
              Tempo Speed (BPM)
            </span>
            <span className="font-mono text-white text-xs bg-neutral-900 border border-neutral-850 px-2.5 py-1 rounded-none font-bold">
              {bpm} BPM
            </span>
          </div>
          <input
            type="range"
            min="70"
            max="160"
            value={bpm}
            onChange={(e) => setBpm(Number(e.target.value))}
            className="w-full accent-red-500 bg-neutral-800 h-1 rounded-none appearance-none cursor-pointer"
          />
        </div>

        {/* Master Volume */}
        <div className="flex flex-col justify-center">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="micro-caps flex items-center gap-1">
              <Volume2 className="w-3.5 h-3.5" />
              Synthesizer Volume
            </span>
            <span className="font-mono text-white text-xs bg-neutral-900 border border-neutral-850 px-2.5 py-1 rounded-none font-bold">
              {Math.round(volume * 100)}%
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="w-full accent-red-500 bg-neutral-800 h-1 rounded-none appearance-none cursor-pointer"
          />
        </div>
      </div>

      {/* Manual Stadium Sound Effects */}
      <div>
        <label className="micro-caps block mb-3.5 flex items-center gap-1.5">
          <Flame className="w-3.5 h-3.5 text-red-500" />
          Arena Noise Soundboard
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <button
            onClick={() => triggerManualSound("drum")}
            className="flex flex-col items-center justify-center p-4 border border-neutral-900 bg-neutral-950 hover:bg-neutral-900 hover:border-neutral-700 rounded-none transition-all duration-300 cursor-pointer group"
          >
            <span className="text-2xl mb-1 group-hover:scale-110 transition-transform duration-300">🥁</span>
            <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-300 font-bold">Mega Drum</span>
            <span className="text-[9px] text-[#737373] font-editorial-serif italic mt-0.5">Stadium Kick</span>
          </button>

          <button
            onClick={() => triggerManualSound("clap")}
            className="flex flex-col items-center justify-center p-4 border border-neutral-900 bg-neutral-950 hover:bg-neutral-900 hover:border-neutral-700 rounded-none transition-all duration-300 cursor-pointer group"
          >
            <span className="text-2xl mb-1 group-hover:scale-110 transition-transform duration-300">👏</span>
            <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-300 font-bold">Mass Clap</span>
            <span className="text-[9px] text-[#737373] font-editorial-serif italic mt-0.5">Supporter Wave</span>
          </button>

          <button
            onClick={() => triggerManualSound("horn")}
            className="flex flex-col items-center justify-center p-4 border border-neutral-900 bg-neutral-950 hover:bg-neutral-900 hover:border-neutral-700 rounded-none transition-all duration-300 cursor-pointer group"
          >
            <span className="text-2xl mb-1 group-hover:scale-110 transition-transform duration-300">📯</span>
            <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-300 font-bold">Airhorn</span>
            <span className="text-[9px] text-[#737373] font-editorial-serif italic mt-0.5">Banter Buzz</span>
          </button>

          <button
            onClick={() => triggerManualSound("whistle")}
            className="flex flex-col items-center justify-center p-4 border border-neutral-900 bg-neutral-950 hover:bg-neutral-900 hover:border-neutral-700 rounded-none transition-all duration-300 cursor-pointer group"
          >
            <span className="text-2xl mb-1 group-hover:scale-110 transition-transform duration-300">🔊</span>
            <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-300 font-bold">Referee</span>
            <span className="text-[9px] text-[#737373] font-editorial-serif italic mt-0.5">Brass Whistle</span>
          </button>
        </div>
      </div>
    </div>
  );
}
