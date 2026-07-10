import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Lazy-loaded Gemini Client to prevent crash if API key is missing during startup
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured in Secrets. Please add it in the Settings menu.");
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// Robust retry wrapper with exponential backoff for handling transient errors (e.g. 503 high demand / 429 rate limits)
async function callGeminiWithRetry<T>(
  apiCall: () => Promise<T>,
  retries = 3,
  delayMs = 1000
): Promise<T> {
  let lastError: any = null;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await apiCall();
    } catch (error: any) {
      lastError = error;
      const status = error?.status || error?.code;
      const isTransient =
        status === 503 ||
        status === 429 ||
        error?.message?.includes("503") ||
        error?.message?.includes("UNAVAILABLE") ||
        error?.message?.includes("high demand") ||
        error?.message?.includes("429") ||
        error?.message?.includes("rate limit");

      if (isTransient && attempt < retries) {
        console.warn(`[Gemini API] Attempt ${attempt} failed with transient error (${status || error?.message}). Retrying in ${delayMs}ms...`);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        delayMs *= 2; // Exponential backoff
      } else {
        throw error;
      }
    }
  }
  throw lastError;
}

// Authentic curated fallback database to ensure seamless offline/failover user experience
const FALLBACK_CHANTS: Record<string, { title: string; chantNative: string; chantEnglish: string; rhythmDescription: string; bpm: number; lyricLines: string[] }> = {
  argentina: {
    title: "La Albiceleste Aliento",
    chantNative: "¡Muchachos, ahora nos volvimos a ilusionar! [Beat]\n¡Quiero ganar la tercera, quiero ser campeón mundial! [Drum]\nY a Diego, en el cielo lo podemos ver... [Clap]\n¡Con don Diego y con la Tota, alentándolo a Lionel! [Stomp]",
    chantEnglish: "Boys, now we have got our hopes up again!\nI want to win the third, I want to be a world champion!\nAnd Diego, we can see him up in heaven...\nWith Don Diego and La Tota, cheering on Lionel!",
    rhythmDescription: "Clap slowly on 'Muchachos', building up to rapid drum beats and jumping on 'Lionel!'",
    bpm: 115,
    lyricLines: [
      "¡Muchachos, ahora nos volvimos a ilusionar!",
      "¡Quiero ganar la tercera, quiero ser campeón mundial!",
      "Y a Diego, en el cielo lo podemos ver...",
      "¡Con don Diego y con la Tota, alentándolo a Lionel!"
    ]
  },
  brazil: {
    title: "Canto do Maracanã",
    chantNative: "¡Eu sou brasileiro, com muito orgulho! [Beat]\n¡Com muito amor, no peito e na alma! [Drum]\nOooooh, ooooh, Seleção vai vencer! [Clap]\n¡A taça é nossa, pode escrever! [Stomp]",
    chantEnglish: "I am Brazilian, with lots of pride!\nWith lots of love, in chest and soul!\nOooooh, ooooh, the Seleção will win!\nThe cup is ours, you can write it down!",
    rhythmDescription: "Clap in double-time, swaying side to side with traditional samba steps.",
    bpm: 130,
    lyricLines: [
      "¡Eu sou brasileiro, com muito orgulho!",
      "¡Com muito amor, no peito e na alma!",
      "Oooooh, ooooh, Seleção vai vencer!",
      "¡A taça é nossa, pode escrever!"
    ]
  },
  france: {
    title: "L'Écho des Bleus",
    chantNative: "¡Allez les Bleus! Qui ne saute pas n'est pas Français! [Stomp]\n¡Allez les Bleus! La victoire est à nous! [Drum]\nOoooh, ooooh, portez les couleurs! [Clap]\n¡Tous ensemble pour l'éternité! [Beat]",
    chantEnglish: "Go Blues! Whoever does not jump is not French!\nGo Blues! Victory belongs to us!\nOoooh, ooooh, carry the colors!\nAll together for eternity!",
    rhythmDescription: "Jump in unison during 'Qui ne saute pas' and clap overhead.",
    bpm: 120,
    lyricLines: [
      "¡Allez les Bleus! Qui ne saute pas n'est pas Français!",
      "¡Allez les Bleus! La victoire est à nous!",
      "Ooooh, ooooh, portez les couleurs!",
      "¡Tous ensemble pour l'éternité!"
    ]
  },
  england: {
    title: "The Three Lions Anthem",
    chantNative: "It's coming home, it's coming home! [Clap]\nFootball's coming home again! [Beat]\nThree Lions on a shirt, Jules Rimet still gleaming! [Drum]\nThirty years of hurt, never stopped us dreaming! [Stomp]",
    chantEnglish: "It's coming home, it's coming home!\nFootball's coming home again!\nThree Lions on a shirt, Jules Rimet still gleaming!\nThirty years of hurt, never stopped us dreaming!",
    rhythmDescription: "Slow rhythmic clapping, swaying side to side during 'coming home' and raising hands.",
    bpm: 96,
    lyricLines: [
      "It's coming home, it's coming home!",
      "Football's coming home again!",
      "Three Lions on a shirt, Jules Rimet still gleaming!",
      "Thirty years of hurt, never stopped us dreaming!"
    ]
  },
  germany: {
    title: "Sieg der Mannschaft",
    chantNative: "¡Deutschland, Deutschland, vorwärts immer! [Beat]\n¡Sieg für das Team, der Adler fliegt hoch! [Drum]\nOh, wie ist das schön, so was hat man lange nicht gesehen! [Clap]\n¡Wir stehen zusammen, stolz und treu! [Stomp]",
    chantEnglish: "Germany, Germany, forward always!\nVictory for the team, the eagle flies high!\nOh, how beautiful this is, we haven't seen something like this in a long time!\nWe stand together, proud and faithful!",
    rhythmDescription: "Stomp boots twice, then clap twice. Keep the beat extremely steady and marching.",
    bpm: 100,
    lyricLines: [
      "¡Deutschland, Deutschland, vorwärts immer!",
      "¡Sieg für das Team, der Adler fliegt hoch!",
      "Oh, wie ist das schön, so was hat man lange nicht gesehen!",
      "¡Wir stehen zusammen, stolz und treu!"
    ]
  },
  spain: {
    title: "Furia Española",
    chantNative: "¡Yo soy español, español, español! [Beat]\n¡La Roja baila en el corazón de la grada! [Clap]\n¡A por ellos, oé! ¡No nos van a ganar! [Drum]\n¡Furia y orgullo en cada balón! [Stomp]",
    chantEnglish: "I am Spanish, Spanish, Spanish!\nLa Roja dances in the heart of the stands!\nGo get them, hey! They won't beat us!\nFury and pride in every ball!",
    rhythmDescription: "Clap in rapid triple-rhythm like flamenco castanets.",
    bpm: 125,
    lyricLines: [
      "¡Yo soy español, español, español!",
      "¡La Roja baila en el corazón de la grada!",
      "¡A por ellos, oé! ¡No nos van a ganar!",
      "¡Furia y orgullo en cada balón!"
    ]
  },
  japan: {
    title: "Samurai Blue Nippon Chant",
    chantNative: "¡VAMOS NIPPON! ¡Nippon katsu zo! [Beat]\n¡Samurai Blue, carry our pride to the sky! [Clap]\nOooooh, ooooh, together we stand! [Drum]\n¡Nippon, Nippon, forever in our hearts! [Stomp]",
    chantEnglish: "Let's go Japan! Japan will win!\nSamurai Blue, carry our pride to the sky!\nOooooh, ooooh, together we stand!\nJapan, Japan, forever in our hearts!",
    rhythmDescription: "Extremely synchronous rapid hand claps followed by shouting 'NIPPON!'",
    bpm: 110,
    lyricLines: [
      "¡VAMOS NIPPON! ¡Nippon katsu zo!",
      "¡Samurai Blue, carry our pride to the sky!",
      "Oooooh, ooooh, together we stand!",
      "¡Nippon, Nippon, forever in our hearts!"
    ]
  },
  morocco: {
    title: "The Atlas Lions Roar",
    chantNative: "¡Dima Maghrib! Sbaa l'Atlas! [Stomp]\n¡Morocco, Morocco, write history today! [Beat]\nAllez, allez, the stadium is shaking! [Drum]\n¡Green and red flags flying high! [Clap]",
    chantEnglish: "Morocco forever! Atlas Lions!\nMorocco, Morocco, write history today!\nGo, go, the stadium is shaking!\nGreen and red flags flying high!",
    rhythmDescription: "Pound chest on 'Dima Maghrib' followed by a massive stadium roar.",
    bpm: 118,
    lyricLines: [
      "¡Dima Maghrib! Sbaa l'Atlas!",
      "¡Morocco, Morocco, write history today!",
      "Allez, allez, the stadium is shaking!",
      "¡Green and red flags flying high!"
    ]
  },
  mexico: {
    title: "El Canto del Tri",
    chantNative: "¡Canta y no llores, de la sierra morena! [Clap]\n¡México, México, oé, oé, oé! [Drum]\n¡El Azteca ruge con toda la pasión! [Beat]\n¡El Tri va a ganar con el corazón! [Stomp]",
    chantEnglish: "Sing and don't cry, from the dark mountains!\nMexico, Mexico, hey, hey, hey!\nThe Azteca stadium roars with all the passion!\nThe Tri is going to win with all their heart!",
    rhythmDescription: "Waving sombrero or green scarves side to side with traditional folk-clap.",
    bpm: 105,
    lyricLines: [
      "¡Canta y no llores, de la sierra morena!",
      "¡México, México, oé, oé, oé!",
      "¡El Azteca ruge con toda la pasión!",
      "¡El Tri va a ganar con el corazón!"
    ]
  },
  italy: {
    title: "L'Inno Azzurro",
    chantNative: "¡Forza Azzurri! Fratelli d'Italia! [Beat]\n¡Campioni del mondo, la rete trema! [Clap]\nPo-po-po-po-po-po-po... [Drum]\n¡Azzurro nel cuore, pronti a lottare! [Stomp]",
    chantEnglish: "Go Blues! Brothers of Italy!\nChampions of the world, the net shakes!\nPo-po-po-po-po-po-po...\nBlue in our heart, ready to fight!",
    rhythmDescription: "Sway arms in locking link with neighbors, singing 'Po-po-po-po' in unison.",
    bpm: 112,
    lyricLines: [
      "¡Forza Azzurri! Fratelli d'Italia!",
      "¡Campioni del mondo, la rete trema!",
      "Po-po-po-po-po-po-po...",
      "¡Azzurro nel cuore, pronti a lottare!"
    ]
  }
};

const FALLBACK_ROASTS: Record<string, Record<string, { roastNative: string; roastEnglish: string; topic: string; deliveryTip: string }>> = {
  argentina: {
    brazil: {
      roastNative: "¡Brasil, decime qué se siente, tener en casa a tu papá! Siguen buscando el balón que Messi les robó en el Maracaná.",
      roastEnglish: "Brazil, tell me how it feels to have your father in your own house! You are still looking for the ball that Messi took from you in Maracanã.",
      topic: "Trophy Cabinet & Maracanã Defeat",
      deliveryTip: "Hold up 3 fingers representing World Cups while singing this with a cheeky grin."
    },
    england: {
      roastNative: "Siguen soñando que el fútbol vuelve a casa, pero siempre se queda varado en el aeropuerto por exceso de equipaje de decepciones.",
      roastEnglish: "You keep dreaming that football is coming home, but it always gets stranded at the airport due to excess baggage of disappointments.",
      topic: "It's Coming Home hype",
      deliveryTip: "Tap your chest where the 3 stars are and whistle playfully."
    },
    france: {
      roastNative: "¡Oigan, muchachos! ¿Siguen corriendo tras Mbappé, o ya se dieron cuenta de que las estrellas se ganan jugando en equipo?",
      roastEnglish: "Hey boys! Are you still chasing after Mbappé, or have you finally realized that stars are won by playing as a team?",
      topic: "Overall teamwork vs Mbappé reliance",
      deliveryTip: "Clap in slow motion and nod mockingly."
    }
  },
  brazil: {
    argentina: {
      roastNative: "Ustedes tienen tres estrellas, pero nosotros tenemos cinco. Sigan contando que tal vez en el próximo siglo nos alcanzan.",
      roastEnglish: "You have three stars, but we have five. Keep counting and maybe in the next century you will catch up with us.",
      topic: "Trophy cabinet and stars",
      deliveryTip: "Wiggle 5 fingers in front of your chest to make sure they see the difference."
    }
  },
  england: {
    germany: {
      roastNative: "Your modern penalties are so high, they are officially registered by NASA as low-orbit space debris.",
      roastEnglish: "Your modern penalties are so high, they are officially registered by NASA as low-orbit space debris.",
      topic: "Over-the-bar penalties",
      deliveryTip: "Look up at the sky with binoculars and shield your eyes."
    }
  }
};

function getFallbackRoast(team: string, rival: string, topic: string) {
  const teamIdKey = (team || "").toLowerCase();
  const rivalIdKey = (rival || "").toLowerCase();
  
  if (FALLBACK_ROASTS[teamIdKey] && FALLBACK_ROASTS[teamIdKey][rivalIdKey]) {
    return FALLBACK_ROASTS[teamIdKey][rivalIdKey];
  }
  
  // Default general roast generator
  return {
    roastNative: `Queridos rivales, mientras ustedes arman complejos planteos tácticos y compran candados para sus vitrinas vacías, nosotros nos preparamos para copar el estadio.`,
    roastEnglish: "Dear rivals, while you are busy preparing complex tactical excuses and buying padlocks for your empty trophy cabinet, we are ready to light up the arena!",
    topic: topic || "stadium defense and tactics",
    deliveryTip: "Say it with absolute calm while pointing to the stadium scoreboard!"
  };
}

const FALLBACK_SLOGANS: Record<string, Array<{ text: string; explanation: string }>> = {
  argentina: [
    { text: "Nuestra Sangre es Albiceleste", explanation: "Representing the eternal connection between the nation's identity and the national flag." },
    { text: "La Pasión No Se Negocia", explanation: "A popular supporter rule emphasizing that unyielding faith and loud support are mandatory." },
    { text: "Bajo la Guía del Diez", explanation: "A profound tribute to Diego Maradona's legacy guiding the current generation." }
  ],
  brazil: [
    { text: "O País do Futebol", explanation: "Reminding the world that football is not just a game in Brazil, but the absolute heartbeat of the country." },
    { text: "Joga Bonito, Luta Sempre", explanation: "A combination of playing beautiful creative football with absolute fighting spirit." },
    { text: "Samba, Suor e Glória", explanation: "Capturing the festive samba rhythm and the heavy physical sweat required for gold." }
  ],
  france: [
    { text: "Unis Pour la Victoire", explanation: "A slogan showing the diverse nation united under the blue flag for ultimate glory." },
    { text: "Fiers D'Être Bleus", explanation: "Stating absolute pride in representing the historic colors of French football." },
    { text: "L'Impossible N'Est Pas Français", explanation: "A legendary French proverb stating that no comeback is too difficult for this team." }
  ],
  england: [
    { text: "Pride of the Nation", explanation: "Honoring the historic three lions badge worn with supreme pride." },
    { text: "It's Coming Home", explanation: "The ultimate England supporter slogan reflecting decades of hope and dedication." },
    { text: "Roar With the Lions", explanation: "A call for all traveling fans to raise their voices and intimidate opposition." }
  ],
  germany: [
    { text: "Echtes Team, Echte Leidenschaft", explanation: "Highlighting the team-first mentality that has won Germany four World Cups." },
    { text: "Kampf Bis Zum Schlusspfiff", explanation: "Reflecting the German reputation for never giving up until the referee blows the final whistle." },
    { text: "Schwarz, Rot, Goldene Ehre", explanation: "A tribute to the national colors representing honor and footballing lineage." }
  ],
  spain: [
    { text: "La Furia Que Nos Une", explanation: "Stating that Spain's historic passionate 'fury' is what unites the fans." },
    { text: "Toque, Clase y Corazón", explanation: "Highlighting the beautiful tiki-taka passing class combined with maximum heart." },
    { text: "Reinar en Europa y el Mundo", explanation: "A bold statement of intention to rule over soccer once again." }
  ],
  japan: [
    { text: "青き魂、永遠に駆ける", explanation: "Translates to 'Blue souls, running forever' indicating the endless energy of the team." },
    { text: "Samurai Spirit, Global Glory", explanation: "Bridging traditional honorable Samurai values with modern soccer ambitions." },
    { text: "Nippon, Pride of the East", explanation: "Reflecting the absolute devotion of the Japanese supporters in the stadium." }
  ],
  morocco: [
    { text: "Dima Maghrib, Lion Hearted", explanation: "Dima Maghrib (Morocco forever) combined with the absolute courage of the Atlas Lions." },
    { text: "Roaring in the Desert Wind", explanation: "Emphasizing the sweeping energy and support that Morocco brings to the arena." },
    { text: "Unity, Faith, and Victory", explanation: "Highlighting the deep spiritual unity among the Moroccan supporters." }
  ],
  mexico: [
    { text: "Puro Corazón Mexicano", explanation: "Showing that the national team plays with absolute devotion and emotion." },
    { text: "El Gigante Ruge De Nuevo", explanation: "Declaring that the North American giant is roaring once again." },
    { text: "Canta y No Llores Siempre", explanation: "Based on the beloved anthem encouraging fans to stay positive and sing through anything." }
  ],
  italy: [
    { text: "Cuore Azzurro, Fede Eterna", explanation: "Italian for 'Blue Heart, Eternal Faith' representing the unbreakable bond with the squad." },
    { text: "L'Arte della Difesa e del Gol", explanation: "Celebrating Italy's legendary masterclass in tactical defense and clutch goals." },
    { text: "Forza Azzurri, Rinascita", explanation: "A passionate battle cry for the team's rebirth and return to global glory." }
  ]
};

function getFallbackSlogans(teamId: string) {
  const key = (teamId || "").toLowerCase();
  return {
    slogans: FALLBACK_SLOGANS[key] || [
      { text: "We Stand As One", explanation: "Representing absolute team unity on matchday." },
      { text: "Pride, Passion, and Honor", explanation: "The core values of any true supporter group." },
      { text: "Victory Awaits the Brave", explanation: "An inspiring motto for the players as they exit the tunnel." }
    ]
  };
}

// API Routes
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "Fanatic API server is running smoothly." });
});

// Endpoint to generate an authentic stadium chant
app.post("/api/chant/generate", async (req, res) => {
  const { team, rival, vibe, situation, target } = req.body;

  if (!team) {
    return res.status(400).json({ error: "Team is required" });
  }

  try {
    const ai = getGeminiClient();
    const prompt = `You are a legendary World Cup stadium ultra and supporter club leader.
Create an authentic, passionate, and extremely catchy football/soccer stadium chant for ${team}.
The chant should reflect:
- Vibe: ${vibe || "rhythmic & clapping"} (e.g. aggressive & loud, rhythmic & drumming, playful & roasting, emotional & glorious)
- Match Situation: ${situation || "general support"} (e.g. winning the game, chasing a late goal, celebrating victory, derailing rival)
- Rival: ${rival ? `Facing their ultimate rivals ${rival}` : "General opponent"}
- Target: ${target || "general team spirit"} (e.g. a legendary player, rival fans, the team's crest)

Requirements:
1. Make it feel authentic to the country's actual culture! If the team speaks a different language (e.g., Argentina/Spain speak Spanish, Brazil speaks Portuguese, France speaks French, Japan speaks Japanese, Morocco speaks Arabic/French), write the main chant in that language, but include bracketed phonetic rhythmic/noise cues like [Clap], [Beat], [Drum], [Stomp] so fans can join in.
2. The chant should be repetitive, easy to learn, and have 3-5 short stanzas.
3. Keep it sporty, high-energy, and completely free of toxic hate or explicit profanity, but full of stadium heat and rivalry banter.
4. Output the result strictly matching the requested JSON schema.`;

    const response = await callGeminiWithRetry(async () => {
      return await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: "A catchy stadium title for the chant" },
              chantNative: { type: Type.STRING, description: "The chant in the team's native language or English, with phonetic rhythmic cues like [Beat] or [Clap]" },
              chantEnglish: { type: Type.STRING, description: "The English translation of the chant (or same as native if native is English)" },
              rhythmDescription: { type: Type.STRING, description: "Instructions for how supporters should stomp, clap, or wave banners" },
              bpm: { type: Type.INTEGER, description: "Recommended beats per minute for the drums (e.g., 90 to 140)" },
              lyricLines: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "An array of individual lyric lines (excluding rhythmic brackets) for karaoke/teleprompter display"
              }
            },
            required: ["title", "chantNative", "chantEnglish", "rhythmDescription", "bpm", "lyricLines"]
          }
        }
      });
    });

    const data = JSON.parse(response.text.trim());
    res.json(data);
  } catch (error: any) {
    console.error("Error generating chant, attempting fallback:", error);
    try {
      const teamId = Object.keys(FALLBACK_CHANTS).find(
        (key) => team.toLowerCase().includes(key)
      ) || "argentina";
      const fallback = FALLBACK_CHANTS[teamId];
      res.json(fallback);
    } catch (fallbackError) {
      res.status(500).json({ error: error.message || "Failed to generate chant" });
    }
  }
});

// Endpoint to generate spoken chant using Gemini Text-to-Speech
app.post("/api/chant/tts", async (req, res) => {
  const { text, voice } = req.body;

  if (!text) {
    return res.status(400).json({ error: "Text is required for TTS" });
  }

  try {
    const ai = getGeminiClient();
    
    // Voices: 'Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'
    // Default to 'Fenrir' for deep stadium vibe, 'Kore' or 'Zephyr' for clear audio
    const selectedVoice = voice || "Fenrir";

    const response = await callGeminiWithRetry(async () => {
      return await ai.models.generateContent({
        model: "gemini-3.1-flash-tts-preview",
        contents: [{ parts: [{ text: `Shout this like a passionate, loud football supporter in a stadium: ${text}` }] }],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: selectedVoice },
            },
          },
        },
      });
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error("No audio payload returned from Gemini TTS");
    }

    res.json({ audio: base64Audio });
  } catch (error: any) {
    console.error("Error generating TTS:", error);
    res.status(503).json({ error: "The stadium announcer's mic is experiencing high crowd noise (high demand). Please wait a moment and try shouting again!" });
  }
});

// Endpoint for sporty roasts and banter
app.post("/api/rivalry/roast", async (req, res) => {
  const { team, rival, topic } = req.body;

  if (!team || !rival) {
    return res.status(400).json({ error: "Both Team and Rival are required" });
  }

  try {
    const ai = getGeminiClient();
    const prompt = `You are an elite, sharp-witted football banter expert and supporter spokesperson.
Create a hilarious, sporty, yet good-natured "roast" targeting ${rival} on behalf of ${team} supporters.
Topic/Trigger to roast: ${topic || "their overall team performance, defensive errors, or empty trophy cabinet"}.

Keep it clever, using soccer culture, famous stadium banter, or double entendres.
Absolutely NO toxic abuse, rasicm, or explicit profanity. Keep it safe for a general fan zone.
Format the output strictly as JSON.`;

    const response = await callGeminiWithRetry(async () => {
      return await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              roastNative: { type: Type.STRING, description: "The roast/banter in the local language of the supporter (or English if English team)" },
              roastEnglish: { type: Type.STRING, description: "The English translation of the roast" },
              topic: { type: Type.STRING, description: "The focus of the roast" },
              deliveryTip: { type: Type.STRING, description: "How to say this to your rival fans with maximum banter effect" }
            },
            required: ["roastNative", "roastEnglish", "topic", "deliveryTip"]
          }
        }
      });
    });

    const data = JSON.parse(response.text.trim());
    res.json(data);
  } catch (error: any) {
    console.error("Error generating roast, attempting fallback:", error);
    try {
      const fallback = getFallbackRoast(team, rival, topic);
      res.json(fallback);
    } catch (fallbackError) {
      res.status(500).json({ error: error.message || "Failed to generate banter roast" });
    }
  }
});

// Endpoint for banner slogans
app.post("/api/banner/slogans", async (req, res) => {
  const { team, rival, style } = req.body;

  if (!team) {
    return res.status(400).json({ error: "Team is required" });
  }

  try {
    const ai = getGeminiClient();
    const prompt = `You are a creative designer for a football supporter group (ultras).
Create 3 high-impact, passionate slogans for a stadium banner/flag for ${team} fans${rival ? ` targeting their rivalry with ${rival}` : ""}.
Style of the slogans: ${style || "classic club anthem"} (e.g. Retro Ultra, Spray Paint Graffiti, Club Classic, Comic Banter).

Requirements:
1. Slogans must be short (maximum 6 words) so they look great when printed on a banner.
2. Slogans should represent deep devotion, history, or witty banter.
3. Keep it inspiring and full of team spirit.
Format the output strictly as JSON.`;

    const response = await callGeminiWithRetry(async () => {
      return await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              slogans: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    text: { type: Type.STRING, description: "The short, punchy banner text" },
                    explanation: { type: Type.STRING, description: "The symbolic meaning or stadium reference" }
                  },
                  required: ["text", "explanation"]
                }
              }
            },
            required: ["slogans"]
          }
        }
      });
    });

    const data = JSON.parse(response.text.trim());
    res.json(data);
  } catch (error: any) {
    console.error("Error generating slogans, attempting fallback:", error);
    try {
      const teamId = Object.keys(FALLBACK_SLOGANS).find(
        (key) => team.toLowerCase().includes(key)
      ) || "argentina";
      const fallback = getFallbackSlogans(teamId);
      res.json(fallback);
    } catch (fallbackError) {
      res.status(500).json({ error: error.message || "Failed to generate banner slogans" });
    }
  }
});

// Authentic Indian Constitutional Languages Fallback Database
const BHARAT_FALLBACKS: Record<string, { native: string; english: string; pronunciation: string; info: string }> = {
  assamese: {
    native: "আমাৰ দল সদায় শ্ৰেষ্ঠ, জয় যাত্ৰা আমাৰ লক্ষ্য! [তালি]",
    english: "Our team is always the best, victory is our goal!",
    pronunciation: "Aamar dol hoday srestho, joy jatra aamar lokhyo!",
    info: "Assamese, spoken in Assam, carries a smooth and rhythmic chanting style perfect for sustained support."
  },
  bengali: {
    native: "মাঠ আমাদের, জয় আমাদের, আমরা লড়বো শেষ রক্ত দিয়ে! [তালি]",
    english: "The field is ours, victory is ours, we will fight till our last drop of blood!",
    pronunciation: "Maath aamader, joy aamader, aamra lorbo shesh rokto diye!",
    info: "Bengali is known for passionate, poetic football chants, especially famous in Kolkata soccer derbies."
  },
  bodo: {
    native: "जों देरहागोन, गेलेग्रा फोथारा जोंनिखायनो! [खुबजब]",
    english: "We will win, the playing field belongs to us!",
    pronunciation: "Jong derhagon, gelegra phothara jongnikhayno!",
    info: "Bodo, written in Devanagari, has a tribal rhythmic beats style matching military drums."
  },
  dogri: {
    native: "मैदान साड़ा ऐ, अज्ज जित्त साड़ी ऐ, शेरें दा रस्ता कोई रोकी नी सकदा! [ताली]",
    english: "The field is ours, today victory is ours, no one can stop the path of the lions!",
    pronunciation: "Maidaan saada ae, ajja jitta saadi ae, sheren da rasta koi roki ni sakda!",
    info: "Dogri, spoken in Jammu and Kashmir, features a robust and high-intensity tone."
  },
  gujarati: {
    native: "ગુજરાતીઓનો સૂરજ હંમેશા ચમકે, આજે જીत આપણી જ છે! [તાળી]",
    english: "The sun of Gujaratis always shines, today victory is ours indeed!",
    pronunciation: "Gujarationo suraj hamesha chamke, aaje jeet aapni ja chhe!",
    info: "Gujarati support is highly energetic, often celebrated with upbeat Garba rhythms and dhol drum beats."
  },
  hindi: {
    native: "जीत की हुंकार भरेगा आज पूरा मैदान, जीत हमारी शान है! [धमक]",
    english: "The entire stadium will roar for victory today, victory is our pride!",
    pronunciation: "Jeet ki hunkaar bharega aaj poora maidaan, jeet humari shaan hai!",
    info: "Hindi, the widely spoken constitutional language, has powerful words that roar through the stands."
  },
  kannada: {
    native: "ನಮ್ಮ ತಂಡವೇ ಸಿಂಹ, ವಿಜಯ ನಮ್ಮ ಉಸಿರು! [ಚಪ್ಪಾಳೆ]",
    english: "Our team is the lion, victory is our breath!",
    pronunciation: "Namma thandave simha, vijaya namma usiru!",
    info: "Kannada soccer chants have a grand, royal tone echoing the heritage of Karnataka."
  },
  kashmiri: {
    native: "مٲدان چھُ ہُنٛد، اَز چھِ جِیِت ہُنٛد، کٲشُر شیٚر ہراوَن کِہہ نَہ! [تٲلۍ]",
    english: "The field is ours, today victory is ours, the Kashmiri lions never lose!",
    pronunciation: "Maidaan chu hund, az chi jeet hund, kashur sher hravan kih na!",
    info: "Kashmiri, spoken in Jammu and Kashmir, has poetic depth with spirited vocal pitches."
  },
  konkani: {
    native: "मैदान आमचें, आज जैत आमचेंच, गोयकार स सदांच फुडें! [ताळ्यो]",
    english: "The field is ours, today victory is ours, Goans are always ahead!",
    pronunciation: "Maidaan aamchem, aaj jait aamchemech, goykar sa sadanch fudem!",
    info: "Konkani represents the beautiful coastal football culture of Goa with high-tempo cheers."
  },
  maithili: {
    native: "मैदान हमर अछि, आजु विजय हमर अछि, हम मिथिलाक वीर छी! [ताली]",
    english: "The field is ours, today victory is ours, we are the brave of Mithila!",
    pronunciation: "Maidaan hamar achhi, aaju vijay hamar achhi, ham mithilaak veer chhi!",
    info: "Maithili has a rich, melodious tone that creates highly melodic and rhythmic support loops."
  },
  malayalam: {
    native: "മൈതാനം നമ്മുടേത്, ഇന്ന് വിജയം നമ്മുടേത്, പോരാളി കൂട്ടം നമ്മളാണ്! [കൈയടി]",
    english: "The field is ours, today victory is ours, we are the warrior group!",
    pronunciation: "Maithanam nammudeth, innu vijayam nammudeth, porali koottam nammalianu!",
    info: "Malayalam chants are legendary for their crazy stadium atmosphere, especially in Kerala football."
  },
  manipuri: {
    native: "লমদম অসি ঐখোয়গীনি, ঐখোয়না মালেম পুম্বদা মায় পাক্কনি! [খুৎথক]",
    english: "This land is ours, we will conquer the whole world!",
    pronunciation: "Lamdam asi eikhoigini, eikhoina malem pumbada mai pakkani!",
    info: "Manipuri reflects the intense and highly disciplined athletic passion of Northeast India."
  },
  marathi: {
    native: "मैदान आपले आहे, आज विजय आपलाच आहे, महाराष्ट्राचे शूर लढणार! [टाळी]",
    english: "The field is ours, today victory is ours, the brave hearts of Maharashtra will fight!",
    pronunciation: "Maidan aaple aahe, aaj vijay aaplach aahe, maharashtrache shoor ladhnaar!",
    info: "Marathi chants carry the thunderous tradition of Shivaji's drums and fast-paced dhol tasha beats."
  },
  nepali: {
    native: "मैदान हाम्रो हो, आज जीत हाम्रो हो, वीर गोर्खाली कहिल्यै झुक्दैन! [ताली]",
    english: "The field is ours, today victory is ours, the brave Gorkhalis never bow!",
    pronunciation: "Maidan hamro ho, aaja jeet hamro ho, veer gorkhali kahilyai jhukdaina!",
    info: "Nepali is spoken widely in Sikkim and West Bengal, carrying a bold and heroic pitch."
  },
  odia: {
    native: "ମୈଦାନ ଆମର, ଆଜି ବିଜಯ ଆମର, ଓଡ଼ିଶାର ବୀရ ଗର୍ଜନ କରିବେ! [ତାଳି]",
    english: "The field is ours, today victory is ours, the brave hearts of Odisha will roar!",
    pronunciation: "Maidana aamara, aaji vijaya aamara, odishara beera garjana karibe!",
    info: "Odia, spoken in Odisha, combines classical heritage with passionate rhythmic chants."
  },
  punjabi: {
    native: "ਮੈਦਾਨ ਸਾਡਾ ਹੈ, ਅੱਜ ਜਿੱਤ ਸਾਡੀ ਹੈ, ਸ਼ੇਰਾਂ ਵਾਂਗੂੰ ਦਹਾੜੋ! [ਤਾੜੀ]",
    english: "The field is ours, today victory is ours, roar like lions!",
    pronunciation: "Maidaan saada hai, ajj jitt saadi hai, sheran waangu dahaado!",
    info: "Punjabi chants are exceptionally high energy, driven by intense bhangra dhol beats and sheer vocal power."
  },
  sanskrit: {
    native: "क्रीडाङ्गणं अस्माकम्, अद्य विजयः अस्माकमेव, वयम् शूरवीराः स्मः! [करध्वनिः]",
    english: "The playground is ours, today victory is ours, we are the brave warriors!",
    pronunciation: "Kreedaanganam asmaakam, adya vijayaha asmaakameva, vayam shooraveeraha smaha!",
    info: "Sanskrit, the ancient classical language, adds a historic, epic warrior feel to soccer chanting."
  },
  santali: {
    native: "ᱴᱟᱺᱰᱤ ᱟᱵᱚᱣᱟᱜ ᱠᱟᱱā, ᱛᱮᱦᱮᱧ ᱡᱤᱛᱠᱟᱹᱨ ᱟᱵᱚᱣᱟᱜ, ᱫᱮᱞᱟ ᱞᱟᱦᱟᱜ ᱢᱮ! [ᱛᱷᱟᱹᱭᱳ]",
    english: "The field is ours, today victory is ours, let's move forward!",
    pronunciation: "Tandi abowag kana, tehen jitkar abowag, dela lahag me!",
    info: "Santali represents the deeply rooted tribal traditions with captivating musical loops."
  },
  sindhi: {
    native: "ميدان اسان جو آهي، اڄ جيت اسان جي آهي، ڪو اسان جو مقابلو نٿو ڪري سگهي! [تاڙي]",
    english: "The field is ours, today victory is ours, nobody can compete with us!",
    pronunciation: "Maidaan asan jo aahe, ajj jeet asan jee aahe, ko asan jo muqablo natho kare saghay!",
    info: "Sindhi chants feature strong cultural resilience and passionate team pride."
  },
  tamil: {
    native: "மைதானம் நம்மதே, இன்று வெற்றி நம்மதே, தமிழ் சிங்கங்கள் களம் இறங்கும்! [கைதட்டல்]",
    english: "The field is ours, today victory is ours, the Tamil lions enter the field!",
    pronunciation: "Maidhanam nammadhe, indru vetri nammadhe, thamizh singangal kalam irangum!",
    info: "Tamil fans are famous for high-frequency chanting, energetic whistles, and massive drum loops."
  },
  telugu: {
    native: "మైదానం మనది, ఈరోజు విజయం మనదే, తెలుగు వీరులు గర్జిస్తున్నారు! [చప్పట్లు]",
    english: "The field is ours, today victory is ours, the Telugu heroes are roaring!",
    pronunciation: "Maidanam manadhi, eeroju vijayam manadhe, telugu veerulu garjisthunnaru!",
    info: "Telugu chants combine massive musical drama with strong stadium call-and-response dynamics."
  },
  urdu: {
    native: "میدان ہمارا ہے، آج جیت ہماری ہے، ہمارا حوصلہ آسمان پر ہے! [تالی]",
    english: "The field is ours, today victory is ours, our spirits are as high as the sky!",
    pronunciation: "Maidaan humara hai, aaj jeet humari hai, humara hausla aasman par hai!",
    info: "Urdu combines poetic brilliance (Shayari) with fiery crowd motivation."
  }
};

// Endpoint to translate text into any of the 22 Indian constitutional languages
app.post("/api/bharat/translate", async (req, res) => {
  const { text, targetLanguage } = req.body;

  if (!text || !targetLanguage) {
    return res.status(400).json({ error: "Both text and targetLanguage are required" });
  }

  try {
    const ai = getGeminiClient();
    const prompt = `You are an expert sporting translator.
Translate the following football supporter chant/text into the Indian constitutional language: "${targetLanguage}".
Text to translate: "${text}"

Requirements:
1. Render the translated text with the same high-energy, sporting vibe. Keep bracketed sounds like [Clap] or [Beat] intact!
2. Provide the translation in the native script of "${targetLanguage}" AND a clear phonetic English pronunciation.
3. Keep it completely safe and positive.
4. Output the result strictly matching the requested JSON schema.`;

    const response = await callGeminiWithRetry(async () => {
      return await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              native: { type: Type.STRING, description: "The translated text in the native script of the selected language" },
              english: { type: Type.STRING, description: "The English translation/meaning of the chant" },
              pronunciation: { type: Type.STRING, description: "Phonetic English pronunciation for fans who don't read the script" },
              info: { type: Type.STRING, description: "A brief 1-sentence cultural context about this constitutional language" }
            },
            required: ["native", "english", "pronunciation", "info"]
          }
        }
      });
    });

    const data = JSON.parse(response.text.trim());
    res.json(data);
  } catch (error: any) {
    console.error("Error in Bharat translation, attempting fallback:", error);
    try {
      const langKey = targetLanguage.toLowerCase().replace(/[^a-z]/g, "");
      const fallback = BHARAT_FALLBACKS[langKey] || BHARAT_FALLBACKS["hindi"];
      res.json(fallback);
    } catch (fallbackError) {
      res.status(500).json({ error: error.message || "Failed to translate to constitutional language" });
    }
  }
});

// Endpoint to generate a fresh high-energy chant/slogan in one of the 22 Indian languages
app.post("/api/bharat/generate", async (req, res) => {
  const { language, theme, keyword } = req.body;

  if (!language) {
    return res.status(400).json({ error: "Language is required" });
  }

  try {
    const ai = getGeminiClient();
    const prompt = `You are a visionary sports lyricist. Create a brand new, highly inspiring, high-energy football stadium chant/slogan in the Indian constitutional language: "${language}".
The chant should reflect:
- Theme: ${theme || "championship glory"} (e.g., warrior spirit, champion drive, crowd roar, stadium defense)
- Special Focus/Keyword: ${keyword || "unyielding passion"}

Requirements:
1. Make it authentic to the unique linguistic cadence of "${language}". Include 2-4 lines with bracketed phonetic stadium cues like [Beat], [Drum], [Clap], or [Stomp].
2. Provide the translation in the native script of "${language}", the English translation, and a clear phonetic English pronunciation.
3. Output the result strictly matching the requested JSON schema.`;

    const response = await callGeminiWithRetry(async () => {
      return await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              native: { type: Type.STRING, description: "The generated chant in the native script of the selected language" },
              english: { type: Type.STRING, description: "The English translation" },
              pronunciation: { type: Type.STRING, description: "Phonetic English pronunciation" },
              info: { type: Type.STRING, description: "A brief cultural context or explanation of the chanting style in this language" }
            },
            required: ["native", "english", "pronunciation", "info"]
          }
        }
      });
    });

    const data = JSON.parse(response.text.trim());
    res.json(data);
  } catch (error: any) {
    console.error("Error in Bharat generation, attempting fallback:", error);
    try {
      const langKey = language.toLowerCase().replace(/[^a-z]/g, "");
      const fallback = BHARAT_FALLBACKS[langKey] || BHARAT_FALLBACKS["hindi"];
      res.json(fallback);
    } catch (fallbackError) {
      res.status(500).json({ error: error.message || "Failed to generate constitutional chant" });
    }
  }
});

// Serve frontend
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
