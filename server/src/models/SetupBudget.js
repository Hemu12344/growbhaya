import mongoose from 'mongoose'

// Bound each existing paid setup tool across processes and restarts. No prompts, names or
// contact details are retained. Cache hits and manual entry do not consume capacity.
const schema = new mongoose.Schema({
  _id: String,
  attempts: [Date],
  accepted: Boolean,
  expires: {type: Date, expires: 0},
})
const limits = {suggestions: 8, places: 20, homepage: 5, trialAudit: 2}
schema.statics.reserve = async function(workspaceId, tool) {
  if (!workspaceId || !Object.hasOwn(limits, tool)) return false
  const hour = 3600000
  const recent = {$filter: {
    input: {$ifNull: ['$attempts', []]},
    cond: {$gt: ['$$this', {$subtract: ['$$NOW', hour]}]},
  }}
  // One atomic write using the database clock, including simultaneous first calls.
  const row = await this.findOneAndUpdate(
    {_id: tool + ':' + workspaceId},
    [
      {$set: {attempts: recent}},
      {$set: {accepted: {$lt: [{$size: '$attempts'}, limits[tool]]}}},
      {$set: {
        attempts: {$cond: ['$accepted', {$concatArrays: ['$attempts', ['$$NOW']]}, '$attempts']},
        expires: {$cond: ['$accepted', {$add: ['$$NOW', hour]}, '$expires']},
      }},
    ],
    {upsert: true, updatePipeline: true, returnDocument: 'after', setDefaultsOnInsert: false},
  )
  return row?.accepted === true
}

export default mongoose.model('SetupBudget', schema)
