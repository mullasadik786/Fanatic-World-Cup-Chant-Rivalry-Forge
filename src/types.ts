export interface TeamData {
  id: string;
  name: string;
  nickname: string;
  primaryColor: string; // hex
  secondaryColor: string; // hex
  textColor: string; // hex for primary background text
  accentColor: string; // hex
  iconicSlogan: string;
  rivals: string[]; // ids of rival teams
  stadiumName: string;
}

export interface ChantResult {
  title: string;
  chantNative: string;
  chantEnglish: string;
  rhythmDescription: string;
  bpm: number;
  lyricLines: string[];
}

export interface RoastResult {
  roastNative: string;
  roastEnglish: string;
  topic: string;
  deliveryTip: string;
}

export interface SloganItem {
  text: string;
  explanation: string;
}

export interface SavedChant extends ChantResult {
  id: string;
  teamId: string;
  rivalId?: string;
  vibe: string;
  timestamp: number;
}

export const TEAMS: Record<string, TeamData> = {
  argentina: {
    id: "argentina",
    name: "Argentina",
    nickname: "La Albiceleste",
    primaryColor: "#74ACDF",
    secondaryColor: "#FFFFFF",
    textColor: "#111111",
    accentColor: "#F6B40E",
    iconicSlogan: "¡Vamos, vamos, Argentina!",
    rivals: ["brazil", "england", "france"],
    stadiumName: "Estadio Monumental",
  },
  brazil: {
    id: "brazil",
    name: "Brazil",
    nickname: "Seleção Canarinho",
    primaryColor: "#009739",
    secondaryColor: "#FEDD00",
    textColor: "#FFFFFF",
    accentColor: "#012169",
    iconicSlogan: "Ordem e Progresso na Copa!",
    rivals: ["argentina", "france", "germany"],
    stadiumName: "Maracanã",
  },
  france: {
    id: "france",
    name: "France",
    nickname: "Les Bleus",
    primaryColor: "#002395",
    secondaryColor: "#FFFFFF",
    textColor: "#FFFFFF",
    accentColor: "#ED2939",
    iconicSlogan: "Allez Les Bleus! Libres de rêver!",
    rivals: ["germany", "italy", "argentina", "england"],
    stadiumName: "Stade de France",
  },
  england: {
    id: "england",
    name: "England",
    nickname: "Three Lions",
    primaryColor: "#FFFFFF",
    secondaryColor: "#E60000",
    textColor: "#111111",
    accentColor: "#00247D",
    iconicSlogan: "It's Coming Home!",
    rivals: ["germany", "argentina", "france"],
    stadiumName: "Wembley Stadium",
  },
  germany: {
    id: "germany",
    name: "Germany",
    nickname: "Die Mannschaft",
    primaryColor: "#111111",
    secondaryColor: "#FFCC00",
    textColor: "#FFFFFF",
    accentColor: "#D00F17",
    iconicSlogan: "Deutschland über alles im Spiel!",
    rivals: ["england", "france", "italy"],
    stadiumName: "Olympiastadion Berlin",
  },
  spain: {
    id: "spain",
    name: "Spain",
    nickname: "La Roja",
    primaryColor: "#C60B1E",
    secondaryColor: "#FFC400",
    textColor: "#FFFFFF",
    accentColor: "#002B7F",
    iconicSlogan: "¡A por ellos! ¡Furia Roja!",
    rivals: ["france", "italy", "germany"],
    stadiumName: "Santiago Bernabéu",
  },
  japan: {
    id: "japan",
    name: "Japan",
    nickname: "Samurai Blue",
    primaryColor: "#001C6A",
    secondaryColor: "#FFFFFF",
    textColor: "#FFFFFF",
    accentColor: "#ED2939",
    iconicSlogan: "勝て、サムライブルー！ (Win, Samurai Blue!)",
    rivals: ["germany", "spain", "mexico"],
    stadiumName: "Saitama Stadium 2002",
  },
  morocco: {
    id: "morocco",
    name: "Morocco",
    nickname: "Atlas Lions",
    primaryColor: "#C1272D",
    secondaryColor: "#006233",
    textColor: "#FFFFFF",
    accentColor: "#FFC400",
    iconicSlogan: "ديما مغرب! (Dima Maghrib!)",
    rivals: ["france", "spain"],
    stadiumName: "Stade Mohammed V",
  },
  mexico: {
    id: "mexico",
    name: "Mexico",
    nickname: "El Tri",
    primaryColor: "#006847",
    secondaryColor: "#FFFFFF",
    textColor: "#FFFFFF",
    accentColor: "#CE1126",
    iconicSlogan: "¡Canta y no llores! ¡México, México!",
    rivals: ["argentina", "england"],
    stadiumName: "Estadio Azteca",
  },
  italy: {
    id: "italy",
    name: "Italy",
    nickname: "Gli Azzurri",
    primaryColor: "#004F9F",
    secondaryColor: "#FFFFFF",
    textColor: "#FFFFFF",
    accentColor: "#008C45",
    iconicSlogan: "Forza Azzurri! Campioni del Mondo!",
    rivals: ["france", "germany", "spain"],
    stadiumName: "San Siro",
  },
};
