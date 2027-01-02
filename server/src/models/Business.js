import {presentationOptions,storeOptions} from '../services/presentation.js'
import {studioMark,shopIndustry} from '../services/businessStudio.js'
import mongoose from 'mongoose'

const businessSchema = new mongoose.Schema(
{
// Private setup context. A self-described job title is never an access grant.
onboarding:{select:false,type:new mongoose.Schema({
 objective:String,agency:{type:new mongoose.Schema({organization:String,role:String,count:Number},{_id:false})}
},{_id:false})},
registration: {
 type: new mongoose.Schema({
  kind: {type:String,enum:['gst','declared'],required:true},
  name:String, suffix:String, actor:mongoose.Schema.Types.ObjectId, checkedAt:Date,
 },{_id:false}),
 select:false,
},
workspaceId: {
type: mongoose.Schema.Types.ObjectId,
ref: 'Workspace',
required: true,
index: true,
},

name: {
type: String,
required: true,
trim: true,
maxlength: 200,
},

aliases: {
type: [String],
default: [],
},

category: {
type: String,
required: true,
trim: true,
},

firstPresentation:{type:new mongoose.Schema({
 ...Object.fromEntries(Object.entries(presentationOptions).map(([key,values])=>[key,{type:String,enum:values,required:true}])),
 ...Object.fromEntries(Object.entries(storeOptions).map(([key,values])=>[key,{type:String,enum:values}])),
 invitation:{type:String,maxlength:40}
},{_id:false}),default:undefined},
firstMark:{type:String,enum:studioMark.options},
workRevision:{type:Number,select:false},
entryChannel:{type:String,enum:['store','website','work']},
startWith:{type:String,enum:['store','website']},
firstIndustry:{type:String,enum:shopIndustry.options},
preferredDesign:{type:String,enum:['Modern','Editorial','Elegant']},
siteChoices:{type:[{type:String,enum:['items','gallery','booking','orders']}],default:undefined},
localOffer: {type:String,trim:true,maxlength:180},

description: {
type: String,
trim: true,
default: '',
},

products: {
type: [String],
default: [],
},

services: {
type: [String],
default: [],
},

keywords: {
type: [String],
default: [],
},

targetAudience: {
type: String,
default: '',
trim: true,
},

country: {
type: String,
default: 'India',
trim: true,
},

state: {
type: String,
default: '',
trim: true,
},

city: {
type: String,
required: true,
trim: true,
},

area: {
type: String,
default: '',
trim: true,
},

locality: {
type: String,
default: '',
trim: true,
},

serviceAreas: {
type: [String],
default: [],
},

website: {
type: String,
default: '',
trim: true,
},

address: {type:String,trim:true,maxlength:500,default:''},
postalCode: {type:String,trim:true,maxlength:16,default:''},
phone: {type:String,trim:true,maxlength:40,default:''},
hours: {type:String,trim:true,maxlength:1500,default:''},
googlePlaceId: {type:String,trim:true,maxlength:300,default:''},
googleBusinessUrl: {
type: String,
default: '',
trim: true,
},

socialProfiles: {
type: mongoose.Schema.Types.Mixed,
default: {},
},

competitors: {
type: [String],
default: [],
},

isActive: {
type: Boolean,
default: true,
},
},
{
timestamps: true,
}
)

businessSchema.index({ workspaceId: 1, createdAt: -1 })
businessSchema.index({ workspaceId: 1, city: 1, category: 1 })

const Business = mongoose.model('Business', businessSchema)

export default Business
