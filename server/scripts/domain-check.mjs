import 'dotenv/config'
import mongoose from 'mongoose'
import {refreshDomain} from '../src/services/domainDesk.js'
if(process.env.DOMAIN_ACTIVATION!=='approved')throw Error('Domain provider disabled')
try{
 await mongoose.connect(process.env.MONGO_URL)
 await refreshDomain()
}catch{
 console.error('Check DNS ownership and certificate status. Serving stops 24 hours after the last successful check.')
 process.exitCode=1
}finally{await mongoose.disconnect()}
