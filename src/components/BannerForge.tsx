import { useState, useEffect } from "react";
import { Flag, Sparkles, RefreshCw, Layers, Sliders, Type, HelpCircle } from "lucide-react";
import { TeamData, SloganItem, TEAMS } from "../types";

interface BannerForgeProps {
  activeTeam: TeamData;
}

const PRESET_STYLES = [
  { id: "classic", label: "🔰 Club Classic Stripes", desc: "Traditional bold club identity stripes" },
  { id: "graffiti", label: "🎨 Spray Paint Graffiti", desc: "Edgy, rebellious, street-art texture" },
  { id: "retro", label: "👑 Golden Era Retro", desc: "Vintage serif fonts with gold trim accents" },
];

export default function BannerForge({ activeTeam }: BannerForgeProps) {
  const [bannerText, setBannerText] = useState("");
  const [activeStyle, setActiveStyle] = useState("classic");
  const [isWavingActive, setIsWavingActive] = useState(true);
  const [isLoadingSlogans, setIsLoadingSlogans] = useState(false);
  const [aiSlogans, setAiSlogans] = useState<SloganItem[]>([]);
  const [selectedRivalId, setSelectedRivalId] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Reset text on team change
  useEffect(() => {
    setBannerText(activeTeam.iconicSlogan);
    setAiSlogans([]);
    setError(null);
    if (activeTeam.rivals.length > 0) {
      setSelectedRivalId(activeTeam.rivals[0]);
    } else {
      setSelectedRivalId("");
    }
  }, [activeTeam]);

  const generateSlogans = async () => {
    setIsLoadingSlogans(true);
    setAiSlogans([]);
    setError(null);

    const rivalName = selectedRivalId ? TEAMS[selectedRivalId]?.name : "";
    const styleLabel = PRESET_STYLES.find((s) => s.id === activeStyle)?.label || "Classic";

    try {
      const res = await fetch("/api/banner/slogans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          team: activeTeam.name,
          rival: rivalName,
          style: styleLabel,
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to generate slogans");
      }

      const { slogans } = await res.json();
      setAiSlogans(slogans);
    } catch (err: any) {
      setError(err.message || "Failed to generate slogans. Please try again.");
    } finally {
      setIsLoadingSlogans(false);
    }
  };

  // Get flag background styling depending on theme style
  const getFlagBackground = () => {
    const primary = activeTeam.primaryColor;
    const secondary = activeTeam.secondaryColor;
    const accent = activeTeam.accentColor;

    if (activeStyle === "classic") {
      // Bold stripes layout
      return {
        background: `linear-gradient(90deg, ${primary} 0%, ${primary} 30%, ${secondary} 30%, ${secondary} 70%, ${primary} 70%, ${primary} 100%)`,
        borderColor: accent,
      };
    } else if (activeStyle === "graffiti") {
      // Grungy graffiti spray style
      return {
        background: `radial-gradient(circle at 30% 20%, ${primary} 0%, #111111 60%), radial-gradient(circle at 80% 80%, ${secondary}10 0%, #111111 50%)`,
        borderColor: primary,
      };
    } else {
      // Retro style golden borders
      return {
        background: `radial-gradient(ellipse at center, ${primary} 0%, ${primary} 50%, ${secondary}90 100%)`,
        borderColor: "#D4AF37", // vintage gold border
        borderWidth: "8px",
      };
    }
  };

  // Get text styling inside banner
  const getTextStyle = () => {
    if (activeStyle === "graffiti") {
      return {
        fontFamily: "monospace, Courier",
        color: "#FFFFFF",
        textShadow: `0 0 10px ${activeTeam.primaryColor}, 0 0 20px ${activeTeam.primaryColor}, 0 0 30px ${activeTeam.accentColor}`,
        letterSpacing: "4px",
      };
    } else if (activeStyle === "retro") {
      return {
        fontFamily: "Georgia, serif",
        color: "#F6B40E", // Deep Gold
        textShadow: "2px 2px 0px #000000, 4px 4px 0px rgba(0,0,0,0.2)",
        textTransform: "uppercase" as const,
        letterSpacing: "2px",
      };
    } else {
      // Classic Club
      return {
        fontFamily: "sans-serif",
        color: activeTeam.textColor === "#111111" ? "#111111" : "#FFFFFF",
        textShadow: `1px 1px 0px ${activeTeam.accentColor}, 2px 2px 4px rgba(0,0,0,0.5)`,
        letterSpacing: "1px",
      };
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 bg-transparent p-6 border border-[#F2F2F2]/15 rounded-none">
      
      {/* Banner Configuration Controls (Left Col) */}
      <div className="xl:col-span-5 flex flex-col gap-6 border-r border-[#F2F2F2]/15 pr-0 xl:pr-8">
        <div>
          <span className="micro-caps block mb-1">Visualizer Engine</span>
          <h3 className="font-editorial-serif font-bold text-xl text-white">Supporter Banner Forge</h3>
          <p className="text-neutral-400 text-xs mt-1.5 leading-relaxed font-editorial-serif italic">
            Design dynamic supporter flags and arena banners waving in the wind. Enter your custom text or let Gemini forge legendary club slogans for you!
          </p>
        </div>

        {/* Banner text input */}
        <div>
          <label className="micro-caps block mb-2 flex items-center gap-1">
            <Type className="w-3 h-3 text-red-500" />
            Customize Banner Text
          </label>
          <input
            type="text"
            value={bannerText}
            onChange={(e) => setBannerText(e.target.value)}
            placeholder="Type custom supporter text..."
            maxLength={35}
            className="w-full bg-neutral-900 border border-neutral-800 text-xs text-neutral-300 px-4 py-3 rounded-none focus:outline-none focus:border-neutral-600 placeholder-neutral-600 font-mono"
          />
          <span className="text-[10px] text-neutral-500 mt-1.5 block text-right font-mono">
            {bannerText.length}/35 characters
          </span>
        </div>

        {/* Style presets */}
        <div>
          <label className="micro-caps block mb-2 flex items-center gap-1">
            <Layers className="w-3 h-3 text-red-500" />
            Design Theme Style
          </label>
          <div className="flex flex-col gap-1.5">
            {PRESET_STYLES.map((style) => (
              <button
                key={style.id}
                onClick={() => setActiveStyle(style.id)}
                className={`p-3 rounded-none text-left border text-xs flex items-center justify-between transition-all duration-300 cursor-pointer ${
                  activeStyle === style.id
                    ? "bg-white/5 border-neutral-700 text-white"
                    : "border-neutral-900 bg-transparent text-neutral-400 hover:border-neutral-800 hover:text-white"
                }`}
                style={{
                  borderLeft: activeStyle === style.id ? `3px solid ${activeTeam.primaryColor}` : undefined,
                }}
              >
                <div>
                  <span className="font-bold block uppercase tracking-wide text-[10px]">{style.label}</span>
                  <span className="text-[9px] text-[#737373] font-editorial-serif italic mt-0.5 block">{style.desc}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Slogan Generator Target & Trigger */}
        <div className="border-t border-[#F2F2F2]/15 pt-5">
          <div className="flex items-center justify-between mb-3">
            <label className="micro-caps flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#E63946]" />
              AI Club Slogan Generator
            </label>
            {activeTeam.rivals.length > 0 && (
              <select
                value={selectedRivalId}
                onChange={(e) => setSelectedRivalId(e.target.value)}
                className="bg-neutral-900 text-neutral-400 text-[10px] border border-neutral-800 rounded-none px-2.5 py-1 focus:outline-none font-mono"
              >
                <option value="">No Rival</option>
                {activeTeam.rivals.map((rId) => (
                  <option key={rId} value={rId}>
                    vs {TEAMS[rId]?.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Error Display */}
          {error && (
            <div className="text-[#E63946] text-xs bg-red-950/10 border border-red-900/40 p-3 rounded-none flex items-start gap-2 font-mono mb-3">
              <span>⚠️</span>
              <span className="flex-1 leading-normal">{error}</span>
            </div>
          )}

          <button
            onClick={generateSlogans}
            disabled={isLoadingSlogans}
            className="w-full py-3 rounded-none border border-dashed border-neutral-800 bg-transparent hover:bg-white/5 hover:border-neutral-600 transition-all text-xs font-mono tracking-wide uppercase text-neutral-300 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            {isLoadingSlogans ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                Forging Slogans...
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 text-[#E63946]" />
                Forge AI Mottos
              </>
            )}
          </button>

          {/* Slogan selection options */}
          {aiSlogans.length > 0 && (
            <div className="flex flex-col gap-1.5 mt-3 max-h-48 overflow-y-auto pr-1">
              {aiSlogans.map((slogan, idx) => (
                <button
                  key={idx}
                  onClick={() => setBannerText(slogan.text)}
                  className="w-full text-left p-3 rounded-none border border-neutral-900 bg-neutral-950 hover:bg-neutral-900 text-xs transition-all flex flex-col justify-between cursor-pointer hover:border-neutral-800"
                >
                  <span className="font-bold text-white block uppercase tracking-wide text-[10px]">"{slogan.text}"</span>
                  <span className="text-[9px] text-[#737373] leading-relaxed mt-1 font-editorial-serif italic">{slogan.explanation}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Waving toggle and wind speeds */}
        <div className="flex items-center justify-between border-t border-[#F2F2F2]/15 pt-5 mt-1">
          <span className="micro-caps flex items-center gap-1">
            <Sliders className="w-3 h-3 text-[#E63946]" />
            Wind Simulation
          </span>
          <button
            onClick={() => setIsWavingActive(!isWavingActive)}
            className={`px-3 py-1.5 rounded-none text-[10px] font-mono tracking-widest uppercase transition-all duration-300 cursor-pointer ${
              isWavingActive ? "bg-[#E63946]/10 border border-[#E63946] text-[#E63946]" : "bg-neutral-900 border border-neutral-850 text-neutral-500"
            }`}
          >
            {isWavingActive ? "🍃 Gale Wind" : "🛑 Calm Air"}
          </button>
        </div>
      </div>

      {/* Banner Sandbox Canvas (Right Col) */}
      <div className="xl:col-span-7 flex flex-col items-center justify-center min-h-[400px] relative overflow-hidden bg-transparent p-4">
        
        {/* Flag Pole and dynamic Flag container */}
        <div className="w-full max-w-lg flex flex-col items-center relative py-6">
          
          {/* Mast top golden sphere */}
          <div className="w-4 h-4 bg-yellow-500 rounded-none border border-yellow-300 shadow shadow-yellow-600/50 relative z-10 -mb-1" />
          
          {/* Stadium fence/mast pole */}
          <div className="w-1.5 h-72 bg-gradient-to-r from-neutral-600 via-neutral-400 to-neutral-700 absolute left-4 top-4 rounded-none" />

          {/* The Flag Waving Canvas */}
          <div 
            className="w-full ml-4 min-h-[220px] rounded-none border-4 flex flex-col justify-center items-center p-6 relative overflow-hidden transition-all duration-700"
            style={{
              ...getFlagBackground(),
              // Flag wave css animation classes
              animation: isWavingActive ? "flagwave 4s ease-in-out infinite" : "none",
              transformOrigin: "left center",
              boxShadow: "5px 15px 40px -10px rgba(0,0,0,0.6), inset 0 0 20px rgba(0,0,0,0.25)",
            }}
          >
            {/* dynamic overlay wave folds using moving linear gradients */}
            {isWavingActive && (
              <div 
                className="absolute inset-0 pointer-events-none opacity-20 mix-blend-overlay"
                style={{
                  background: "linear-gradient(45deg, rgba(0,0,0,0.6) 0%, rgba(255,255,255,0.4) 25%, rgba(0,0,0,0.6) 50%, rgba(255,255,255,0.4) 75%, rgba(0,0,0,0.6) 100%)",
                  backgroundSize: "400% 100%",
                  animation: "wavefold 3.5s linear infinite",
                }}
              />
            )}

            {/* Banner logo/shield based on selected style */}
            <div className="mb-4 text-center select-none">
              {activeStyle === "classic" && (
                <div className="h-14 w-14 rounded-none border-2 border-white/80 bg-white/10 backdrop-blur-sm shadow flex items-center justify-center font-bold text-xl uppercase font-mono"
                     style={{ color: activeTeam.primaryColor }}>
                  {activeTeam.name.substring(0, 3)}
                </div>
              )}
              {activeStyle === "graffiti" && (
                <div className="text-3xl font-bold font-mono tracking-widest text-emerald-400 animate-pulse">
                  ☣️
                </div>
              )}
              {activeStyle === "retro" && (
                <div className="h-16 w-12 border-2 border-yellow-500 rounded-none bg-amber-950/20 shadow flex items-center justify-center font-serif text-lg font-bold text-yellow-500">
                  🛡️
                </div>
              )}
            </div>

            {/* Custom Slogan Text */}
            <div className="w-full text-center relative z-10 px-4">
              <h1 
                className="text-2xl md:text-3xl font-bold uppercase select-none text-center leading-snug tracking-wide max-w-sm mx-auto whitespace-pre-line transition-all duration-300"
                style={getTextStyle()}
              >
                {bannerText || activeTeam.nickname}
              </h1>
            </div>

            {/* Decorative gold fringes at the flag border in retro mode */}
            {activeStyle === "retro" && (
              <div className="absolute right-0 top-0 bottom-0 w-1 bg-yellow-500 flex flex-col justify-between py-1">
                {Array(8).fill(0).map((_, i) => (
                  <div key={i} className="h-2 w-1.5 bg-yellow-400 rounded-none" />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Flag shadow and wind indicator */}
        <div className="w-full max-w-lg mt-2 flex items-center justify-between text-[10px] font-mono text-neutral-500 px-6">
          <span>📍 {activeTeam.stadiumName.toUpperCase()} MAST</span>
          {isWavingActive && (
            <span className="flex items-center gap-1 animate-pulse">
              🌬️ WIND COMPRESSION ACTIVE
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

