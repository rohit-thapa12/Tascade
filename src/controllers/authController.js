import { promisify } from 'node:util';
import bcrypt from 'bcryptjs';
import { getCsrfToken } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { User } from '../models/User.js';
import { loginBody, passwordBody, profileBody, registerBody, validate } from '../validation.js';

const BCRYPT_ROUNDS = 12;
// Compared when the email is unknown, so both failures take the same time.
const DUMMY_HASH = bcrypt.hashSync('not a real password', BCRYPT_ROUNDS);

async function signIn(req, user) {
  // A new session ID stops an attacker from reusing one they planted earlier.
  await promisify(req.session.regenerate).call(req.session);
  req.session.userId = user.id;
  req.session.sessionVersion = user.sessionVersion;
  return { user, csrfToken: getCsrfToken(req) };
}

async function checkCurrentPassword(user, password) {
  const { passwordHash } = await User.findById(user.id).select('+passwordHash').orFail();
  if (!password || !(await bcrypt.compare(password, passwordHash))) {
    // 400 rather than 401: the session itself is still valid.
    const message = password ? 'Current password is incorrect' : 'Enter your current password';
    throw new HttpError(400, message, { currentPassword: message });
  }
}

export function csrf(req, res) {
  res.json({ csrfToken: getCsrfToken(req) });
}

export async function register(req, res) {
  const { name, email, password } = validate(registerBody, req.body);
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  // The unique index rejects duplicates, see errorHandler.
  const user = await User.create({ name, email, passwordHash });
  res.status(201).json(await signIn(req, user));
}

export async function login(req, res) {
  const { email, password } = validate(loginBody, req.body);
  const user = await User.findOne({ email }).select('+passwordHash');
  const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !matches) throw new HttpError(401, 'Incorrect email or password');
  res.json(await signIn(req, user));
}

export async function logout(req, res) {
  await promisify(req.session.destroy).call(req.session);
  res.clearCookie('tascade.sid');
  res.status(204).end();
}

export function me(req, res) {
  res.json({ user: req.user, csrfToken: getCsrfToken(req) });
}

export async function updateProfile(req, res) {
  const { currentPassword, ...changes } = validate(profileBody, req.body);
  if (changes.email && changes.email !== req.user.email) {
    await checkCurrentPassword(req.user, currentPassword);
  }
  req.user.set(changes);
  await req.user.save();
  res.json({ user: req.user });
}

export async function changePassword(req, res) {
  const { currentPassword, password } = validate(passwordBody, req.body);
  await checkCurrentPassword(req.user, currentPassword);

  const user = await User.findByIdAndUpdate(
    req.user.id,
    {
      $set: { passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS) },
      $inc: { sessionVersion: 1 },
    },
    { returnDocument: 'after' },
  ).orFail();
  req.session.sessionVersion = user.sessionVersion;
  res.status(204).end();
}
