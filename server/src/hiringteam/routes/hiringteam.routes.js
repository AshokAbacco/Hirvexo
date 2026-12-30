import { Router } from 'express';
import { changePassword, login, me, requirePosition, requireRole } from '../../../auth.js';
import * as team from '../controllers/hiringteam.controller.js';

const router = Router();
router.post('/login', login('HIRING_TEAM'));

// Hiring team only from here down
router.use(requireRole('HIRING_TEAM'));
const recruiter = requirePosition('RECRUITER');
const manager = requirePosition('HIRING_MANAGER');
const recruiterOrManager = requirePosition('RECRUITER', 'HIRING_MANAGER');

router.get('/me', me);
router.put('/password', changePassword);
router.get('/dashboard', team.dashboard);

router.get('/jobs', team.listJobs);
router.get('/jobs/options', recruiterOrManager, team.jobOptions);
router.get('/jobs/:id', team.getJob);
router.post('/jobs', recruiterOrManager, team.createJob);
router.put('/jobs/:id', recruiterOrManager, team.updateJob);
router.post('/jobs/:id/approve', manager, team.approveJob);
router.post('/jobs/:id/close', recruiterOrManager, team.closeJob);
router.post('/jobs/:id/comments', team.addComment);

router.get('/talent', recruiterOrManager, team.searchTalent);
router.post('/talent/invite', recruiterOrManager, team.inviteTalent);

router.get('/pipeline', team.pipeline);
router.get('/applications/:id', team.getApplication);
router.put('/applications/:id/screening', recruiterOrManager, team.saveScreening);
router.post('/applications/:id/advance', recruiterOrManager, team.advance);
router.post('/applications/:id/reject', recruiterOrManager, team.reject);
router.post('/applications/:id/decision', manager, team.decide);
router.get('/applications/:id/video', team.getVideo);

router.get('/interviews', team.listInterviews);
router.get('/interviews/:id', team.getInterview);
router.put('/interviews/:id', recruiterOrManager, team.updateInterview);
router.post('/interviews/:id/complete', recruiterOrManager, team.completeInterview);
router.post('/interviews/:id/scorecard', team.submitScorecard);

router.get('/offers', recruiterOrManager, team.listOffers);
router.get('/offers/:id', recruiterOrManager, team.getOffer);
router.post('/offers/:id', recruiter, team.createOffer);
router.post('/offers/:id/approve', manager, team.approveOffer);
router.post('/offers/:id/send', recruiter, team.sendOffer);
router.get('/offers/:id/handoff', recruiterOrManager, team.getHandoff);

router.get('/messages', recruiterOrManager, team.listThreads);
router.get('/messages/:id', recruiterOrManager, team.getThread);
router.post('/messages/:id', recruiterOrManager, team.sendMessage);

export default router;
