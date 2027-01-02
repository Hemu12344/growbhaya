import {test} from 'node:test'
import assert from 'node:assert/strict'
import {designWords,sourceNames,rhythmStyle,withRhythm} from '../src/simple/designStudio.mjs'
import {spokenDesign} from '../src/simple/studio.mjs'
test('design review changes only safe visual values and is reversible',()=>{
  const p={layout:'Studio',theme:'Plum',website:{commerce:{mode:'manual'}},catalogue:['Tea']}
  const advice={blend:{scale:3,space:2,curve:5}}
  assert.equal(withRhythm(p,advice,null),p)
  const result=withRhythm(p,advice,true)
  assert.deepEqual(result,{...p,studioRhythm:advice.blend})
  assert.deepEqual(withRhythm(result,advice,false),p)
  assert.equal(rhythmStyle(result.studioRhythm)['--ds-curve'],'60px')
  assert.deepEqual(rhythmStyle({scale:'url()',space:-2,curve:69}),rhythmStyle({scale:3,space:3,curve:3}))
})
test('show agreeing models together and resolve voice choices in visible order',()=>{
  const votes=[{provider:'gemini',picks:[2,0,1]},{provider:'openai',picks:[2,1,0]}]
  assert.deepEqual(sourceNames(votes,2),['Gemini','OpenAI'])
  assert.deepEqual(sourceNames(votes,0),[])
  for(const input of ['fourth','chautha','चौथा'])assert.equal(spokenDesign(input,[],[2,1,4,0],1),0)
  assert.equal(spokenDesign('chautha publish',[],[2,1,4,0],1),null)
  assert.equal(spokenDesign('fourth',[],[2,1,4],1),null)
  for(const language of ['en','hi','hinglish'])assert.ok(Object.values(designWords(language)).every(Boolean))
})

import {businessKind,shoppingLooks} from '../src/simple/styles.mjs'
test('craft language overrides generic retail and starts with a gallery',()=>{
  for(const text of ['Retail Stoneware','मिट्टी के बर्तन','Mitti ke bartan','Ceramics & crafts','Pottery']){
    assert.equal(businessKind(text),'craft')
  }
  assert.equal(shoppingLooks('craft',true)[0].shopLayout,'fashion')
})
