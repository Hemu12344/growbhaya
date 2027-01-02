import mongoose from 'mongoose'

// One bounded, private working copy per property. A scheduled run cannot write
// a ClientSignoff or displace an already approved recipient grant.
const {ObjectId,Mixed}=mongoose.Schema.Types
const schema=new mongoose.Schema({
  _id:String,workspaceId:{type:ObjectId,required:true},businessId:{type:ObjectId,required:true},
  actor:{type:ObjectId,required:true},reviewer:ObjectId,checkedAt:Date,
  revision:{type:Number,required:true},days:{type:Number,enum:[7,28],required:true},
  enabled:Boolean,nextAt:Date,preparedAt:Date,
  status:{type:String,enum:['prepared','paused','limit','unavailable','retry']},
  snapshot:Mixed,digest:String,
},{timestamps:true})
schema.index({enabled:1,nextAt:1,workspaceId:1})
schema.index({workspaceId:1,businessId:1},{unique:true})
export default mongoose.model('AgencyRoutine',schema)
