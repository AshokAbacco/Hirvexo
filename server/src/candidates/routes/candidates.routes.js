import express, { Router } from 'express';
import { changePassword, login, me, requireRole } from '../../../auth.js';
import * as candidate from '../controllers/candidates.controller.js';

const router = Router();
// A form that carries a file. The service reads the fields and the file out of it.
const formWithFile = express.raw({ type: 'multipart/form-data', limit: '6mb' });

// Public
router.post('/login', login('CANDIDATE'));
router.post('/register', formWithFile, candidate.register);
router.get('/jobs', candidate.listJobs);
router.get('/jobs/:id', candidate.getJob);
router.get('/status/:token', candidate.getStatus);

// Candidates only from here down
router.use(requireRole('CANDIDATE'));
router.get('/me', me);
router.put('/password', changePassword);

router.get('/profile', candidate.getProfile);
router.put('/profile', candidate.updateProfile);
router.get('/profile/resume', candidate.getResume);
router.put('/profile/resume', formWithFile, candidate.saveResume);
router.post('/profile/erase', candidate.eraseMe);

router.post('/jobs/:id/apply', candidate.apply);
router.get('/applications', candidate.listApplications);
router.post('/applications/:id/invitation', candidate.answerInvitation);
router.post('/applications/:id/withdraw', candidate.withdraw);
router.post('/applications/:id/rating', candidate.rate);

router.get('/applications/:id/challenge', candidate.getChallenge);
router.post('/applications/:id/challenge/start', candidate.startChallenge);
router.put('/applications/:id/challenge', candidate.saveAnswer);
router.post('/applications/:id/challenge/submit', candidate.submitAnswer);

router.post('/applications/:id/video', express.raw({ type: ['video/webm', 'video/mp4'], limit: '30mb' }), candidate.saveVideo);
router.put('/applications/:id/video', candidate.saveTranscript);
router.delete('/applications/:id/video', candidate.deleteVideo);

router.get('/applications/:id/slots', candidate.getSlots);
router.post('/applications/:id/slots', candidate.bookSlot);
router.post('/applications/:id/offer', candidate.answerOffer);

router.get('/messages', candidate.listThreads);
router.get('/messages/:id', candidate.getThread);
router.post('/messages/:id', candidate.sendMessage);

export default router;