import mongoose, { Schema, Document, Model } from 'mongoose';

// Gespraechspartner Sub-Interface
export interface IGespraechspartner {
  name: string;
  position: 'inhaber' | 'einkauf' | 'verkaeufer' | 'andere';
  istEntscheider: boolean;
}

// Anhaenger-Typ Interesse Sub-Interface
export interface IAnhaengerTypInteresse {
  kinderanhaenger: boolean;
  lastenanhaenger: boolean;
}

// Kontakt-Historie Eintrag Sub-Interface
export interface IKontaktHistorieEintrag {
  datum: Date;
  typ: 'besuch' | 'anruf' | 'email';
  zusammenfassung: string;
  erstelltVon: 'ki' | 'manuell';
}

// KI-Analyse Sub-Interface
export interface IKIAnalyse {
  wettbewerbsrisiko: 'hoch' | 'mittel' | 'niedrig';
  potenzialScore: number;
  empfohleneAktion: string;
  warnungen: string[];
  naechsteKontaktEmpfehlung: Date | null;
}

// Erweitertes Vertrieb Interface
export interface IVertrieb {
  // Bestehende Felder (BANT)
  interesse: 'ja' | 'nein' | 'vielleicht' | null;
  terminDatum: Date | null;
  budgetVorhanden: 'ja' | 'nein' | 'unbekannt' | null;
  entscheiderGesprochen: boolean | null;
  naechsterSchritt: string;
  zuletztAktualisiert: Date | null;

  // NEU: Gespraechskontext
  gespraechspartner?: IGespraechspartner;
  gespraechsAtmosphaere?: 'sehr_offen' | 'neutral' | 'zurueckhaltend' | 'ablehnend';
  gespraechsDauer?: 'unter_5' | '5_15' | '15_30' | 'ueber_30';

  // NEU: Produktinteresse
  anhaengerTypInteresse?: IAnhaengerTypInteresse;
  preissegment?: 'einstieg' | 'mittelklasse' | 'premium' | 'gemischt';
  produkteVorgestellt?: boolean;
  interessantestesProdukt?: string;

  // NEU: Wettbewerb
  konkurrenzMarken?: string[];
  zufriedenheitAktuelleMarken?: 'zufrieden' | 'neutral' | 'unzufrieden' | 'keine';
  exklusivVertrag?: boolean;
  differenzierungswunsch?: boolean;

  // NEU: Geschaeftspotenzial
  ladengroesse?: 'klein' | 'mittel' | 'gross' | 'kette';
  kundenfrequenz?: 'hoch' | 'mittel' | 'niedrig' | 'unbekannt';
  zielgruppen?: string[];
  eBikeFokus?: boolean;
  saisonalitaet?: 'wartet_fruehling' | 'jetzt_saison' | 'ganzjaehrig';

  // NEU: Vertriebschancen
  angefragteUnterlagen?: string[];
  abschlusschance?: number;
  naechsterSchrittFaellig?: Date;

  // NEU: KI-generierte Insights
  kiAnalyse?: IKIAnalyse;

  // NEU: Kontakthistorie
  kontaktHistorie?: IKontaktHistorieEintrag[];

  // NEU: Gespraechsnotizen
  gespraechsNotizen?: string;
}

export interface IShop {
  name: string;
  slug: string;
  typ: 'Fahrrad' | 'Baby';
  prioritaet: 'A' | 'B' | 'C';
  adresse: string;
  stadt: string;
  stadtteil: string;
  plz: string;
  telefon: string;
  email: string;
  website: string;
  geschaeftsfuehrer: string;
  bewertung: number;
  anzahlBewertungen: number;
  schwerpunkte: string[];
  marken: string[];
  route: number;
  lat: number;
  lng: number;
  notizen: string;
  status: 'aktiv' | 'inaktiv' | 'kontaktiert' | 'kunde';
  letzterKontakt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
  isCustom: boolean;
  vertrieb: IVertrieb;
}

export interface IShopDocument extends IShop, Document {}

const ShopSchema = new Schema(
  {
    name: { type: String, required: true, index: true },
    slug: { type: String, required: true, unique: true },
    typ: { type: String, enum: ['Fahrrad', 'Baby'], default: 'Fahrrad' },
    prioritaet: { type: String, enum: ['A', 'B', 'C'], default: 'C' },
    adresse: { type: String, required: true },
    stadt: { type: String, required: true, index: true, default: 'Köln' },
    stadtteil: { type: String, required: true, index: true },
    plz: { type: String, default: '' },
    telefon: { type: String, default: '-' },
    email: { type: String, default: '-' },
    website: { type: String, default: '-' },
    geschaeftsfuehrer: { type: String, default: '-' },
    bewertung: { type: Number, default: 0 },
    anzahlBewertungen: { type: Number, default: 0 },
    schwerpunkte: [{ type: String }],
    marken: [{ type: String }],
    route: { type: Number, default: 0 },
    lat: { type: Number, default: 0 },
    lng: { type: Number, default: 0 },
    notizen: { type: String, default: '' },
    status: {
      type: String,
      enum: ['aktiv', 'inaktiv', 'kontaktiert', 'kunde'],
      default: 'aktiv'
    },
    letzterKontakt: { type: Date, default: null },
    createdBy: { type: String, default: 'system' },
    isCustom: { type: Boolean, default: false },
    vertrieb: {
      // Bestehende BANT-Felder
      interesse: {
        type: String,
        enum: ['ja', 'nein', 'vielleicht', null],
        default: null
      },
      terminDatum: { type: Date, default: null },
      budgetVorhanden: {
        type: String,
        enum: ['ja', 'nein', 'unbekannt', null],
        default: null
      },
      entscheiderGesprochen: { type: Boolean, default: null },
      naechsterSchritt: { type: String, default: '' },
      zuletztAktualisiert: { type: Date, default: null },

      // NEU: Gespraechskontext
      gespraechspartner: {
        name: { type: String, default: '' },
        position: {
          type: String,
          enum: ['inhaber', 'einkauf', 'verkaeufer', 'andere', null],
          default: null
        },
        istEntscheider: { type: Boolean, default: null }
      },
      gespraechsAtmosphaere: {
        type: String,
        enum: ['sehr_offen', 'neutral', 'zurueckhaltend', 'ablehnend', null],
        default: null
      },
      gespraechsDauer: {
        type: String,
        enum: ['unter_5', '5_15', '15_30', 'ueber_30', null],
        default: null
      },

      // NEU: Produktinteresse
      anhaengerTypInteresse: {
        kinderanhaenger: { type: Boolean, default: null },
        lastenanhaenger: { type: Boolean, default: null }
      },
      preissegment: {
        type: String,
        enum: ['einstieg', 'mittelklasse', 'premium', 'gemischt', null],
        default: null
      },
      produkteVorgestellt: { type: Boolean, default: null },
      interessantestesProdukt: { type: String, default: '' },

      // NEU: Wettbewerb
      konkurrenzMarken: [{ type: String }],
      zufriedenheitAktuelleMarken: {
        type: String,
        enum: ['zufrieden', 'neutral', 'unzufrieden', 'keine', null],
        default: null
      },
      exklusivVertrag: { type: Boolean, default: null },
      differenzierungswunsch: { type: Boolean, default: null },

      // NEU: Geschaeftspotenzial
      ladengroesse: {
        type: String,
        enum: ['klein', 'mittel', 'gross', 'kette', null],
        default: null
      },
      kundenfrequenz: {
        type: String,
        enum: ['hoch', 'mittel', 'niedrig', 'unbekannt', null],
        default: null
      },
      zielgruppen: [{ type: String }],
      eBikeFokus: { type: Boolean, default: null },
      saisonalitaet: {
        type: String,
        enum: ['wartet_fruehling', 'jetzt_saison', 'ganzjaehrig', null],
        default: null
      },

      // NEU: Vertriebschancen
      angefragteUnterlagen: [{ type: String }],
      abschlusschance: { type: Number, min: 0, max: 100, default: null },
      naechsterSchrittFaellig: { type: Date, default: null },

      // NEU: KI-generierte Insights
      kiAnalyse: {
        wettbewerbsrisiko: {
          type: String,
          enum: ['hoch', 'mittel', 'niedrig', null],
          default: null
        },
        potenzialScore: { type: Number, min: 0, max: 100, default: null },
        empfohleneAktion: { type: String, default: '' },
        warnungen: [{ type: String }],
        naechsteKontaktEmpfehlung: { type: Date, default: null }
      },

      // NEU: Kontakthistorie
      kontaktHistorie: [{
        datum: { type: Date, required: true },
        typ: {
          type: String,
          enum: ['besuch', 'anruf', 'email'],
          required: true
        },
        zusammenfassung: { type: String, required: true },
        erstelltVon: {
          type: String,
          enum: ['ki', 'manuell'],
          default: 'manuell'
        }
      }],

      // NEU: Gespraechsnotizen
      gespraechsNotizen: { type: String, default: '' }
    },
  },
  {
    timestamps: true,
  }
);

// Text search index
ShopSchema.index({
  name: 'text',
  adresse: 'text',
  geschaeftsfuehrer: 'text',
  stadtteil: 'text'
});

// Compound indexes for common queries
ShopSchema.index({ typ: 1, prioritaet: 1 });
ShopSchema.index({ stadt: 1, stadtteil: 1 });
ShopSchema.index({ stadtteil: 1, prioritaet: 1 });
ShopSchema.index({ route: 1 });

// Helper function to generate slug
export function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[äöüß]/g, (match: string) => {
      const map: Record<string, string> = { 'ä': 'ae', 'ö': 'oe', 'ü': 'ue', 'ß': 'ss' };
      return map[match] || match;
    })
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

// Prevent model recompilation in development
const Shop: Model<IShopDocument> = mongoose.models.Shop || mongoose.model<IShopDocument>('Shop', ShopSchema);

export default Shop;
