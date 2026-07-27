import express from 'express';
import {
  createOrActivatePortalAccount,
  disablePortalAccount,
  getStudentPortalSummary,
  grantEnrollment,
  listEnrollments,
  listPortalAccounts,
  revokeEnrollment
} from '../controllers/portalAdminController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);
router.get('/portal-accounts', listPortalAccounts);
router.post('/portal-accounts', createOrActivatePortalAccount);
router.get('/portal-accounts/students/:studentId', getStudentPortalSummary);
router.patch('/portal-accounts/:studentId/disable', disablePortalAccount);
router.get('/enrollments', listEnrollments);
router.post('/enrollments', grantEnrollment);
router.patch('/enrollments/:enrollmentId/revoke', revokeEnrollment);

export default router;
