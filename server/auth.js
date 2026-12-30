// Login, token checks and role checks shared by the three modules.
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { prisma } from './db.js';
import { HttpError, check, audit } from './helpers.js';

const publicUser = ({ id, name, email, role, position, department }) => ({ id, name, email, role, position, department });
export const createSession = (user) => ({
  token: jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '8h' }),
  user: publicUser(user)
});
export const hashPassword = (password) => {
  if (typeof password !== 'string' || password.length < 8 || password.length > 72) throw new HttpError(400, 'Use a password of 8 to 72 characters.');
  return bcrypt.hash(password, 10);
};

// Slows down password guessing: 10 failed tries per email and address in 15 minutes.
const failures = new Map();
const WINDOW = 15 * 60 * 1000;
const NO_USER_HASH = bcrypt.hashSync('no-such-user', 10);

/** login() accepts every account. login('ADMIN') accepts only that role. */
export const login = (role) => async (req, res) => {
  const { email, password } = check(req.body, { email: 'email', password: 'text:200' });
  const key = `${req.ip}|${email}`;
  const recent = (failures.get(key) ?? []).filter((t) => Date.now() - t < WINDOW);
  if (recent.length >= 10) throw new HttpError(429, 'Too many attempts. Try again in 15 minutes.');

  const user = await prisma.user.findUnique({ where: { email } });
  const matches = await bcrypt.compare(password, user?.passwordHash ?? NO_USER_HASH);
  if (!user || !matches || (role && user.role !== role)) {
    failures.set(key, [...recent, Date.now()]);
    if (failures.size > 5000) failures.clear();
    throw new HttpError(401, 'Wrong email or password.');
  }
  if (!user.active) throw new HttpError(403, 'This account is turned off. Contact your admin.');
  failures.delete(key);
  await audit(user, 'LOGIN', 'User', user.id);
  res.json(createSession(user));
};

export const requireRole = (role) => async (req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer /, '');
  if (!token) throw new HttpError(401, 'Please sign in.');
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    throw new HttpError(401, error.name === 'TokenExpiredError' ? 'Your session has expired. Please sign in again.' : 'Please sign in again.');
  }
  // Read the user every time, so a turned-off account loses access straight away.
  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user?.active) throw new HttpError(401, 'Please sign in again.');
  if (user.role !== role) throw new HttpError(403, 'You do not have access to this section.');
  req.user = user;
  next();
};

export const requirePosition = (...positions) => (req, res, next) => {
  if (!positions.includes(req.user.position)) throw new HttpError(403, 'Your role cannot do this.');
  next();
};

export const me = (req, res) => res.json(publicUser(req.user));

export const changePassword = async (req, res) => {
  const { current, next } = check(req.body, { current: 'text:200', next: 'text:72' });
  if (!(await bcrypt.compare(current, req.user.passwordHash))) throw new HttpError(400, 'Your current password is wrong.');
  await prisma.user.update({ where: { id: req.user.id }, data: { passwordHash: await hashPassword(next) } });
  await audit(req.user, 'PASSWORD_CHANGED', 'User', req.user.id);
  res.json({ ok: true });
};