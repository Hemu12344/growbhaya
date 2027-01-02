import {useEffect,useRef} from 'react'

export function useReveal(active){
 const node=useRef(null)
 useEffect(()=>{
  if(!active||!node.current)return
  const box=node.current.getBoundingClientRect()
  if(box.bottom>innerHeight-32||box.top<64)
   node.current.scrollIntoView({block:box.height>innerHeight*.75?'start':'center',
    behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 },[active])
 return node
}
