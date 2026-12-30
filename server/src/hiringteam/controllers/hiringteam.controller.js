import * as jobs from '../services/jobs.service.js';
import * as applications from '../services/applications.service.js';
import * as interviews from '../services/interviews.service.js';
import * as offers from '../services/offers.service.js';

export const dashboard = async (req, res) => res.json(await jobs.getDashboard(req.user, req.query));

export const listJobs = async (req, res) => res.json(await jobs.listJobs(req.user));
export const jobOptions = async (req, res) => res.json(await jobs.getFormOptions());
export const getJob = async (req, res) => res.json(await jobs.getJob(req.user, req.params.id));
export const createJob = async (req, res) => res.status(201).json(await jobs.createJob(req.user, req.body));
export const updateJob = async (req, res) => res.json(await jobs.updateJob(req.user, req.params.id, req.body));
export const approveJob = async (req, res) => res.json(await jobs.approveJob(req.user, req.params.id));
export const closeJob = async (req, res) => res.json(await jobs.closeJob(req.user, req.params.id));
export const addComment = async (req, res) => res.status(201).json(await jobs.addComment(req.user, req.params.id, req.body));

export const searchTalent = async (req, res) => res.json(await jobs.searchTalent(req.user, req.query));
export const inviteTalent = async (req, res) => res.status(201).json(await jobs.inviteTalent(req.user, req.body));

export const pipeline = async (req, res) => res.json(await applications.getPipeline(req.user, req.query));
export const getApplication = async (req, res) => res.json(await applications.getApplication(req.user, req.params.id));
export const saveScreening = async (req, res) => res.json(await applications.saveScreening(req.user, req.params.id, req.body));
export const advance = async (req, res) => res.json(await applications.advance(req.user, req.params.id));
export const reject = async (req, res) => res.json(await applications.reject(req.user, req.params.id, req.body));
export const decide = async (req, res) => res.json(await applications.decide(req.user, req.params.id, req.body));
export const getVideo = async (req, res) => {
  const video = await applications.getVideo(req.user, req.params.id);
  res.type(video.mimeType).send(Buffer.from(video.data));
};

export const listInterviews = async (req, res) => res.json(await interviews.listInterviews(req.user));
export const getInterview = async (req, res) => res.json(await interviews.getInterview(req.user, req.params.id));
export const updateInterview = async (req, res) => res.json(await interviews.updateInterview(req.user, req.params.id, req.body));
export const completeInterview = async (req, res) => res.json(await interviews.completeInterview(req.user, req.params.id));
export const submitScorecard = async (req, res) => res.status(201).json(await interviews.submitScorecard(req.user, req.params.id, req.body));

export const listOffers = async (req, res) => res.json(await offers.listOffers(req.user));
export const getOffer = async (req, res) => res.json(await offers.getOffer(req.user, req.params.id));
export const createOffer = async (req, res) => res.status(201).json(await offers.createOffer(req.user, req.params.id, req.body));
export const approveOffer = async (req, res) => res.json(await offers.approveOffer(req.user, req.params.id));
export const sendOffer = async (req, res) => res.json(await offers.sendOffer(req.user, req.params.id));
export const getHandoff = async (req, res) => res.json(await offers.getHandoff(req.user, req.params.id));

export const listThreads = async (req, res) => res.json(await applications.listThreads(req.user));
export const getThread = async (req, res) => res.json(await applications.getThread(req.user, req.params.id));
export const sendMessage = async (req, res) => {
  await applications.sendMessage(req.user, req.params.id, req.body);
  res.status(201).json({ ok: true });
};
