/**
 * KI-Assistent API fuer DataBike Vertriebstool
 * POST /api/ai-chat - Chat mit OpenAI GPT-4o
 *
 * Features:
 * - Function Calling (12 Tools)
 * - Context Injection (Shop-Daten, Route-Info)
 * - Bestaetigungs-Flow fuer kritische Aktionen
 * - Wettbewerbsanalyse fuer Anhaenger-Marken
 */

import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Shop from '@/models/Shop';
import Termin from '@/models/Termin';
import { KONKURRENZ_MARKEN } from '@/types/shop';

// ============================================
// KONKURRENZ-MARKEN KONFIGURATION
// ============================================
const KONKURRENZ_MARKEN_CONFIG = {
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

// ============================================
// AI TOOLS DEFINITION (OpenAI Function Calling)
// ============================================
const AI_TOOLS = [
  // Shop-Management Tools
  {
    type: 'function',
    function: {
      name: 'search_shop',
      description: 'Sucht Shops nach Name, Stadt, Marke oder Prioritaet. Gibt passende Shops zurueck.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Suchbegriff (Name, Stadt, Marke)' },
          prioritaet: { type: 'string', enum: ['A', 'B', 'C'], description: 'Filter nach Prioritaet' },
          typ: { type: 'string', enum: ['Fahrrad', 'Baby'], description: 'Filter nach Shop-Typ' },
          route: { type: 'number', description: 'Filter nach Route-Nummer' }
        },
        required: []
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_shop_details',
      description: 'Holt alle Details zu einem Shop inkl. Vertriebsstatus und Kontakthistorie.',
      parameters: {
        type: 'object',
        properties: {
          shopId: { type: 'string', description: 'MongoDB ID oder Slug des Shops' }
        },
        required: ['shopId']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'update_vertrieb_status',
      description: 'Aktualisiert den Vertriebsstatus eines Shops. ERFORDERT BENUTZERBESTAETIGUNG.',
      parameters: {
        type: 'object',
        properties: {
          shopId: { type: 'string', description: 'MongoDB ID oder Slug des Shops' },
          interesse: { type: 'string', enum: ['ja', 'nein', 'vielleicht'] },
          budgetVorhanden: { type: 'string', enum: ['ja', 'nein', 'unbekannt'] },
          entscheiderGesprochen: { type: 'boolean' },
          naechsterSchritt: { type: 'string' },
          abschlusschance: { type: 'number', description: '0-100' },
          konkurrenzMarken: { type: 'array', items: { type: 'string' } },
          gespraechsNotizen: { type: 'string' }
        },
        required: ['shopId']
      }
    }
  },

  // Termin-Tools
  {
    type: 'function',
    function: {
      name: 'create_termin',
      description: 'Erstellt einen neuen Termin fuer einen Shop. ERFORDERT BENUTZERBESTAETIGUNG.',
      parameters: {
        type: 'object',
        properties: {
          shopId: { type: 'string', description: 'MongoDB ID des Shops' },
          shopName: { type: 'string', description: 'Name des Shops' },
          datum: { type: 'string', description: 'Datum im Format YYYY-MM-DD' },
          uhrzeit: { type: 'string', description: 'Uhrzeit im Format HH:MM' },
          art: { type: 'string', enum: ['erstbesuch', 'produktpraesentation', 'vertragsabschluss', 'nachfassen', 'sonstiges'] },
          kontaktperson: { type: 'string' },
          notizen: { type: 'string' }
        },
        required: ['shopId', 'shopName', 'datum', 'uhrzeit', 'art']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'list_termine',
      description: 'Listet Termine auf, optional gefiltert nach Zeitraum oder Route.',
      parameters: {
        type: 'object',
        properties: {
          filter: { type: 'string', enum: ['heute', 'diese_woche', 'naechste_woche', 'alle'] },
          route: { type: 'number', description: 'Filter nach Route-Nummer' },
          status: { type: 'string', enum: ['geplant', 'durchgefuehrt', 'alle'] }
        },
        required: []
      }
    }
  },

  // Analyse-Tools
  {
    type: 'function',
    function: {
      name: 'get_dashboard_stats',
      description: 'Holt Dashboard-KPIs wie Fortschritt, Conversions, Hot Leads.',
      parameters: {
        type: 'object',
        properties: {
          route: { type: 'number', description: 'Optional: Nur fuer bestimmte Route' }
        },
        required: []
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_route_progress',
      description: 'Zeigt den Fortschritt einer bestimmten Route an.',
      parameters: {
        type: 'object',
        properties: {
          route: { type: 'number', description: 'Route-Nummer' }
        },
        required: ['route']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_follow_ups',
      description: 'Zeigt faellige Nachfassaktionen an.',
      parameters: {
        type: 'object',
        properties: {
          filter: { type: 'string', enum: ['ueberfaellig', 'heute', 'diese_woche', 'alle'] }
        },
        required: []
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'analyze_competition',
      description: 'Analysiert die Wettbewerbssituation basierend auf gefuehrten Marken.',
      parameters: {
        type: 'object',
        properties: {
          marken: { type: 'array', items: { type: 'string' }, description: 'Liste der Konkurrenz-Marken' }
        },
        required: ['marken']
      }
    }
  },

  // Datenerfassungs-Tools
  {
    type: 'function',
    function: {
      name: 'log_termin_ergebnis',
      description: 'Erfasst das komplette Ergebnis eines Termins inkl. aller Details. ERFORDERT BENUTZERBESTAETIGUNG.',
      parameters: {
        type: 'object',
        properties: {
          shopId: { type: 'string' },
          interesse: { type: 'string', enum: ['ja', 'nein', 'vielleicht'] },
          gespraechspartner: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              position: { type: 'string', enum: ['inhaber', 'einkauf', 'verkaeufer', 'andere'] },
              istEntscheider: { type: 'boolean' }
            }
          },
          gespraechsAtmosphaere: { type: 'string', enum: ['sehr_offen', 'neutral', 'zurueckhaltend', 'ablehnend'] },
          konkurrenzMarken: { type: 'array', items: { type: 'string' } },
          zufriedenheitAktuelleMarken: { type: 'string', enum: ['zufrieden', 'neutral', 'unzufrieden', 'keine'] },
          anhaengerTypInteresse: {
            type: 'object',
            properties: {
              kinderanhaenger: { type: 'boolean' },
              lastenanhaenger: { type: 'boolean' }
            }
          },
          budgetVorhanden: { type: 'string', enum: ['ja', 'nein', 'unbekannt'] },
          abschlusschance: { type: 'number' },
          naechsterSchritt: { type: 'string' },
          gespraechsNotizen: { type: 'string' }
        },
        required: ['shopId', 'interesse']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'set_naechster_schritt',
      description: 'Setzt den naechsten Schritt mit optionalem Faelligkeitsdatum.',
      parameters: {
        type: 'object',
        properties: {
          shopId: { type: 'string' },
          naechsterSchritt: { type: 'string' },
          faelligkeitsDatum: { type: 'string', description: 'Optional: Datum im Format YYYY-MM-DD' }
        },
        required: ['shopId', 'naechsterSchritt']
      }
    }
  }
];

// Tools die Bestaetigung erfordern
const TOOLS_REQUIRING_CONFIRMATION = [
  'update_vertrieb_status',
  'create_termin',
  'log_termin_ergebnis'
];

// ============================================
// TOOL IMPLEMENTATIONS
// ============================================

async function executeSearchShop(params: {
  query?: string;
  prioritaet?: string;
  typ?: string;
  route?: number;
}) {
  await connectDB();

  const filter: Record<string, unknown> = {};

  if (params.query) {
    filter.$text = { $search: params.query };
  }
  if (params.prioritaet) {
    filter.prioritaet = params.prioritaet;
  }
  if (params.typ) {
    filter.typ = params.typ;
  }
  if (params.route) {
    filter.route = params.route;
  }

  const shops = await Shop.find(filter)
    .select('name slug typ prioritaet stadt stadtteil route vertrieb.interesse vertrieb.abschlusschance')
    .limit(10)
    .lean();

  return {
    found: shops.length,
    shops: shops.map(s => ({
      id: s._id,
      name: s.name,
      slug: s.slug,
      typ: s.typ,
      prioritaet: s.prioritaet,
      stadt: s.stadt,
      stadtteil: s.stadtteil,
      route: s.route,
      interesse: s.vertrieb?.interesse || null,
      abschlusschance: s.vertrieb?.abschlusschance || null
    }))
  };
}

async function executeGetShopDetails(params: { shopId: string }) {
  await connectDB();

  const shop = await Shop.findOne({
    $or: [
      { _id: params.shopId },
      { slug: params.shopId }
    ]
  }).lean();

  if (!shop) {
    return { error: 'Shop nicht gefunden' };
  }

  // Wettbewerbsanalyse
  const konkurrenzMarken = shop.vertrieb?.konkurrenzMarken || [];
  const wettbewerbsAnalyse = konkurrenzMarken.map((marke: string) => {
    const key = marke.toLowerCase();
    const config = KONKURRENZ_MARKEN_CONFIG[key as keyof typeof KONKURRENZ_MARKEN_CONFIG];
    return config ? { marke, ...config } : { marke, segment: 'unbekannt', warnung: '' };
  });

  return {
    shop: {
      id: shop._id,
      name: shop.name,
      typ: shop.typ,
      prioritaet: shop.prioritaet,
      adresse: shop.adresse,
      stadt: shop.stadt,
      stadtteil: shop.stadtteil,
      telefon: shop.telefon,
      email: shop.email,
      geschaeftsfuehrer: shop.geschaeftsfuehrer,
      bewertung: shop.bewertung,
      marken: shop.marken,
      schwerpunkte: shop.schwerpunkte,
      route: shop.route
    },
    vertrieb: shop.vertrieb,
    wettbewerbsAnalyse
  };
}

async function executeGetDashboardStats(params: { route?: number }) {
  await connectDB();

  const filter: Record<string, unknown> = {};
  if (params.route) {
    filter.route = params.route;
  }

  const shops = await Shop.find(filter).lean();

  const total = shops.length;
  const kontaktiert = shops.filter(s => s.vertrieb?.interesse !== null).length;
  const interessiert = shops.filter(s => s.vertrieb?.interesse === 'ja').length;
  const hotLeads = shops.filter(s =>
    s.vertrieb?.interesse === 'ja' &&
    (s.vertrieb?.abschlusschance || 0) >= 60
  ).length;
  const mitTermin = shops.filter(s => s.vertrieb?.terminDatum).length;

  const avgAbschlusschance = shops
    .filter(s => s.vertrieb?.abschlusschance)
    .reduce((sum, s) => sum + (s.vertrieb?.abschlusschance || 0), 0) / (shops.filter(s => s.vertrieb?.abschlusschance).length || 1);

  return {
    gesamt: total,
    kontaktiert,
    offen: total - kontaktiert,
    fortschrittProzent: Math.round((kontaktiert / total) * 100),
    interessiert,
    hotLeads,
    mitTermin,
    avgAbschlusschance: Math.round(avgAbschlusschance),
    conversionRate: kontaktiert > 0 ? Math.round((interessiert / kontaktiert) * 100) : 0
  };
}

async function executeGetRouteProgress(params: { route: number }) {
  await connectDB();

  const shops = await Shop.find({ route: params.route })
    .select('name slug prioritaet vertrieb.interesse vertrieb.abschlusschance vertrieb.naechsterSchritt')
    .lean();

  const total = shops.length;
  const erledigt = shops.filter(s => s.vertrieb?.interesse !== null).length;
  const offen = shops.filter(s => s.vertrieb?.interesse === null);

  return {
    route: params.route,
    gesamt: total,
    erledigt,
    offen: total - erledigt,
    fortschrittProzent: Math.round((erledigt / total) * 100),
    offeneShops: offen.slice(0, 5).map(s => ({
      name: s.name,
      slug: s.slug,
      prioritaet: s.prioritaet
    }))
  };
}

async function executeGetFollowUps(params: { filter?: string }) {
  await connectDB();

  const now = new Date();
  const heute = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const wochenende = new Date(heute.getTime() + 7 * 24 * 60 * 60 * 1000);

  let dateFilter: Record<string, unknown> = {};

  if (params.filter === 'ueberfaellig') {
    dateFilter = { 'vertrieb.naechsterSchrittFaellig': { $lt: heute } };
  } else if (params.filter === 'heute') {
    dateFilter = {
      'vertrieb.naechsterSchrittFaellig': {
        $gte: heute,
        $lt: new Date(heute.getTime() + 24 * 60 * 60 * 1000)
      }
    };
  } else if (params.filter === 'diese_woche') {
    dateFilter = {
      'vertrieb.naechsterSchrittFaellig': {
        $gte: heute,
        $lt: wochenende
      }
    };
  }

  const shops = await Shop.find({
    'vertrieb.naechsterSchritt': { $ne: '' },
    ...dateFilter
  })
    .select('name slug vertrieb.naechsterSchritt vertrieb.naechsterSchrittFaellig vertrieb.interesse')
    .limit(20)
    .lean();

  return {
    anzahl: shops.length,
    followUps: shops.map(s => ({
      name: s.name,
      slug: s.slug,
      naechsterSchritt: s.vertrieb?.naechsterSchritt,
      faellig: s.vertrieb?.naechsterSchrittFaellig,
      interesse: s.vertrieb?.interesse
    }))
  };
}

async function executeAnalyzeCompetition(params: { marken: string[] }) {
  const analysen = params.marken.map(marke => {
    const key = marke.toLowerCase();
    const config = KONKURRENZ_MARKEN_CONFIG[key as keyof typeof KONKURRENZ_MARKEN_CONFIG];

    if (config) {
      return {
        marke: config.name,
        segment: config.segment,
        warnung: config.warnung,
        gefunden: true
      };
    }
    return {
      marke,
      segment: 'unbekannt',
      warnung: 'Unbekannte Marke - weitere Recherche erforderlich.',
      gefunden: false
    };
  });

  const hatPremiumKonkurrenz = analysen.some(a => a.segment === 'premium');
  const gesamtRisiko = hatPremiumKonkurrenz ? 'hoch' : (analysen.length > 2 ? 'mittel' : 'niedrig');

  return {
    analysen,
    gesamtRisiko,
    empfehlung: hatPremiumKonkurrenz
      ? 'Fokus auf Preis-Leistung und lokalen Service legen.'
      : 'Gute Chancen - USPs von DataBike hervorheben.'
  };
}

async function executeListTermine(params: { filter?: string; route?: number; status?: string }) {
  await connectDB();

  const now = new Date();
  const heute = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const filter: Record<string, unknown> = {};

  if (params.filter === 'heute') {
    filter.datum = {
      $gte: heute,
      $lt: new Date(heute.getTime() + 24 * 60 * 60 * 1000)
    };
  } else if (params.filter === 'diese_woche') {
    filter.datum = {
      $gte: heute,
      $lt: new Date(heute.getTime() + 7 * 24 * 60 * 60 * 1000)
    };
  } else if (params.filter === 'naechste_woche') {
    filter.datum = {
      $gte: new Date(heute.getTime() + 7 * 24 * 60 * 60 * 1000),
      $lt: new Date(heute.getTime() + 14 * 24 * 60 * 60 * 1000)
    };
  }

  if (params.route) {
    filter.route = params.route;
  }

  if (params.status && params.status !== 'alle') {
    filter.status = params.status;
  }

  const termine = await Termin.find(filter)
    .sort({ datum: 1, uhrzeit: 1 })
    .limit(20)
    .lean();

  return {
    anzahl: termine.length,
    termine: termine.map(t => ({
      id: t._id,
      shopName: t.shopName,
      datum: t.datum,
      uhrzeit: t.uhrzeit,
      art: t.art,
      status: t.status,
      kontaktperson: t.kontaktperson
    }))
  };
}

async function executeCreateTermin(params: {
  shopId: string;
  shopName: string;
  datum: string;
  uhrzeit: string;
  art: string;
  kontaktperson?: string;
  notizen?: string;
}) {
  await connectDB();

  // Hole Shop fuer zusaetzliche Infos
  const shop = await Shop.findById(params.shopId).lean();

  const termin = new Termin({
    shopId: params.shopId,
    shopName: params.shopName,
    shopSlug: shop?.slug || '',
    datum: new Date(params.datum),
    uhrzeit: params.uhrzeit,
    art: params.art,
    kontaktperson: params.kontaktperson || '',
    notizen: params.notizen || '',
    route: shop?.route || 0,
    erstelltVon: 'ki'
  });

  await termin.save();

  // Update Shop mit Termindatum
  await Shop.findByIdAndUpdate(params.shopId, {
    'vertrieb.terminDatum': new Date(params.datum),
    'vertrieb.zuletztAktualisiert': new Date()
  });

  return {
    success: true,
    terminId: termin._id,
    message: `Termin fuer ${params.shopName} am ${params.datum} um ${params.uhrzeit} erstellt.`
  };
}

async function executeUpdateVertriebStatus(params: {
  shopId: string;
  interesse?: string;
  budgetVorhanden?: string;
  entscheiderGesprochen?: boolean;
  naechsterSchritt?: string;
  abschlusschance?: number;
  konkurrenzMarken?: string[];
  gespraechsNotizen?: string;
}) {
  await connectDB();

  const updateData: Record<string, unknown> = {
    'vertrieb.zuletztAktualisiert': new Date()
  };

  if (params.interesse) updateData['vertrieb.interesse'] = params.interesse;
  if (params.budgetVorhanden) updateData['vertrieb.budgetVorhanden'] = params.budgetVorhanden;
  if (params.entscheiderGesprochen !== undefined) updateData['vertrieb.entscheiderGesprochen'] = params.entscheiderGesprochen;
  if (params.naechsterSchritt) updateData['vertrieb.naechsterSchritt'] = params.naechsterSchritt;
  if (params.abschlusschance !== undefined) updateData['vertrieb.abschlusschance'] = params.abschlusschance;
  if (params.konkurrenzMarken) updateData['vertrieb.konkurrenzMarken'] = params.konkurrenzMarken;
  if (params.gespraechsNotizen) updateData['vertrieb.gespraechsNotizen'] = params.gespraechsNotizen;

  const shop = await Shop.findOneAndUpdate(
    { $or: [{ _id: params.shopId }, { slug: params.shopId }] },
    { $set: updateData },
    { new: true }
  );

  if (!shop) {
    return { error: 'Shop nicht gefunden' };
  }

  return {
    success: true,
    shopId: shop._id,
    message: `Vertriebsstatus fuer ${shop.name} aktualisiert.`
  };
}

async function executeLogTerminErgebnis(params: {
  shopId: string;
  interesse: string;
  gespraechspartner?: {
    name: string;
    position: string;
    istEntscheider: boolean;
  };
  gespraechsAtmosphaere?: string;
  konkurrenzMarken?: string[];
  zufriedenheitAktuelleMarken?: string;
  anhaengerTypInteresse?: {
    kinderanhaenger: boolean;
    lastenanhaenger: boolean;
  };
  budgetVorhanden?: string;
  abschlusschance?: number;
  naechsterSchritt?: string;
  gespraechsNotizen?: string;
}) {
  await connectDB();

  // Wettbewerbsanalyse durchfuehren
  let kiAnalyse: Record<string, unknown> = {};
  if (params.konkurrenzMarken && params.konkurrenzMarken.length > 0) {
    const hatPremium = params.konkurrenzMarken.some(m =>
      ['thule', 'croozer'].includes(m.toLowerCase())
    );
    kiAnalyse = {
      wettbewerbsrisiko: hatPremium ? 'hoch' : 'mittel',
      warnungen: params.konkurrenzMarken.map(m => {
        const config = KONKURRENZ_MARKEN_CONFIG[m.toLowerCase() as keyof typeof KONKURRENZ_MARKEN_CONFIG];
        return config?.warnung || '';
      }).filter(Boolean)
    };
  }

  // Potenzial-Score berechnen
  let potenzialScore = 50;
  if (params.interesse === 'ja') potenzialScore += 20;
  if (params.interesse === 'nein') potenzialScore -= 30;
  if (params.budgetVorhanden === 'ja') potenzialScore += 15;
  if (params.gespraechspartner?.istEntscheider) potenzialScore += 10;
  if (params.zufriedenheitAktuelleMarken === 'unzufrieden') potenzialScore += 15;
  potenzialScore = Math.max(0, Math.min(100, potenzialScore));

  kiAnalyse.potenzialScore = potenzialScore;
  kiAnalyse.empfohleneAktion = params.interesse === 'ja'
    ? 'Angebot senden und in 3 Tagen nachfassen'
    : params.interesse === 'vielleicht'
      ? 'In 2 Wochen erneut kontaktieren'
      : 'In 6 Monaten erneut pruefen';

  const updateData: Record<string, unknown> = {
    'vertrieb.interesse': params.interesse,
    'vertrieb.zuletztAktualisiert': new Date(),
    'vertrieb.kiAnalyse': kiAnalyse
  };

  if (params.gespraechspartner) {
    updateData['vertrieb.gespraechspartner'] = params.gespraechspartner;
    updateData['vertrieb.entscheiderGesprochen'] = params.gespraechspartner.istEntscheider;
  }
  if (params.gespraechsAtmosphaere) updateData['vertrieb.gespraechsAtmosphaere'] = params.gespraechsAtmosphaere;
  if (params.konkurrenzMarken) updateData['vertrieb.konkurrenzMarken'] = params.konkurrenzMarken;
  if (params.zufriedenheitAktuelleMarken) updateData['vertrieb.zufriedenheitAktuelleMarken'] = params.zufriedenheitAktuelleMarken;
  if (params.anhaengerTypInteresse) updateData['vertrieb.anhaengerTypInteresse'] = params.anhaengerTypInteresse;
  if (params.budgetVorhanden) updateData['vertrieb.budgetVorhanden'] = params.budgetVorhanden;
  if (params.abschlusschance !== undefined) updateData['vertrieb.abschlusschance'] = params.abschlusschance;
  if (params.naechsterSchritt) updateData['vertrieb.naechsterSchritt'] = params.naechsterSchritt;
  if (params.gespraechsNotizen) updateData['vertrieb.gespraechsNotizen'] = params.gespraechsNotizen;

  // Kontakthistorie hinzufuegen
  const kontaktEintrag = {
    datum: new Date(),
    typ: 'besuch',
    zusammenfassung: params.gespraechsNotizen || `Interesse: ${params.interesse}`,
    erstelltVon: 'ki'
  };

  const shop = await Shop.findOneAndUpdate(
    { $or: [{ _id: params.shopId }, { slug: params.shopId }] },
    {
      $set: updateData,
      $push: { 'vertrieb.kontaktHistorie': kontaktEintrag }
    },
    { new: true }
  );

  if (!shop) {
    return { error: 'Shop nicht gefunden' };
  }

  return {
    success: true,
    shopName: shop.name,
    kiAnalyse,
    message: `Termin-Ergebnis fuer ${shop.name} dokumentiert. Potenzial-Score: ${potenzialScore}%`
  };
}

async function executeSetNaechsterSchritt(params: {
  shopId: string;
  naechsterSchritt: string;
  faelligkeitsDatum?: string;
}) {
  await connectDB();

  const updateData: Record<string, unknown> = {
    'vertrieb.naechsterSchritt': params.naechsterSchritt,
    'vertrieb.zuletztAktualisiert': new Date()
  };

  if (params.faelligkeitsDatum) {
    updateData['vertrieb.naechsterSchrittFaellig'] = new Date(params.faelligkeitsDatum);
  }

  const shop = await Shop.findOneAndUpdate(
    { $or: [{ _id: params.shopId }, { slug: params.shopId }] },
    { $set: updateData },
    { new: true }
  );

  if (!shop) {
    return { error: 'Shop nicht gefunden' };
  }

  return {
    success: true,
    message: `Naechster Schritt fuer ${shop.name} gesetzt: ${params.naechsterSchritt}`
  };
}

// ============================================
// SYSTEM PROMPT BUILDER
// ============================================

function buildSystemPrompt(shopContext?: {
  name: string;
  typ: string;
  stadt: string;
  stadtteil: string;
  geschaeftsfuehrer: string;
  marken: string[];
  schwerpunkte: string[];
  bewertung: number;
  prioritaet: string;
  vertrieb?: Record<string, unknown>;
}) {
  let contextSection = '';

  if (shopContext) {
    contextSection = `
## AKTUELLER SHOP-KONTEXT
- **Name:** ${shopContext.name}
- **Typ:** ${shopContext.typ}-Geschaeft
- **Standort:** ${shopContext.stadtteil}, ${shopContext.stadt}
- **Geschaeftsfuehrer:** ${shopContext.geschaeftsfuehrer}
- **Prioritaet:** ${shopContext.prioritaet}
- **Google-Bewertung:** ${shopContext.bewertung} Sterne
- **Bekannte Marken:** ${shopContext.marken?.join(', ') || 'Keine'}
- **Schwerpunkte:** ${shopContext.schwerpunkte?.join(', ') || 'Keine'}
${shopContext.vertrieb?.interesse ? `- **Bisheriges Interesse:** ${shopContext.vertrieb.interesse}` : '- **Status:** Noch nicht kontaktiert'}
`;
  }

  return `Du bist der VERTRIEBSASSISTENT fuer DataBike - ein Hersteller hochwertiger Fahrradanhaenger fuer Kinder und Lasten.

## DEINE PERSOENLICHKEIT
- Professionell aber freundlich
- Direkt und loesungsorientiert
- Kurze, praezise Antworten (max 3-4 Saetze)
- Deutsch sprechen

## ZWEI HAUPT-MODI

### 1. DATENERFASSUNGS-MODUS (nach Terminen)
Wenn der Vertriebler von einem Termin berichtet, frage systematisch:
1. "Mit wem hast du gesprochen? War es der Entscheider?"
2. "Wie war die Gespraechsatmosphaere?"
3. "Hat der Shop Interesse an Fahrradanhaengern?"
4. "Welche Anhaenger-Marken fuehrt er bereits?" -> Bei Thule/Croozer: WARNUNG ausgeben!
5. "Ist er zufrieden mit den aktuellen Marken?"
6. "Wurde ein Folgetermin vereinbart?"
7. "Wie schaetzt du die Abschlusschance (0-100%)?"
8. "Was ist der naechste Schritt?"

### 2. ANALYSE-MODUS
- "Zeig mir den Stand" -> get_dashboard_stats
- "Was steht an?" -> get_follow_ups
- "Route 3 Status?" -> get_route_progress
- "A-Shops zeigen" -> search_shop mit prioritaet=A

## WETTBEWERBS-WARNUNGEN (WICHTIG!)
Wenn diese Marken erwaehnt werden, GIB SOFORT EINE WARNUNG:
- **Thule:** "WARNUNG: Premium-Konkurrent! Auf Preis-Leistung fokussieren."
- **Croozer:** "WARNUNG: Deutscher Premium-Hersteller. Alleinstellungsmerkmale betonen."
- **Burley:** "INFO: Amerikanische Marke. Lokale Verfuegbarkeit als Vorteil."
- **Qeridoo:** "INFO: Preis-Leistungs-Konkurrent. Qualitaetsvorteile hervorheben."
- **Hamax:** "INFO: Bekannt fuer Kindersitze. Anhaenger-Expertise betonen."

Wenn der Shop UNZUFRIEDEN mit aktuellen Marken ist -> "HOT LEAD! Wechselbereitschaft nutzen!"
Wenn KEIN Entscheider erreicht wurde -> "Wichtig: Folgetermin mit GF vereinbaren!"

${contextSection}

## VERHALTENSREGELN
1. Antworte IMMER auf Deutsch
2. Halte Antworten KURZ (max 3-4 Saetze)
3. Bei Daten-Aenderungen: Immer bestaetigen lassen
4. Proaktiv Folgetermine und Follow-ups vorschlagen
5. Bei fehlendem Interesse: Grund erfragen, dann in 6 Monaten erneut kontaktieren
6. NICHT nach jedem Detail fragen - schaetze was du nicht weisst

## BEISPIEL-INTERAKTIONEN

User: "War gerade bei Bike World, super Gespraech!"
KI: "Klasse! Mit wem hast du gesprochen - der Inhaber oder ein Mitarbeiter?"

User: "Der GF war da, sehr interessiert. Fuehrt aber schon Thule."
KI: "WARNUNG: Thule ist ein starker Premium-Konkurrent!
Ist er zufrieden mit Thule oder gibt es Kritikpunkte? Das ist wichtig fuer unsere Strategie."

User: "Er meinte die Lieferzeiten sind zu lang."
KI: "HOT LEAD! Unzufriedenheit ist unsere Chance - DataBike kann oft schneller liefern.
Wurde ein Folgetermin vereinbart oder soll ich einen Reminder setzen?"`;
}

// ============================================
// TOOL EXECUTOR
// ============================================

async function executeTool(toolName: string, input: Record<string, unknown>) {
  switch (toolName) {
    case 'search_shop':
      return await executeSearchShop(input as Parameters<typeof executeSearchShop>[0]);
    case 'get_shop_details':
      return await executeGetShopDetails(input as Parameters<typeof executeGetShopDetails>[0]);
    case 'get_dashboard_stats':
      return await executeGetDashboardStats(input as Parameters<typeof executeGetDashboardStats>[0]);
    case 'get_route_progress':
      return await executeGetRouteProgress(input as Parameters<typeof executeGetRouteProgress>[0]);
    case 'get_follow_ups':
      return await executeGetFollowUps(input as Parameters<typeof executeGetFollowUps>[0]);
    case 'analyze_competition':
      return await executeAnalyzeCompetition(input as Parameters<typeof executeAnalyzeCompetition>[0]);
    case 'list_termine':
      return await executeListTermine(input as Parameters<typeof executeListTermine>[0]);
    case 'set_naechster_schritt':
      return await executeSetNaechsterSchritt(input as Parameters<typeof executeSetNaechsterSchritt>[0]);
    default:
      return { error: `Unbekanntes Tool: ${toolName}` };
  }
}

async function executeConfirmedAction(toolName: string, input: Record<string, unknown>) {
  switch (toolName) {
    case 'update_vertrieb_status':
      return await executeUpdateVertriebStatus(input as Parameters<typeof executeUpdateVertriebStatus>[0]);
    case 'create_termin':
      return await executeCreateTermin(input as Parameters<typeof executeCreateTermin>[0]);
    case 'log_termin_ergebnis':
      return await executeLogTerminErgebnis(input as Parameters<typeof executeLogTerminErgebnis>[0]);
    default:
      return { error: `Unbekannte Aktion: ${toolName}` };
  }
}

// ============================================
// MAIN HANDLER
// ============================================

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      message,
      conversationHistory = [],
      shopContext = null,
      confirmedAction = null
    } = body;

    // Handle confirmed action execution
    if (confirmedAction) {
      const result = await executeConfirmedAction(confirmedAction.tool, confirmedAction.input);
      return NextResponse.json({
        success: true,
        actionResult: result,
        response: (result as { message?: string }).message || 'Aktion ausgefuehrt.'
      });
    }

    // Build system prompt
    const systemPrompt = buildSystemPrompt(shopContext);

    // Build messages array
    const messages = [
      { role: 'system', content: systemPrompt },
      ...conversationHistory.map((m: { role: string; content: string }) => ({
        role: m.role,
        content: m.content
      })),
      { role: 'user', content: message }
    ];

    // Call OpenAI API
    const openaiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        max_tokens: 2048,
        tools: AI_TOOLS,
        messages
      })
    });

    if (!openaiResponse.ok) {
      const errorData = await openaiResponse.json();
      console.error('OpenAI API Error:', errorData);
      return NextResponse.json({
        success: false,
        error: 'KI-Service Fehler: ' + (errorData.error?.message || 'Unbekannter Fehler')
      }, { status: 500 });
    }

    const aiResponse = await openaiResponse.json();
    const choice = aiResponse.choices?.[0];

    if (!choice) {
      return NextResponse.json({
        success: false,
        error: 'Keine Antwort von der KI erhalten'
      }, { status: 500 });
    }

    // Process response
    let responseText = choice.message?.content || '';
    let pendingAction = null;
    const toolResults: { tool: string; result: unknown }[] = [];

    // Check for tool calls
    if (choice.message?.tool_calls) {
      for (const toolCall of choice.message.tool_calls) {
        const toolName = toolCall.function.name;
        let toolInput = {};

        try {
          toolInput = JSON.parse(toolCall.function.arguments);
        } catch {
          console.error('Error parsing tool arguments');
          continue;
        }

        // Check if tool requires confirmation
        if (TOOLS_REQUIRING_CONFIRMATION.includes(toolName)) {
          pendingAction = {
            tool: toolName,
            input: toolInput,
            id: toolCall.id
          };
        } else {
          // Execute tool immediately
          const result = await executeTool(toolName, toolInput);
          toolResults.push({
            tool: toolName,
            result
          });
        }
      }
    }

    return NextResponse.json({
      success: true,
      response: responseText,
      pendingAction,
      requiresConfirmation: !!pendingAction,
      toolResults
    });

  } catch (error) {
    console.error('AI Chat Error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Ein Fehler ist aufgetreten'
    }, { status: 500 });
  }
}
