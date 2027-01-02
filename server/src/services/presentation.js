import {shopIndustry} from './businessStudio.js'
import {z} from 'zod'
import {enrolled} from '../config/merchantPilot.js'
import {simpleSetupEnabled} from '../config/simpleSetup.js'

// No codes, URLs, prices, fulfilment options or HTML. Only the enquiry
// button can carry text. Treat its value as plain text in every surface.
export const presentationOptions={
 design:['Modern','Editorial','Elegant'],
 tone:['sand','pine','spice','lake','night','violet','bloom'],
 intent:['browse','estimate','visit','dates','bulk','consult','portfolio'],
 first:['Services','About','Gallery','FAQ','Booking','Reviews'],
 grid:['list','tiles','feature'],
 frame:['soft','arch','round','cut']
}
export const storeOptions={
 art:shopIndustry.options,
 cover:['showcase','monogram','statement'],
 spacing:['airy','compact']
}
export const presentation=z.object(Object.fromEntries(
 Object.entries(presentationOptions).map(([name,values])=>[name,z.enum(values)])
)).extend({
 art:shopIndustry.optional(),
 cover:z.enum(storeOptions.cover).optional(),
 spacing:z.enum(storeOptions.spacing).optional(),
 invitation:z.string().trim().min(2).max(40).regex(/^[\p{L}\p{M} '?&’–-]+$/u).regex(/\p{L}/u)
   .refine(s=>!/(?:password|passcode|otp\b|aadha{0,2}r|आधार|ओटीपी|पासवर्ड|api[ _-]?key)/iu.test(s)).optional()
}).strict()
export const presentations=z.object({
 choices:z.array(presentation).length(3)
  .refine(rows=>new Set(rows.map(p=>p.design)).size===3&&new Set(rows.map(p=>p.grid)).size===3)
}).strict()

export function presentationEnabled(id,env=process.env){
 return env.LOCAL_STUDIO_ENABLED!=='false'&&simpleSetupEnabled(id,env)&&
  enrolled(id,env.LOCAL_ACTION_DESIGN_WORKSPACES,env)
}
