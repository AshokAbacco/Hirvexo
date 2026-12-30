import * as service from '../services/candidates.service.js';
import * as profile from '../services/profile.service.js';

const done = (res, status = 200) => res.status(status).json({ ok: true });

export const register = async (req, res) => res.status(201).json(await profile.register(await profile.readForm(req)));
export const listJobs = async (req, res) => res.json(await service.listJobs(req.query));
export const getJob = async (req, res) => res.json(await service.getJob(req.params.id));
export const getStatus = async (req, res) => res.json(await service.getStatus(req.params.token));

export const getProfile = async (req, res) => res.json(await profile.getProfile(req.user));
export const updateProfile = async (req, res) => res.json(await profile.updateProfile(req.user, req.body));
export const getResume = async (req, res) => {
  const { data, mimeType, fileName } = await profile.getResume(req.user);
  res.attachment(fileName).type(mimeType).set('X-Content-Type-Options', 'nosniff').send(Buffer.from(data));
};
export const saveResume = async (req, res) => res.json(await profile.saveResume(req.user, await profile.readForm(req)));
export const eraseMe = async (req, res) => {
  await profile.eraseMe(req.user, req.body);
  done(res);
};

export const apply = async (req, res) => res.status(201).json(await service.apply(req.user, req.params.id));
export const listApplications = async (req, res) => res.json(await service.listApplications(req.user));
export const answerInvitation = async (req, res) => res.json(await service.answerInvitation(req.user, req.params.id, req.body));
export const withdraw = async (req, res) => res.json(await service.withdraw(req.user, req.params.id));
export const rate = async (req, res) => {
  await service.rate(req.user, req.params.id, req.body);
  done(res);
};

export const getChallenge = async (req, res) => res.json(await service.getChallenge(req.user, req.params.id));
export const startChallenge = async (req, res) => res.json(await service.startChallenge(req.user, req.params.id));
export const saveAnswer = async (req, res) => res.json(await service.saveAnswer(req.user, req.params.id, req.body, false));
export const submitAnswer = async (req, res) => res.json(await service.saveAnswer(req.user, req.params.id, req.body, true));

export const saveVideo = async (req, res) => {
  await service.saveVideo(req.user, req.params.id, req.body, req.headers['content-type']);
  done(res, 201);
};
export const saveTranscript = async (req, res) => {
  await service.saveTranscript(req.user, req.params.id, req.body);
  done(res);
};
export const deleteVideo = async (req, res) => {
  await service.deleteVideo(req.user, req.params.id);
  done(res);
};

export const getSlots = async (req, res) => res.json(await service.getSlots(req.user, req.params.id));
export const bookSlot = async (req, res) => res.json(await service.bookSlot(req.user, req.params.id, req.body));
export const answerOffer = async (req, res) => res.json(await service.answerOffer(req.user, req.params.id, req.body));

export const listThreads = async (req, res) => res.json(await service.listThreads(req.user));
export const getThread = async (req, res) => res.json(await service.getThread(req.user, req.params.id));
export const sendMessage = async (req, res) => {
  await service.sendMessage(req.user, req.params.id, req.body);
  done(res, 201);
};