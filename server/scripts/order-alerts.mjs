// Scheduled one-shot job. Never run automatically during a build or migration.
import 'dotenv/config'
import mongoose from 'mongoose'
import {flushOrderAlerts} from '../src/services/orderAlerts.js'
if(process.env.ORDER_WA_ACTIVATION!=='approved')throw Error('Order alerts disabled')
try{
 await mongoose.connect(process.env.MONGO_URL)
 await flushOrderAlerts()
}catch{
 console.error('Order updates incomplete. Check provider and outbox before retrying.')
 process.exitCode=1
}finally{await mongoose.disconnect()}
