'use client';

import { PendingAction } from '@/types/shop';
import { AlertTriangle, Check, X, Loader2 } from 'lucide-react';

interface ConfirmModalProps {
  isOpen: boolean;
  action: PendingAction;
  onConfirm: () => void;
  onCancel: () => void;
  isLoading: boolean;
}

// Tool-Namen zu deutschen Beschreibungen
const TOOL_DESCRIPTIONS: Record<string, string> = {
  update_vertrieb_status: 'Vertriebsstatus aktualisieren',
  create_termin: 'Neuen Termin erstellen',
  log_termin_ergebnis: 'Termin-Ergebnis dokumentieren'
};

// Formatiere die Input-Daten fuer die Anzeige
function formatActionDetails(tool: string, input: Record<string, unknown>): string[] {
  const details: string[] = [];

  if (tool === 'update_vertrieb_status' || tool === 'log_termin_ergebnis') {
    if (input.interesse) details.push(`Interesse: ${input.interesse}`);
    if (input.budgetVorhanden) details.push(`Budget: ${input.budgetVorhanden}`);
    if (input.entscheiderGesprochen !== undefined) {
      details.push(`Mit Entscheider gesprochen: ${input.entscheiderGesprochen ? 'Ja' : 'Nein'}`);
    }
    if (input.abschlusschance) details.push(`Abschlusschance: ${input.abschlusschance}%`);
    if (input.naechsterSchritt) details.push(`Naechster Schritt: ${input.naechsterSchritt}`);
    if (input.konkurrenzMarken && Array.isArray(input.konkurrenzMarken)) {
      details.push(`Konkurrenz: ${(input.konkurrenzMarken as string[]).join(', ')}`);
    }
    if (input.gespraechsNotizen) {
      details.push(`Notizen: ${String(input.gespraechsNotizen).substring(0, 50)}...`);
    }
  }

  if (tool === 'create_termin') {
    if (input.shopName) details.push(`Shop: ${input.shopName}`);
    if (input.datum) details.push(`Datum: ${input.datum}`);
    if (input.uhrzeit) details.push(`Uhrzeit: ${input.uhrzeit}`);
    if (input.art) details.push(`Art: ${input.art}`);
    if (input.kontaktperson) details.push(`Kontakt: ${input.kontaktperson}`);
  }

  return details;
}

export default function ConfirmModal({
  isOpen,
  action,
  onConfirm,
  onCancel,
  isLoading
}: ConfirmModalProps) {
  if (!isOpen) return null;

  const description = TOOL_DESCRIPTIONS[action.tool] || action.tool;
  const details = formatActionDetails(action.tool, action.input);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl">
        {/* Header */}
        <div className="flex items-center gap-3 px-6 py-4 border-b border-slate-200">
          <div className="w-10 h-10 bg-amber-100 rounded-full flex items-center justify-center">
            <AlertTriangle className="w-5 h-5 text-amber-600" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900">Bestaetigung erforderlich</h3>
            <p className="text-sm text-slate-500">{description}</p>
          </div>
        </div>

        {/* Content */}
        <div className="px-6 py-4">
          <p className="text-sm text-slate-600 mb-4">
            Die KI moechte folgende Aenderungen vornehmen:
          </p>

          <div className="bg-slate-50 rounded-xl p-4 space-y-2">
            {details.map((detail, idx) => (
              <div key={idx} className="flex items-start gap-2 text-sm">
                <span className="text-slate-400">•</span>
                <span className="text-slate-700">{detail}</span>
              </div>
            ))}
            {details.length === 0 && (
              <p className="text-sm text-slate-500 italic">Keine Details verfuegbar</p>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3 px-6 py-4 border-t border-slate-200">
          <button
            onClick={onCancel}
            disabled={isLoading}
            className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-700 rounded-xl hover:bg-slate-50 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <X className="w-4 h-4" />
            Abbrechen
          </button>
          <button
            onClick={onConfirm}
            disabled={isLoading}
            className="flex-1 px-4 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Check className="w-4 h-4" />
            )}
            Bestaetigen
          </button>
        </div>
      </div>
    </div>
  );
}
