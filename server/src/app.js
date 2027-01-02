import { pilotStaging } from './config/pilotStaging.js'
import whatsapp,{verifyWebhook,receiveWebhook} from './routes/whatsapp.js'
import growth from './routes/growth.js'
import monitoring from './routes/monitoring.js'
import reputation from './routes/reputation.js'
import presenceAuth from './middleware/requireAuth.js'
import presenceRoles from './middleware/requireWorkspaceRole.js'
import operations from './routes/operations.js'
import presence from './routes/presence.js'
import {receiveStoreWebhook} from './routes/storePayments.js'
import campaigns from './routes/campaigns.js'
import searchRouter from './routes/search.js'
import accountLinks from './routes/accountLinks.js'
import experience from './routes/experience.js'
import {control,guard} from './routes/control.js'

import express from 'express'
import cors from 'cors'
import { browserOrigins } from './config/clientOrigins.js'
import helmet from 'helmet'
import { requestId, safeError } from './middleware/requestSafety.js'
import { rateLimit } from 'express-rate-limit'
import { rateLimitFeedback } from './middleware/rateLimitFeedback.js'
import { webhook } from './controllers/billing.controller.js'

import platformRoutes from './routes/platform.routes.js'
import toolsRoutes from './routes/tools.routes.js'
import healthRoutes from './routes/health.routes.js'
import authRoutes from './routes/auth.routes.js'
import businessRoutes from './routes/business.routes.js'
import scanRoutes from './routes/scan.routes.js'
import promptRoutes from './routes/prompt.routes.js'
import evidenceRoutes from './routes/evidence.routes.js'
import CompetitorRoutes from './routes/competitor.routes.js'
import recommendationRoutes from './routes/recommendation.routes.js'
import seoRoutes from './routes/seo.routes.js'
import analyticsRoutes from './routes/analytics.router.js'
import reportRoutes from './routes/report.routes.js'
import subscriptionRoutes from './routes/subscription.routes.js'
import workspaceRoutes from './routes/workspace.routes.js'
import NotificationRoutes from './routes/Notification.routes.js'
import workspaceInvitationRoutes from './routes/workspaceInvitation.routes.js'
import crawlerRoutes from './routes/crawler.routes.js'
import verificationRoutes from './routes/verification.routes.js'
const app = express()

if (process.env.NODE_ENV === 'production' || (pilotStaging() && process.env.RENDER === 'true')) {
  app.set('trust proxy', 1)
}

app.use(helmet())
app.use(requestId)

app.use(cors({
exposedHeaders: ['X-Request-ID', 'Retry-After', 'RateLimit', 'RateLimit-Reset', 'RateLimit-Remaining', 'RateLimit-Limit', 'RateLimit-Policy'],
origin: browserOrigins(),
}))

// Health checks are side-effect-free and not subject to business API quota.
app.use('/api/health', healthRoutes)

const apiLimiter = rateLimit({ windowMs: 60000, limit: 180, standardHeaders: 'draft-7', legacyHeaders: false, handler: rateLimitFeedback('api') })
const authLimiter = rateLimit({ windowMs: 15 * 60000, limit: 35, standardHeaders: 'draft-7', legacyHeaders: false, handler: rateLimitFeedback('auth') })
app.get('/api/whatsapp/webhook',verifyWebhook)
app.post('/api/whatsapp/webhook',express.raw({type:'application/json',limit:'256kb'}),receiveWebhook)
app.post('/api/subscriptions/webhook', express.raw({ type: 'application/json', limit: '100kb' }), webhook)
app.post('/api/store-webhook/:hook',rateLimit({windowMs:60000,limit:120}),express.raw({type:'application/json',limit:'100kb'}),receiveStoreWebhook)
app.use('/api', apiLimiter)
app.use(
  '/api/verifications',
  verificationRoutes
)
app.use('/api/auth/mobile', authLimiter)
app.use('/api/auth/google', authLimiter)
app.use('/api/auth/login', authLimiter)
app.use('/api/auth/mfa/verify', authLimiter)
app.use('/api/auth/register', authLimiter)
app.use('/api/workspaces/invitations/register', authLimiter)
app.use('/api/workspaces/invitations/accept-login', authLimiter)
// Only authenticated page editors can submit compressed media.
app.put('/api/presence/manage/:id',presenceAuth,presenceRoles('owner','admin'),express.json({limit:'1500kb'}))
app.post('/api/presence/manage/:id/products/bulk',presenceAuth,presenceRoles('owner','admin'),express.json({limit:'128kb'}))
app.post('/api/presence/manage/:id/products',presenceAuth,presenceRoles('owner','admin'),express.json({limit:'240kb'}))
app.patch('/api/presence/manage/:id/products/:productId',presenceAuth,presenceRoles('owner','admin'),express.json({limit:'240kb'}))
app.use(express.json({ limit: '20kb' }))

app.use('/api',guard,control)
app.use('/api/account',accountLinks)
app.use('/api/experience',experience)
app.use('/api/search',searchRouter)
app.use('/api/whatsapp',whatsapp)
app.use('/api/platform',platformRoutes)
app.use('/api/tools', toolsRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/businesses', businessRoutes)
app.use('/api/growth', growth)
app.use('/api/monitoring', monitoring)
app.use('/api/campaigns', campaigns)
app.use('/api/presence', presence)
app.use('/api/operations', operations)
app.use('/api/reputation', reputation)
app.use('/api/scans', scanRoutes)
app.use('/api/prompts', promptRoutes)
app.use('/api/evidence',evidenceRoutes)
app.use('/api/competitors',CompetitorRoutes)
app.use('/api/recommendations',recommendationRoutes)
app.use('/api/seo',seoRoutes)
app.use('/api/analytics',analyticsRoutes)
app.use('/api/reports',reportRoutes)
app.use('/api/subscriptions',subscriptionRoutes)
app.use('/api/workspaces/invitations', workspaceInvitationRoutes)
app.use('/api/workspaces',workspaceRoutes)
app.use('/api/notifications',NotificationRoutes)
app.use('/api/crawls', crawlerRoutes)
app.use((req, res) => {
res.status(404).json({
success: false,
message: 'API endpoint not found.',
})
})

app.use(safeError)

export default app
