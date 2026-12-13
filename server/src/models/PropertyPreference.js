import mongoose from 'mongoose'
import { lahoreAreas, propertyTypes } from '../config/propertyOptions.js'

const propertyPreferenceSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },
    purpose: { type: String, enum: ['sale', 'rent', null], default: null },
    areas: { type: [{ type: String, enum: lahoreAreas }], default: [] },
    types: { type: [{ type: String, enum: propertyTypes }], default: [] },
    budgetMin: { type: Number, min: 0, default: null },
    budgetMax: { type: Number, min: 0, default: null },
    minBedrooms: { type: Number, min: 0, default: null },
    requirements: { type: String, trim: true, maxlength: 500, default: '' },
    alertsEnabled: { type: Boolean, default: true },
    emailAlerts: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false },
)

propertyPreferenceSchema.index({ user: 1 }, { unique: true })
propertyPreferenceSchema.index({ alertsEnabled: 1, purpose: 1 })

const PropertyPreference = mongoose.model('PropertyPreference', propertyPreferenceSchema)
export default PropertyPreference
