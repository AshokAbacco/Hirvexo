import { Router } from 'express';
import { changePassword, login, me, requireRole } from '../../../auth.js';
import * as admin from '../controllers/admin.controller.js';

const router = Router();

// Public
router.post('/login', login('ADMIN'));
router.post('/enquiries', admin.createEnquiry); // Contact Us form

// Admin only from here down
router.use(requireRole('ADMIN'));
router.get('/me', me);
router.put('/password', changePassword);

router.get('/overview', admin.overview);
router.get('/analytics', admin.analytics);

router.get('/users', admin.listUsers);
router.post('/users', admin.createUser);
router.put('/users/:id', admin.updateUser);
router.patch('/users/:id/active', admin.setUserActive);
router.delete('/users/:id/data', admin.eraseUser);

router.get('/jobs', admin.listJobs);
router.patch('/jobs/:id/status', admin.setJobStatus);

router.get('/templates', admin.listTemplates);
router.post('/templates', admin.saveTemplate);
router.put('/templates/:id', admin.saveTemplate);
router.delete('/templates/:id', admin.deleteTemplate);

router.get('/audit', admin.listAudit);

router.get('/settings', admin.getWorkspace);
router.put('/settings', admin.updateSettings);
router.post('/settings/erase-expired', admin.eraseExpired);

export default router;
