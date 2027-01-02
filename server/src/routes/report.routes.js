import {openClientReport,receiptLimit} from '../services/clientReports.js'
import { requireActivePlan } from '../middleware/requireEntitlement.js'
import { Router } from 'express'

import requireAuth from '../middleware/requireAuth.js'
import requireWorkspaceRole from '../middleware/requireWorkspaceRole.js'

import {
createReport,
getReports,
downloadReport,
} from '../controllers/report.controller.js'

const router = Router()

router.use(requireAuth)
router.post('/shared', receiptLimit, openClientReport)

// router.post('/business/:businessId', createReport)
// router.get('/business/:businessId', getReports)
// router.get('/:reportId/download', downloadReport)

router.post(
'/business/:businessId',
requireActivePlan,
requireWorkspaceRole('owner', 'admin', 'agency_manager', 'member'),
createReport
)

router.get('/business/:businessId', getReports)
router.get('/:reportId/download', downloadReport)

export default router
 	 