import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ITermin {
  shopId: mongoose.Types.ObjectId | string;
  shopName: string;
  shopSlug: string;

  datum: Date;
  uhrzeit: string;
  art: 'erstbesuch' | 'produktpraesentation' | 'vertragsabschluss' | 'nachfassen' | 'sonstiges';
  status: 'geplant' | 'durchgefuehrt' | 'abgesagt' | 'verschoben';

  kontaktperson: string;
  notizen: string;
  ergebnis: string | null;

  folgeterminDatum: Date | null;
  route: number;

  erstelltVon: 'ki' | 'manuell';
  createdAt: Date;
  updatedAt: Date;
}

export interface ITerminDocument extends ITermin, Document {}

const TerminSchema = new Schema(
  {
    shopId: {
      type: Schema.Types.ObjectId,
      ref: 'Shop',
      required: true,
      index: true
    },
    shopName: { type: String, required: true },
    shopSlug: { type: String, required: true },

    datum: { type: Date, required: true, index: true },
    uhrzeit: { type: String, required: true },
    art: {
      type: String,
      enum: ['erstbesuch', 'produktpraesentation', 'vertragsabschluss', 'nachfassen', 'sonstiges'],
      default: 'erstbesuch'
    },
    status: {
      type: String,
      enum: ['geplant', 'durchgefuehrt', 'abgesagt', 'verschoben'],
      default: 'geplant',
      index: true
    },

    kontaktperson: { type: String, default: '' },
    notizen: { type: String, default: '' },
    ergebnis: { type: String, default: null },

    folgeterminDatum: { type: Date, default: null },
    route: { type: Number, default: 0, index: true },

    erstelltVon: {
      type: String,
      enum: ['ki', 'manuell'],
      default: 'manuell'
    }
  },
  {
    timestamps: true
  }
);

// Compound indexes
TerminSchema.index({ datum: 1, status: 1 });
TerminSchema.index({ shopId: 1, datum: -1 });
TerminSchema.index({ route: 1, datum: 1 });

// Prevent model recompilation in development
const Termin: Model<ITerminDocument> = mongoose.models.Termin || mongoose.model<ITerminDocument>('Termin', TerminSchema);

export default Termin;
