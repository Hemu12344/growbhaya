import {useEffect,useState} from 'react'
import api from '../src/services/api'

export function usePreviewShop(business,session,collection=false){
 const [state,receive]=useState(null)
 const [retry,attempt]=useState(0)
 useEffect(()=>{
  if(!business)return
  const controller=new AbortController()
  function set(data){
    if(!controller.signal.aborted)receive({business,session,collection,data,basket:{}})
  }
  api.get('/presence/manage/'+business+'/store-preview',{expectedSession:session,signal:controller.signal,timeout:12000,
    ...(collection?{params:{collection:1}}:{})})
   .then(({data})=>set(data)).catch(()=>set(false))
  return ()=>controller.abort()
 },[business,session,retry,collection])
 const active=s=>s&&s.business===business&&s.session===session&&s.collection===collection
 function adjust(id,n){
  receive(s=>!active(s)?s:{...s,basket:{...s.basket,[id]:Math.min(10,Math.max(0,(s.basket[id]||0)+n))}})
 }
 return {snapshot:active(state)?state.data:null,basket:active(state)?state.basket:{},adjust,reload:()=>{receive(null);attempt(n=>n+1)}}
}
