import 'dotenv/config'
import mongoose from 'mongoose'
import {syncLedger,configured} from '../src/services/ledgerSync.js'
const {LEDGER_WORKSPACE_ID:workspaceId,LEDGER_BUSINESS_ID:businessId}=process.env
if(!configured({workspaceId,businessId}))throw Error('Accounting sync disabled')
try{
 await mongoose.connect(process.env.MONGO_URL)
 await syncLedger()
}catch{
 console.error('Accounting sync interrupted. Review pending postings before resuming.')
 process.exitCode=1
}finally{await mongoose.disconnect()}
