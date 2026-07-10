import { useState, useEffect } from "react";
import { Flame, ShieldAlert, Award, MessageSquare, Copy, Check, RefreshCw, Zap } from "lucide-react";
import { TeamData, RoastResult, TEAMS } from "../types";

interface RivalryRoastProps {
  activeTeam: TeamData;
}

const PRESET_TOPICS = [
  { id: "trophy", label: "🏆 Empty Trophy Cabinet", desc: "Long-standing drought and cabinet dust" },
  { id: "diving", label: "🎭 Diving & Drama", desc: "Forwards flying at the slightest breeze" },
  { id: "penalty", label: "⚽ Over-The-Bar Penalties", desc: "Skying crucial kicks into outer orbit" },
  { id: "tactics", label: "📋 Overthinking Managers", desc: "Manager's bizarre 3-1-6 late game formations" },
  { id: "defense", label: "🚧 Defense Made of Cheese", desc: "Open gates and goalkeeping blunders" },
];

export default function RivalryRoast({ activeTeam }: RivalryRoastProps) {
  const [rivalId, setRivalId] = useState("");
  const [topicId, setTopicId] = useState("trophy");
  const [customTopic, setCustomTopic] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [roast, setRoast] = useState<RoastResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [burnLevel, setBurnLevel] = useState(3); // 1-5 random dynamic rating
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setRoast(null);
    setCustomTopic("");
    setError(null);
    // Default rival
    if (activeTeam.rivals.length > 0) {
      setRivalId(activeTeam.rivals[0]);
    } else {
      setRivalId("");
    }
  }, [activeTeam]);

  const generateRoast = async () => {
    if (!rivalId) {
      setError("Please select a rival team first.");
      return;
    }

    setIsLoading(true);
    setRoast(null);
    setError(null);

    const rivalName = TEAMS[rivalId]?.name;
    const selectedTopicText = customTopic.trim() 
      ? customTopic.trim()
      : PRESET_TOPICS.find((t) => t.id === topicId)?.label || "overall performance";

    try {
      const res = await fetch("/api/rivalry/roast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          team: activeTeam.name,
          rival: rivalName,
          topic: selectedTopicText,
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to generate roast");
      }

      const data: RoastResult = await res.json();
      setRoast(data);
      // Randomly assign a burn heat level 3 to 5
      setBurnLevel(Math.floor(Math.random() * 3) + 3);
    } catch (err: any) {
      setError(err.message || "Failed to generate roast. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 bg-transparent p-6 border border-[#F2F2F2]/15 rounded-none">
      
      {/* Roast Config (Left Col) */}
      <div className="lg:col-span-5 flex flex-col gap-6 border-r border-[#F2F2F2]/15 pr-0 lg:pr-8">
        <div>
          <span className="micro-caps block mb-1">Banter Generator</span>
          <h3 className="font-editorial-serif font-bold text-xl text-white">Rivalry Roast Room</h3>
          <p className="text-neutral-400 text-xs mt-1.5 leading-relaxed font-editorial-serif italic">
            Sharp, literary, and sporty roasts targeting traditional rivals. Documented stadium passion formulated for high-integrity supporter banter.
          </p>
        </div>

        {/* Rival Selector */}
        {activeTeam.rivals.length > 0 ? (
          <div>
            <label className="micro-caps block mb-2.5">
              Select Target Rival
            </label>
            <div className="grid grid-cols-1 gap-2">
              {activeTeam.rivals.map((rId) => {
                const rTeam = TEAMS[rId];
                if (!rTeam) return null;
                const isSelected = rivalId === rId;
                return (
                  <button
                    key={rId}
                    onClick={() => setRivalId(rId)}
                    className={`px-4 py-3 rounded-none text-left border flex items-center justify-between transition-all duration-300 cursor-pointer ${
                      isSelected
                        ? "bg-white/5 text-white"
                        : "border-neutral-850 bg-transparent text-neutral-400 hover:text-white"
                    }`}
                    style={{
                      borderLeft: isSelected ? `3px solid ${rTeam.primaryColor}` : undefined,
                    }}
                  >
                    <div>
                      <span className="font-bold text-xs uppercase tracking-wide block">{rTeam.name}</span>
                      <span className="text-[10px] font-mono text-neutral-500">{rTeam.nickname}</span>
                    </div>
                    <span 
                      className="h-2 w-2 rounded-none transition-all"
                      style={{ backgroundColor: isSelected ? rTeam.primaryColor : "#374151" }}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="p-4 bg-neutral-950 border border-neutral-900 rounded-none text-xs text-neutral-400 font-editorial-serif italic">
            Japan and Morocco represent sporting ideals and respect, but write or choose any custom topics below to fuel friendly matchday interactions.
          </div>
        )}

        {/* Banter Topics */}
        <div>
          <label className="micro-caps block mb-2.5">
            Choose Banter Topic
          </label>
          <div className="flex flex-col gap-1.5">
            {PRESET_TOPICS.map((topic) => (
              <button
                key={topic.id}
                onClick={() => {
                  setTopicId(topic.id);
                  setCustomTopic("");
                }}
                className={`p-3 rounded-none text-left border text-xs flex items-center justify-between transition-all duration-300 cursor-pointer ${
                  topicId === topic.id && !customTopic
                    ? "bg-white/5 border-neutral-700 text-white"
                    : "border-neutral-900 bg-transparent text-neutral-400 hover:text-white hover:border-neutral-800"
                }`}
              >
                <div>
                  <span className="font-bold block uppercase tracking-wide text-[10px]">{topic.label}</span>
                  <span className="text-[9px] text-[#737373] font-editorial-serif italic mt-0.5 block">{topic.desc}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Custom Roast focus */}
        <div>
          <label className="micro-caps block mb-2">
            Or Write Custom Trigger Focus
          </label>
          <input
            type="text"
            value={customTopic}
            onChange={(e) => {
              setCustomTopic(e.target.value);
              setTopicId("");
            }}
            placeholder="e.g. Kane skying the penalty, late defense blunders"
            maxLength={50}
            className="w-full bg-neutral-900 border border-neutral-800 text-xs text-neutral-300 px-4 py-3 rounded-none focus:outline-none focus:border-neutral-600 placeholder-neutral-600 font-mono"
          />
        </div>

        {/* Error Display */}
        {error && (
          <div className="text-[#E63946] text-xs bg-red-950/10 border border-red-900/40 p-3 rounded-none flex items-start gap-2 font-mono">
            <span>⚠️</span>
            <span className="flex-1 leading-normal">{error}</span>
          </div>
        )}

        {/* Generate Button */}
        <button
          onClick={generateRoast}
          disabled={isLoading || !rivalId}
          className="w-full py-4 rounded-none font-mono text-xs tracking-widest uppercase transition-all duration-300 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 flex items-center justify-center gap-2 mt-2 bg-[#E63946] text-white hover:bg-red-700"
        >
          {isLoading ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              Igniting Banter...
            </>
          ) : (
            <>
              <Flame className="w-4 h-4 fill-current animate-bounce" />
              Ignite Rival Roast
            </>
          )}
        </button>
      </div>

      {/* Roast Result Presentation (Right Col) */}
      <div className="lg:col-span-7 flex flex-col justify-center min-h-[350px] lg:pl-4">
        {isLoading ? (
          /* Loading visual */
          <div className="flex flex-col items-center justify-center text-center p-8">
            <div className="relative w-16 h-16 mb-4">
              <span className="absolute inset-0 text-4xl animate-bounce">🔥</span>
              <span className="absolute -top-3 -right-3 text-2xl animate-ping opacity-30">💥</span>
            </div>
            <h4 className="font-editorial-serif font-bold text-lg text-white">Stoking the Stadium Fire</h4>
            <p className="text-neutral-500 text-xs max-w-xs mt-1 animate-pulse font-editorial-serif italic">
              Consulting match records and editorial lore to construct high-integrity sporty roasts...
            </p>
          </div>
        ) : roast ? (
          /* Result box */
          <div className="flex flex-col h-full justify-between">
            <div>
              {/* Burn Rating Bar */}
              <div className="flex items-center justify-between mb-5 bg-neutral-950 p-3 rounded-none border border-neutral-900">
                <div className="flex items-center gap-1.5">
                  <span className="micro-caps">
                    Banter Burn Severity:
                  </span>
                  <div className="flex gap-1">
                    {Array(5)
                      .fill(0)
                      .map((_, i) => (
                        <Flame
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i < burnLevel ? "text-orange-500 fill-current animate-pulse" : "text-neutral-800"
                          }`}
                        />
                      ))}
                  </div>
                </div>
                <span className="font-mono text-[9px] text-[#E63946] font-bold uppercase border border-[#E63946]/30 px-2 py-0.5 rounded-none bg-[#E63946]/5">
                  {burnLevel === 5 ? "Savage" : burnLevel === 4 ? "Scorching" : "Spicy"}
                </span>
              </div>

              {/* Localized Language Roast Block */}
              <div className="relative bg-neutral-950 border border-neutral-900 p-6 rounded-none mb-5 overflow-hidden group">
                <span className="absolute right-4 top-4 font-mono text-[9px] uppercase tracking-widest text-[#737373]">
                  {TEAMS[rivalId]?.name.toUpperCase()} Banter
                </span>
                
                {/* Accent line based on rival team colors */}
                <div 
                  className="absolute left-0 top-0 bottom-0 w-1" 
                  style={{ backgroundColor: TEAMS[rivalId]?.primaryColor }}
                />

                <blockquote className="text-xl text-white font-editorial-serif italic leading-relaxed font-bold pr-4">
                  "{roast.roastNative}"
                </blockquote>
                
                {/* English translation if applicable */}
                {roast.roastNative !== roast.roastEnglish && (
                  <p className="text-xs text-neutral-400 mt-4 border-t border-neutral-900 pt-4 leading-relaxed font-editorial-serif italic">
                    <strong className="text-neutral-500 uppercase font-mono text-[9px] block mb-1">English Translation:</strong>
                    "{roast.roastEnglish}"
                  </p>
                )}

                {/* Copy Action button */}
                <button
                  onClick={() => copyToClipboard(roast.roastNative)}
                  className="absolute bottom-4 right-4 p-2 rounded-none bg-neutral-900 hover:bg-neutral-850 border border-neutral-800 text-neutral-400 hover:text-white transition-colors cursor-pointer"
                  title="Copy banter to share"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* Delivery Tip Box */}
              <div className="p-4 bg-neutral-900/50 border border-neutral-850 rounded-none">
                <div className="micro-caps text-neutral-300 mb-1">
                  Fan Zone Delivery Guide
                </div>
                <p className="text-[11px] text-neutral-400 leading-normal font-editorial-serif italic">
                  {roast.deliveryTip}
                </p>
              </div>
            </div>

            {/* Quick tips */}
            <div className="mt-6 border-t border-neutral-900 pt-4 flex items-center gap-2 text-xs text-neutral-500 font-editorial-serif italic">
              <span>💡</span>
              <span>Copy and deploy this banter in support threads or matchday chats to keep the traditional sport banter clean and lively.</span>
            </div>
          </div>
        ) : (
          /* Empty state */
          <div className="flex flex-col items-center justify-center text-center p-8 border border-dashed border-neutral-800 rounded-none h-full min-h-[300px]">
            <span className="text-3xl mb-3 opacity-60">🔥</span>
            <h4 className="font-editorial-serif font-bold text-white text-md">Banter Chamber is Muted</h4>
            <p className="text-neutral-500 text-xs max-w-sm mt-1 leading-relaxed font-editorial-serif italic">
              Select your traditional rival, choose a banter focus, and click **"Ignite Rival Roast"** to draft premium sportive banter. Preserve the heat of matchday!
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

