import mongoose from 'mongoose'
import { TRIAL_DAYS, LAUNCH_VERSION } from '../config/entitlements.js'

const workspaceSchema = new mongoose.Schema(
{
name: {
type: String,
required: true,
trim: true,
minlength: 2,
maxlength: 100,
},

guidedStart:{type:String,enum:['local','web','team'],immutable:true},
guidedLanguage:{type:String,enum:['en','hi','hinglish'],immutable:true},
mobileLocal:{type:Boolean,immutable:true},
brandPhoto: {type:String,default:''},
owner: {
type: mongoose.Schema.Types.ObjectId,
ref: 'User',
default: null,
},

status: {
type: String,
enum: ['active', 'suspended', 'cancelled'],
default: 'active',
index: true,
},

plan: {
type: String,
enum: ['trial', 'starter', 'growth', 'agency', 'enterprise'],
default: 'trial',
},

trialVersion:{type:String,enum:['verified-v2'],immutable:true},
trialStartsAt: {
type: Date,
default: Date.now,
},

trialEndsAt: {
type: Date,
default: () => new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000),
},

paidEndsAt: { type: Date, default: null },
pricingVersion: String,
legacyLimitsUntil: { type: Date, default: null },
billingMode: { type: String, enum: ['live', 'test', 'manual', null], default: null },
// Usage counters reset automatically when a new UTC month starts.
usagePeriodKey: {
type: String,
default: null,
},

monthlyScansUsed: {
type: Number,
default: 0,
min: 0,
},

monthlyResponsesUsed: {
type: Number,
default: 0,
min: 0,
},

settings: {
timezone: {
type: String,
default: 'Asia/Kolkata',
},
currency: {
type: String,
default: 'INR',
},
country: {
type: String,
default: 'IN',
},
},
},
{
timestamps: true,
}
)

workspaceSchema.pre('validate', function () { if (this.isNew && !this.pricingVersion) this.pricingVersion = LAUNCH_VERSION })
workspaceSchema.index({ owner: 1, status: 1 })

const Workspace = mongoose.models.Workspace ||mongoose.model('Workspace', workspaceSchema)

export default Workspace


