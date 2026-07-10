import React, { useState, useEffect } from "react";
import { Shield, Volume2, Flag, Flame, Sparkles, BookOpen, Clock, Trophy, MapPin, Trash2, Globe, Moon, Sun, Eye, Cpu } from "lucide-react";
import { TEAMS, TeamData, SavedChant } from "./types";
import Soundboard from "./components/Soundboard";
import ChantForge from "./components/ChantForge";
import RivalryRoast from "./components/RivalryRoast";
import BannerForge from "./components/BannerForge";
import BharatHub from "./components/BharatHub";
import DiagnosticsSuite from "./components/DiagnosticsSuite";

export default function App() {
  const [activeTeam, setActiveTeam] = useState<TeamData>(TEAMS.argentina);
  const [activeTab, setActiveTab] = useState<"chant" | "roast" | "banner" | "soundboard" | "bharat" | "diagnostics">("chant");
  const [bpm, setBpm] = useState(110);
  const [savedChants, setSavedChants] = useState<SavedChant[]>([]);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [wallpaper, setWallpaper] = useState<"spotlight" | "energy" | "equalizer" | "off">("spotlight");

  // Load saved chants, theme and wallpaper from local stash on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem("fanatic_chants_stash");
      if (stored) {
        setSavedChants(JSON.parse(stored));
      }
      const savedTheme = localStorage.getItem("fanatic_theme");
      if (savedTheme === "light" || savedTheme === "dark") {
        setTheme(savedTheme);
      }
      const savedWallpaper = localStorage.getItem("fanatic_wallpaper");
      if (savedWallpaper) {
        setWallpaper(savedWallpaper as any);
      }
    } catch (e) {
      console.error("Failed to load saved options from stash:", e);
    }
  }, []);

  // Save chant to localStorage
  const handleSaveChant = (newChant: SavedChant) => {
    const updated = [newChant, ...savedChants.filter((c) => c.title !== newChant.title)];
    setSavedChants(updated);
    localStorage.setItem("fanatic_chants_stash", JSON.stringify(updated));
  };

  // Delete saved chant from stash
  const handleDeleteChant = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = savedChants.filter((c) => c.id !== id);
    setSavedChants(updated);
    localStorage.setItem("fanatic_chants_stash", JSON.stringify(updated));
  };

  const handleLoadSavedChant = (chant: SavedChant) => {
    // Find the associated team
    const team = TEAMS[chant.teamId];
    if (team) {
      setActiveTeam(team);
    }
    setActiveTab("chant");
    // Trigger load state inside ChantForge is handled since it listens to activeTeam,
    // but let's make sure our current loaded matches
    // Trigger loaded chant update
  };

  const handleToggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem("fanatic_theme", next);
  };

  const handleCycleWallpaper = () => {
    const modes: Array<"spotlight" | "energy" | "equalizer" | "off"> = ["spotlight", "energy", "equalizer", "off"];
    const currentIdx = modes.indexOf(wallpaper);
    const next = modes[(currentIdx + 1) % modes.length];
    setWallpaper(next);
    localStorage.setItem("fanatic_wallpaper", next);
  };

  return (
    <div className={`min-h-screen font-editorial-sans selection:bg-[#E63946] selection:text-white transition-all duration-500 relative overflow-hidden ${
      theme === "light" ? "bg-[#FAF9F6] text-[#111111]" : "bg-[#0D0D0D] text-[#F2F2F2]"
    }`}>
      
      {/* Dynamic Background Live Wallpapers */}
      {wallpaper === "spotlight" && (
        <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden opacity-35">
          <div className="absolute top-0 left-0 w-[45%] h-[75%] bg-radial from-neutral-600/20 to-transparent blur-3xl animate-spotlight-left"></div>
          <div className="absolute top-0 right-0 w-[45%] h-[75%] bg-radial from-neutral-600/20 to-transparent blur-3xl animate-spotlight-right"></div>
        </div>
      )}
      {wallpaper === "energy" && (
        <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden opacity-25">
          <div className="absolute w-4 h-4 bg-orange-500/20 rounded-full blur-sm animate-particle" style={{ left: "15%", animationDelay: "0s" }}></div>
          <div className="absolute w-6 h-6 bg-red-500/15 rounded-full blur-sm animate-particle" style={{ left: "35%", animationDelay: "3s" }}></div>
          <div className="absolute w-3 h-3 bg-yellow-500/25 rounded-full blur-none animate-particle" style={{ left: "65%", animationDelay: "6s" }}></div>
          <div className="absolute w-5 h-5 bg-emerald-500/15 rounded-full blur-sm animate-particle" style={{ left: "85%", animationDelay: "1.5s" }}></div>
          <div className="absolute w-4 h-4 bg-blue-500/20 rounded-full blur-xs animate-particle" style={{ left: "50%", animationDelay: "4.5s" }}></div>
        </div>
      )}
      {wallpaper === "equalizer" && (
        <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden opacity-10 animate-pulse-grid">
          <div className="w-full h-full" style={{
            backgroundImage: theme === "light" 
              ? "linear-gradient(rgba(0, 0, 0, 0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 0, 0, 0.08) 1px, transparent 1px)"
              : "linear-gradient(rgba(242, 242, 242, 0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(242, 242, 242, 0.08) 1px, transparent 1px)",
            backgroundSize: "40px 40px"
          }}></div>
        </div>
      )}

      {/* Editorial Aesthetic Top Header */}
      <header className={`relative z-10 border-b px-4 py-8 sm:px-6 lg:px-12 transition-all ${
        theme === "light" ? "bg-[#FAF9F6]/80 backdrop-blur-md border-neutral-300 text-neutral-900" : "bg-[#0D0D0D]/80 backdrop-blur-md border-[#F2F2F2]/15 text-white"
      }`}>
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-end justify-between gap-6">
          
          <div className="flex flex-col">
            <span className="micro-caps mb-2 text-[#E63946] font-bold">The Devotion Project // Vol. 04</span>
            <div className="flex items-baseline gap-3">
              <h1 className={`font-editorial-serif text-4xl font-bold tracking-tighter uppercase ${
                theme === "light" ? "text-neutral-900" : "text-white"
              }`}>
                Fanatic
              </h1>
              <span className="font-mono text-xs tracking-widest text-[#E63946] uppercase font-bold">
                World Cup Live
              </span>
            </div>
            <p className="font-editorial-serif italic text-sm text-[#737373] mt-1.5 max-w-md leading-relaxed">
              An AI supporter forge and stadium acoustic loop engine documenting the raw weight of national devotion.
            </p>
          </div>

          {/* Interactive Themes & Wallpaper Controls */}
          <div className="flex flex-wrap items-center gap-2.5 my-2 md:my-0">
            {/* Theme Toggle Button */}
            <button
              onClick={handleToggleTheme}
              className="px-3 py-2 border border-neutral-700 hover:border-neutral-400 bg-white/5 light:bg-neutral-100 light:border-neutral-300 text-neutral-400 light:text-neutral-700 transition-all rounded-sm cursor-pointer flex items-center gap-2"
              title="Toggle Light/Dark Editorial Layout"
            >
              {theme === "dark" ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-yellow-500 fill-current" />
                  <span className="text-[9px] uppercase font-mono tracking-wider font-bold">LIGHT PRINT</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-blue-500 fill-current" />
                  <span className="text-[9px] uppercase font-mono tracking-wider font-bold">DARK CANVAS</span>
                </>
              )}
            </button>

            {/* Live Wallpaper Cycle Button */}
            <button
              onClick={handleCycleWallpaper}
              className="px-3 py-2 border border-neutral-700 hover:border-neutral-400 bg-white/5 light:bg-neutral-100 light:border-neutral-300 text-neutral-400 light:text-neutral-700 transition-all rounded-sm cursor-pointer flex items-center gap-2"
              title="Cycle Stadium Live Wallpapers"
            >
              <Eye className="w-3.5 h-3.5 text-[#E63946]" />
              <span className="text-[9px] uppercase font-mono tracking-wider font-bold">
                WALLPAPER: {wallpaper.toUpperCase()}
              </span>
            </button>
          </div>

          {/* Editorial Column Information */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-8 text-left md:text-right border-t md:border-t-0 border-[#F2F2F2]/10 pt-4 md:pt-0 w-full md:w-auto">
            <div className="flex flex-col">
              <span className="micro-caps mb-1">Current Arena</span>
              <span className={`text-sm font-semibold uppercase tracking-tight ${
                theme === "light" ? "text-neutral-900" : "text-[#F2F2F2]"
              }`}>
                {activeTeam.stadiumName}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="micro-caps mb-1">Matchday Status</span>
              <span className="text-sm font-semibold uppercase text-[#E63946] tracking-tight animate-pulse">
                Live Broadcast
              </span>
            </div>
            <div className="flex flex-col col-span-2 sm:col-span-1">
              <span className="micro-caps mb-1">National Motto</span>
              <span className="text-xs font-editorial-serif italic text-neutral-400 light:text-neutral-600">
                "{activeTeam.iconicSlogan}"
              </span>
            </div>
          </div>

        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-10 sm:px-6 lg:px-12 relative z-10">
        
        {/* Horizontal Supporter Team Selector as clean editorial tabs */}
        <section className="mb-10 relative pb-6 border-b border-[#F2F2F2]/15">
          <div className="flex items-baseline justify-between mb-4">
            <label className="micro-caps flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-[#E63946]"></span>
              Choose Your Devoted Country Support ({Object.keys(TEAMS).length} Nations)
            </label>
            <span className="micro-caps text-[#737373]">
              Dynamic Arena Injector
            </span>
          </div>

          <div className="flex gap-2.5 overflow-x-auto pb-2 pt-1 scrollbar-thin scrollbar-thumb-neutral-800">
            {Object.values(TEAMS).map((team) => {
              const isSelected = activeTeam.id === team.id;
              return (
                <button
                  key={team.id}
                  onClick={() => {
                    setActiveTeam(team);
                  }}
                  className={`flex-shrink-0 px-5 py-3 border text-left flex items-center gap-3.5 transition-all duration-300 cursor-pointer rounded-sm ${
                    isSelected
                      ? "bg-white/5 text-white"
                      : "border-transparent bg-transparent text-neutral-400 hover:text-white"
                  }`}
                  style={{
                    borderColor: isSelected ? team.primaryColor : "transparent",
                    borderLeft: isSelected ? `4px solid ${team.primaryColor}` : undefined,
                  }}
                >
                  <div 
                    className="h-6 w-6 rounded-none font-editorial-sans font-bold flex items-center justify-center text-[10px] border border-white/10"
                    style={{
                      backgroundColor: team.primaryColor,
                      color: team.textColor,
                    }}
                  >
                    {team.name.substring(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <span className="font-editorial-serif font-bold text-sm block leading-tight">{team.name}</span>
                    <span className="text-[10px] uppercase font-mono tracking-widest text-[#737373] font-medium block mt-0.5">{team.nickname}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Modular Workspace Section (Main Features Grid) */}
        <div className="grid grid-cols-1 xl:grid-cols-4 gap-8 items-start">
          
          {/* Navigation Controls Side Rail - Crisp Editorial Box */}
          <div className={`xl:col-span-1 flex flex-col gap-4 p-6 border rounded-none transition-all ${
            theme === "light" ? "bg-white border-neutral-300" : "bg-transparent border-[#F2F2F2]/15"
          }`}>
            <span className="micro-caps block border-b border-[#F2F2F2]/10 pb-2 mb-1">
              Arena Navigation
            </span>

            <div className="flex flex-col gap-1">
              {[
                { id: "chant", label: "🥁 Chant Forge", desc: "Build lyrics & vocalize stanzas", icon: Sparkles, color: "text-[#E63946]" },
                { id: "bharat", label: "🇮🇳 Bharat Hub", desc: "22 Constitutional Languages", icon: Globe, color: "text-amber-500" },
                { id: "roast", label: "🔥 Rivalry Banter", desc: "Sporty roasts and custom burns", icon: Flame, color: "text-orange-500" },
                { id: "banner", label: "🚩 Banner Canvas", desc: "Wave flags & design slogans", icon: Flag, color: "text-emerald-400" },
                { id: "soundboard", label: "🔊 Stadium Soundboard", desc: "Drum loops and arena whistles", icon: Volume2, color: "text-cyan-400" },
                { id: "diagnostics", label: "🛠️ QA Diagnostics", desc: "API Safety & Stress Tests", icon: Cpu, color: "text-neutral-400" },
              ].map((tab) => {
                const Icon = tab.icon;
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`w-full p-3.5 text-left border transition-all duration-300 cursor-pointer rounded-none flex items-center gap-3.5 ${
                      isSelected
                        ? "bg-white/5 text-white font-semibold"
                        : "border-transparent bg-transparent text-neutral-400 hover:text-[#F2F2F2] light:hover:text-neutral-900"
                    }`}
                    style={{
                      borderLeft: isSelected ? `3px solid ${activeTeam.primaryColor}` : "3px solid transparent",
                    }}
                  >
                    <div className={`p-1.5 bg-black/40 border border-[#F2F2F2]/10 rounded-none ${tab.color}`}>
                      <Icon className="w-3.5 h-3.5 fill-current opacity-90" />
                    </div>
                    <div>
                      <span className={`text-xs uppercase tracking-wider font-bold block ${
                        theme === "light" && isSelected ? "text-neutral-900" : ""
                      }`}>{tab.label}</span>
                      <span className="text-[10px] text-neutral-500 font-medium block mt-0.5">{tab.desc}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Local Stash Stored Lists */}
            {savedChants.length > 0 && (
              <div className="mt-4 pt-4 border-t border-[#F2F2F2]/10">
                <div className="flex items-center justify-between mb-3">
                  <span className="micro-caps flex items-center gap-1.5">
                    <BookOpen className="w-3 h-3 text-neutral-500" />
                    Supporter Stash
                  </span>
                  <span className="font-mono text-[9px] uppercase bg-white/5 px-2 py-0.5 rounded-none text-neutral-400 border border-white/5">
                    {savedChants.length} Saved
                  </span>
                </div>
                <div className="flex flex-col gap-2 max-h-48 overflow-y-auto">
                  {savedChants.map((chant) => (
                    <div
                      key={chant.id}
                      onClick={() => handleLoadSavedChant(chant)}
                      className="group/item p-3 rounded-none bg-black/20 hover:bg-white/5 border border-[#F2F2F2]/10 transition-all cursor-pointer flex items-center justify-between"
                    >
                      <div className="truncate pr-1">
                        <span className="text-[11px] font-bold text-white light:text-neutral-900 block truncate">
                          {chant.title}
                        </span>
                        <span className="text-[9px] font-mono uppercase tracking-widest text-neutral-500 block truncate mt-0.5">
                          {TEAMS[chant.teamId]?.name || "Bharat"} · {chant.vibe}
                        </span>
                      </div>
                      <button
                        onClick={(e) => handleDeleteChant(chant.id, e)}
                        className="p-1 rounded-none opacity-0 group-hover/item:opacity-100 hover:bg-[#E63946]/20 text-neutral-500 hover:text-[#E63946] transition-all cursor-pointer"
                        title="Remove chant from stash"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Dynamic Content Workspace Area */}
          <div className="xl:col-span-3">
            {activeTab === "chant" && (
              <ChantForge
                activeTeam={activeTeam}
                onSaveChant={handleSaveChant}
                savedChants={savedChants}
                onLoadSavedChant={handleLoadSavedChant}
              />
            )}

            {activeTab === "bharat" && (
              <BharatHub
                onSaveChant={handleSaveChant}
                savedChants={savedChants}
              />
            )}

            {activeTab === "roast" && (
              <RivalryRoast activeTeam={activeTeam} />
            )}

            {activeTab === "banner" && (
              <BannerForge activeTeam={activeTeam} />
            )}

            {activeTab === "soundboard" && (
              <Soundboard
                activeTeam={activeTeam}
                bpm={bpm}
                setBpm={setBpm}
              />
            )}

            {activeTab === "diagnostics" && (
              <DiagnosticsSuite />
            )}
          </div>

        </div>
      </main>

      {/* Immersive Stadium Footer - Clean Editorial Column Footer */}
      <footer className="border-t border-[#F2F2F2]/15 bg-transparent mt-24 py-12 px-4 sm:px-6 lg:px-12">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6 text-xs text-neutral-500">
          <div className="flex flex-wrap gap-6 justify-center md:justify-start">
            <span className="micro-caps">Built on Passion</span>
            <span className="micro-caps">Google AI Powered</span>
            <span className="micro-caps">Devotion Index Qatar 2026</span>
          </div>
          <div className="text-[10px] uppercase opacity-40 tracking-[0.25em] font-mono text-center md:text-right">
            End of Transmission — © 2026 VITA MUNDI / FANATIC
          </div>
        </div>
      </footer>
    </div>
  );
}
