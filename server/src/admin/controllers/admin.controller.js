import * as service from '../services/admin.service.js';

export const overview = async (req, res) => res.json(await service.getOverview());
export const analytics = async (req, res) => res.json(await service.getAnalytics(req.query));

export const listUsers = async (req, res) => res.json(await service.listUsers(req.query));
export const createUser = async (req, res) => res.status(201).json(await service.createUser(req.user, req.body));
export const updateUser = async (req, res) => res.json(await service.updateUser(req.user, req.params.id, req.body));
export const setUserActive = async (req, res) => res.json(await service.setUserActive(req.user, req.params.id, req.body));
export const eraseUser = async (req, res) => {
  await service.eraseUser(req.user, req.params.id);
  res.json({ ok: true });
};

export const listJobs = async (req, res) => res.json(await service.listJobs());
export const setJobStatus = async (req, res) => res.json(await service.setJobStatus(req.user, req.params.id, req.body));

export const listTemplates = async (req, res) => res.json(await service.listTemplates());
export const saveTemplate = async (req, res) => res.json(await service.saveTemplate(req.user, req.params.id, req.body));
export const deleteTemplate = async (req, res) => {
  await service.deleteTemplate(req.user, req.params.id);
  res.json({ ok: true });
};

export const listAudit = async (req, res) => res.json(await service.listAudit(req.query));

export const getWorkspace = async (req, res) => res.json(await service.getWorkspace());
export const updateSettings = async (req, res) => res.json(await service.updateSettings(req.user, req.body));
export const eraseExpired = async (req, res) => res.json(await service.eraseExpired(req.user));

export const createEnquiry = async (req, res) => {
  await service.createEnquiry(req.body);
  res.status(201).json({ ok: true });
};
