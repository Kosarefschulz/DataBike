// Gespraechspartner-Informationen
export interface Gespraechspartner {
  name: string;
  position: 'inhaber' | 'einkauf' | 'verkaeufer' | 'andere';
  istEntscheider: boolean;
}

// Anhaenger-Typ Interesse
export interface AnhaengerTypInteresse {
  kinderanhaenger: boolean;
  lastenanhaenger: boolean;
}

// Kontakt-Historie Eintrag
export interface KontaktHistorieEintrag {
  datum: string;
  typ: 'besuch' | 'anruf' | 'email';
  zusammenfassung: string;
  erstelltVon?: 'ki' | 'manuell';
}

// KI-generierte Analyse
export interface KIAnalyse {
  wettbewerbsrisiko: 'hoch' | 'mittel' | 'niedrig';
  potenzialScore: number;  // 0-100
  empfohleneAktion: string;
  warnungen: string[];
  naechsteKontaktEmpfehlung?: string;
}

// Erweitertes Vertrieb-Interface
export interface Vertrieb {
  // Bestehende Felder (BANT)
  interesse: 'ja' | 'nein' | 'vielleicht' | null;
  terminDatum: string | null;
  budgetVorhanden: 'ja' | 'nein' | 'unbekannt' | null;
  entscheiderGesprochen: boolean | null;
  naechsterSchritt: string;
  zuletztAktualisiert: string | null;

  // NEU: Gespraechskontext
  gespraechspartner?: Gespraechspartner;
  gespraechsAtmosphaere?: 'sehr_offen' | 'neutral' | 'zurueckhaltend' | 'ablehnend';
  gespraechsDauer?: 'unter_5' | '5_15' | '15_30' | 'ueber_30';

  // NEU: Produktinteresse
  anhaengerTypInteresse?: AnhaengerTypInteresse;
  preissegment?: 'einstieg' | 'mittelklasse' | 'premium' | 'gemischt';
  produkteVorgestellt?: boolean;
  interessantestesProdukt?: string;

  // NEU: Wettbewerb
  konkurrenzMarken?: string[];  // z.B. ['Thule', 'Croozer']
  zufriedenheitAktuelleMarken?: 'zufrieden' | 'neutral' | 'unzufrieden' | 'keine';
  exklusivVertrag?: boolean;
  differenzierungswunsch?: boolean;

  // NEU: Geschaeftspotenzial
  ladengroesse?: 'klein' | 'mittel' | 'gross' | 'kette';
  kundenfrequenz?: 'hoch' | 'mittel' | 'niedrig' | 'unbekannt';
  zielgruppen?: ('familien' | 'sportler' | 'pendler' | 'senioren')[];
  eBikeFokus?: boolean;
  saisonalitaet?: 'wartet_fruehling' | 'jetzt_saison' | 'ganzjaehrig';

  // NEU: Vertriebschancen
  angefragteUnterlagen?: ('katalog' | 'preisliste' | 'konditionen' | 'muster')[];
  abschlusschance?: number;  // 0-100
  naechsterSchrittFaellig?: string;  // Datum

  // NEU: KI-generierte Insights
  kiAnalyse?: KIAnalyse;

  // NEU: Kontakthistorie
  kontaktHistorie?: KontaktHistorieEintrag[];

  // NEU: Gespraechsnotizen aus KI-Chat
  gespraechsNotizen?: string;
}

export interface Shop {
  id: number;
  _id?: string;
  slug: string;
  name: string;
  typ: 'Fahrrad' | 'Baby';
  adresse: string;
  stadt: string;
  stadtteil: string;
  plz: string;
  telefon: string;
  email: string;
  website: string;
  bewertung: number;
  anzahlBewertungen: number;
  lat: number;
  lng: number;
  route: number;
  prioritaet: 'A' | 'B' | 'C';
  firma: string;
  geschaeftsfuehrer: string;
  marken: string[];
  schwerpunkte: string[];
  vertrieb?: Vertrieb;
}

export interface FilterState {
  search: string;
  typ: string;
  prioritaet: string;
  stadt: string;
  stadtteil: string;
  schwerpunkt: string;
}

// ============================================
// KI-Chat Interfaces
// ============================================

// Konkurrenz-Marken Konfiguration
export interface KonkurrenzMarke {
  name: string;
  segment: 'premium' | 'mittel-premium' | 'mittel' | 'einstieg-mittel' | 'einstieg';
  warnung: string;
}

export const KONKURRENZ_MARKEN: Record<string, KonkurrenzMarke> = {
  thule: {
    name: 'Thule',
    segment: 'premium',
    warnung: 'Premium-Konkurrent! Auf Preis-Leistung fokussieren.'
  },
  croozer: {
    name: 'Croozer',
    segment: 'premium',
    warnung: 'Deutscher Hersteller im gleichen Segment. Alleinstellungsmerkmale betonen.'
  },
  burley: {
    name: 'Burley',
    segment: 'mittel-premium',
    warnung: 'Amerikanische Marke mit gutem Ruf. Lokale Verfuegbarkeit als Vorteil.'
  },
  qeridoo: {
    name: 'Qeridoo',
    segment: 'mittel',
    warnung: 'Preis-Leistungs-Konkurrent. Qualitaetsvorteile hervorheben.'
  },
  hamax: {
    name: 'Hamax',
    segment: 'einstieg-mittel',
    warnung: 'Nordische Marke, bekannt fuer Kindersitze. Anhaenger-Expertise betonen.'
  }
};

// Chat-Nachricht
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  toolCalls?: ToolCall[];
  pendingAction?: PendingAction;
}

// Tool-Aufruf
export interface ToolCall {
  name: string;
  input: Record<string, unknown>;
  output: Record<string, unknown>;
}

// Aktion die Bestaetigung erfordert
export interface PendingAction {
  tool: string;
  input: Record<string, unknown>;
  id: string;
}

// AI Chat API Request
export interface AIChatRequest {
  message: string;
  conversationHistory?: ChatMessage[];
  shopContext?: Shop | null;
  confirmedAction?: PendingAction | null;
}

// AI Chat API Response
export interface AIChatResponse {
  success: boolean;
  response: string;
  pendingAction?: PendingAction;
  requiresConfirmation: boolean;
  toolResults?: ToolCall[];
  error?: string;
}

// ============================================
// Termin Interface
// ============================================

export interface Termin {
  _id?: string;
  shopId: string;
  shopName: string;
  shopSlug: string;

  datum: string;
  uhrzeit: string;
  art: 'erstbesuch' | 'produktpraesentation' | 'vertragsabschluss' | 'nachfassen' | 'sonstiges';
  status: 'geplant' | 'durchgefuehrt' | 'abgesagt' | 'verschoben';

  kontaktperson: string;
  notizen: string;
  ergebnis?: string;

  folgeterminDatum?: string;
  route: number;

  erstelltVon: 'ki' | 'manuell';
  createdAt: string;
  updatedAt: string;
}
