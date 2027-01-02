import {isDeepStrictEqual} from 'node:util'
import mongoose from 'mongoose'
import Audit from '../models/PlatformAudit.js'
import {observation,pilotContext,pilotReport} from '../services/pilotObservation.js'

// A single fixed row per workspace, build, cohort and slot. The built-in
// primary key prevents duplicates even during concurrent first submissions.
const Record=mongoose.model('PilotObservation',new mongoose.Schema({
  _id:String,workspace:String,mode:String,revision:String,slot:String,version:Number,
  incidentRecorded:Boolean,result:mongoose.Schema.Types.Mixed,
},{timestamps:true}))
const key=(scope,slot)=>[scope.workspace,scope.revision,scope.mode,slot].join('/')
const stale=res=>res.status(409).json({message:'Pilot results changed. Refresh before recording again.'})

export function registerPilot(router){
  const path='/platform/pilot'
  router.use(path,(req,res,next)=>{
    req.pilot=pilotContext(req.workspaceId)
    if(!req.pilot)return res.sendStatus(404)
    next()
  })
  router.get(path,async(req,res)=>{
    const rows=await Record.find(req.pilot).limit(7).lean()
    res.json(pilotReport(req.pilot,rows))
  })
  router.put(path,async(req,res)=>{
    const input=observation.safeParse(req.body)
    if(!input.success)return res.status(400).json({message:'Check the observation fields and confirm consent.'})
    const {slot,result,version,workspace,revision,mode}=input.data
    if(!isDeepStrictEqual({workspace,revision,mode},req.pilot))return stale(res)
    const _id=key(req.pilot,slot)
    try{
      const saved=await mongoose.connection.transaction(async session=>{
        const before=await Record.findById(_id).session(session).lean()
        if(before&&before.version===version+1&&isDeepStrictEqual(result,before.result))return before.version
        if((before?.version??0)!==version)return null
        const row={_id,...req.pilot,slot,version:version+1,result,
          incidentRecorded:Boolean(before?.incidentRecorded||result.incident)}
        await Record.replaceOne({_id},row,{upsert:true,session})
        await Audit.create([{actor:req.user._id,workspace:req.workspaceId,action:'pilot_observation',
          reason:[mode,revision,slot,'v'+row.version].join(' '),before:before?.result,after:result}],{session})
        return row.version
      })
      if(!saved)return stale(res)
      res.json({slot,version:saved})
    }catch(e){if(e.code===11000)return stale(res)
      throw e}
  })
}
