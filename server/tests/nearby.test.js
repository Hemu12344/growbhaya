import test from 'node:test'
import assert from 'node:assert/strict'
import {suggestions} from '../src/services/nearby.js'
test('Places lookup sends only owner-first search terms and explicit location, with no profile transfer',async()=>{
 const form={name:'Mitti',city:'Jaipur',token:crypto.randomUUID()}
 const rows=await suggestions(form,async(url,req)=>{
  assert.equal(JSON.parse(req.body).locationBias,undefined)
  assert.equal(JSON.parse(req.body).sessionToken,form.token)
  assert.equal(url,'https://places.googleapis.com/v1/places:autocomplete')
  return {ok:true,json:async()=>({suggestions:[{placePrediction:{placeId:'1',secret:'omitted',structuredFormat:{mainText:{text:'Mitti'},secondaryText:{text:'Jaipur'}}}}]})}
 })
 assert.deepEqual(rows,[{name:'Mitti',area:'Jaipur',id:'1'}])
 await assert.rejects(suggestions({...form,email:'not allowed'},()=>assert.fail()))
})
