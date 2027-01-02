import {checkWriters} from './services/studioStatus.js'
import {websiteDraftProviders} from './services/growthAdvisor.js'
import {pilotStaging} from './config/pilotStaging.js'
import SetupBudget from './models/SetupBudget.js'
import {Buyer} from './services/storeBuyer.js'
import {Movement} from './services/inventoryLedger.js'
import mongoose from 'mongoose'
import Workspace from './models/workspace.js'
import { extendExistingTrials } from './services/trialExtension.js'
import GrowthAction from './models/GrowthAction.js'
import GrowthAdvice from './models/GrowthAdvice.js'
import GrowthSchedule from './models/GrowthSchedule.js'
import GrowthMonitorUsage from './models/GrowthMonitorUsage.js'
import GrowthEvent from './models/GrowthEvent.js'
import WebsiteBooking from './models/WebsiteBooking.js'
import StoreOrder from './models/StoreOrder.js'
import StoreProduct from './models/StoreProduct.js'
import {StorePricing} from './services/storePricing.js'
import StorePaymentConnection from './models/StorePaymentConnection.js'
import {ExperiencePreference} from './routes/experience.js'
import {SiteVisit} from './routes/siteStats.js'
import {billingEnabled} from './config/entitlements.js'
import {configureDNS} from './config/dns.js'

import dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import { dirname, resolve } from 'path'
const { registerCrawlerJob } =
  await import('./jobs/crawler.job.js')

const { default: WebsiteCrawl } =
  await import('./models/WebsiteCrawl.js')

const { default: CrawledPage } =
  await import('./models/CrawledPage.js')
const currentDirectory = dirname(fileURLToPath(import.meta.url))

dotenv.config({
path: resolve(currentDirectory, '../.env'),
})
import WebsiteVerification from './models/WebsiteVerification.js'
pilotStaging()
configureDNS()
const { default: app } = await import('./app.js')
const { WhatsAppMessage } = await import('./routes/whatsapp.js')
const { pilotConfig } = await import('./services/whatsappPilot.js')
const { signupConfig } = await import('./services/whatsappSignup.js')
const { WhatsAppConnection, WhatsAppSignupState } = await import('./models/WhatsAppConnection.js')
const { default: connectDB } = await import('./config/database.js')

const { initializeAgenda, stopAgenda } = await import('./config/agenda.js')
const { registerScanJob } = await import('./jobs/scan.job.js')
const { startGrowthMonitoring, stopGrowthMonitoring } = await import('./services/growthMonitoring.js')

const PORT = Number(process.env.PORT) || 5000

let httpServer
let isShuttingDown = false

const shutdown = async (signal) => {
if (isShuttingDown) return
isShuttingDown = true

console.log(`${signal} received. Shutting down Growbhaya...`)
const deadline = setTimeout(() => {
  console.error('Shutdown deadline reached; exiting for restart.')
  httpServer?.closeAllConnections?.()
  process.exit(1)
}, 25000)
deadline.unref()

try {
const closeHttp = httpServer ? new Promise((resolve, reject) => {
httpServer.close((error) => error ? reject(error) : resolve())
httpServer.closeIdleConnections?.()
}) : Promise.resolve()

await Promise.all([closeHttp, stopGrowthMonitoring()])
await stopAgenda()
await mongoose.disconnect()
clearTimeout(deadline)
console.log('Growbhaya shutdown completed.')
process.exit(0)
} catch {
clearTimeout(deadline)
console.error('Growbhaya shutdown failed.')
process.exit(1)
}
}

// Never log the key, the secret or the full site configuration.
async function reportCheckoutStatus() {
  try {
    const config = await mongoose.model('SiteConfig').findById('public')
      .select('content.pauseCheckout content.maintenance').lean()
    const enabled = billingEnabled()
    const key = process.env.RAZORPAY_KEY_ID || ''
    const keyType = key.startsWith('rzp_live_') ? 'live' : key.startsWith('rzp_test_') ? 'test' : 'missing-or-invalid'
    const paused = Boolean(config?.content?.maintenance || config?.content?.pauseCheckout)
    const state = paused ? 'paused' : enabled ? keyType : 'disabled'
    console.info('[Grovaya billing] checkout=' + state + ' keyType=' + keyType + ' configured=' + enabled)
  } catch {
    console.warn('[Grovaya billing] checkout=unknown')
  }
}

const startServer = async () => {
try {
await connectDB()

const extended = await extendExistingTrials(Workspace)
console.info('[Grovaya trial] accounts extended=' + extended.modifiedCount)

// Ensure quota and workspace concurrency indexes exist.
await WebsiteCrawl.createIndexes()
await CrawledPage.createIndexes()
await WebsiteVerification.createIndexes()
await GrowthAction.createIndexes()
await GrowthAdvice.createIndexes()
await GrowthSchedule.createIndexes()
if(process.env.AGENCY_STUDIO_WORKSPACES?.trim())await mongoose.model('AgencyRoutine').createIndexes()
await GrowthMonitorUsage.createIndexes()
await SetupBudget.createIndexes()
if (process.env.SHOP_HISTORY_WORKSPACES?.trim()) await mongoose.model('ShopPageVersion').createIndexes()
await GrowthEvent.createIndexes()
await WebsiteBooking.createIndexes()
await Buyer.createIndexes()
await Movement.createIndexes()
await StoreOrder.createIndexes()
for(const model of ['BusinessDomain','OrderDevice','OrderAlertAttempt','LedgerPosting'])await mongoose.model(model).createIndexes()
await StoreProduct.createIndexes()
await StorePricing.createIndexes()
await StorePaymentConnection.createIndexes()
await SiteVisit.createIndexes()
await ExperiencePreference.createIndexes()
if (pilotConfig()) await WhatsAppMessage.createIndexes()
if (signupConfig()) { await WhatsAppConnection.createIndexes(); await WhatsAppSignupState.createIndexes() }
await initializeAgenda()

registerScanJob()

registerCrawlerJob()
startGrowthMonitoring()

httpServer = app.listen(PORT, () => {
console.log(`Grovaya API running on port ${PORT}`)
console.log(`Environment: ${process.env.NODE_ENV}`)
console.log('Background scan worker: ready')
void reportCheckoutStatus()
void checkWriters(websiteDraftProviders())
})
} catch (error) {
console.error('Application startup failed:', error.message)
await stopGrowthMonitoring().catch(() => {})
await stopAgenda().catch(() => {})
process.exit(1)
}
}

process.once('SIGINT', () => shutdown('SIGINT'))
process.once('SIGTERM', () => shutdown('SIGTERM'))

startServer()


