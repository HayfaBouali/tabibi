import bcrypt from 'bcrypt';
import { User, Patient, Doctor } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import {
  signAccessToken, signRefreshToken, verifyRefreshToken, hashToken,
} from '../utils/tokens.js';

const publicUser = (u) => ({
  id: u._id, nom: u.nom, email: u.email, telephone: u.telephone, role: u.role,
});

async function issueTokens(user) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  await User.updateOne({ _id: user._id }, { refreshTokenHash: hashToken(refreshToken) });
  return { accessToken, refreshToken };
}

export async function register({ nom, email, telephone, motDePasse, dateNaissance }) {
  const hash = await bcrypt.hash(motDePasse, 10);
  const user = await User.create({ nom, email, telephone, motDePasse: hash, role: 'PATIENT' });
  try {
    await Patient.create({ user: user._id, titulaire: user._id, nom, dateNaissance });
  } catch (err) {
    await User.deleteOne({ _id: user._id });
    throw err;
  }
  return { user: publicUser(user), ...(await issueTokens(user)) };
}

export async function login({ email, motDePasse }) {
  const user = await User.findOne({ email }).select('+motDePasse');
  const ok = user && (await bcrypt.compare(motDePasse, user.motDePasse));
  if (!ok) throw new AppError(401, 'Email ou mot de passe incorrect');
  if (!user.actif) throw new AppError(403, 'Compte suspendu');

  if (user.role === 'MEDECIN') {
    const doctor = await Doctor.findOne({ user: user._id }).select('valide');
    if (!doctor?.valide) {
      throw new AppError(403, "Compte médecin en attente de validation par l'administrateur");
    }
  }
  return { user: publicUser(user), ...(await issueTokens(user)) };
}

export async function refresh(refreshToken) {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError(401, 'Refresh token invalide ou expiré');
  }
  const user = await User.findById(payload.sub).select('+refreshTokenHash');
  if (!user || !user.actif || user.refreshTokenHash !== hashToken(refreshToken)) {
    throw new AppError(401, 'Refresh token invalide ou expiré');
  }
  return { user: publicUser(user), ...(await issueTokens(user)) };
}

export async function logout(userId) {
  await User.updateOne({ _id: userId }, { $unset: { refreshTokenHash: 1 } });
}

export async function me(userId) {
  const user = await User.findById(userId);
  if (!user || !user.actif) throw new AppError(401, 'Compte introuvable ou suspendu');
  return publicUser(user);
}