import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Organization } from '../models/Organization.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { Roles } from '../utils/constants.js';
import { hashToken, newTokenId, signAccessToken, signRefreshToken } from '../utils/tokens.js';

function refreshExpiryDate() {
  const days = Number.parseInt(env.jwtRefreshExpiresIn, 10) || 7;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

async function issueTokenPair(user) {
  const tokenId = newTokenId();
  const refreshToken = signRefreshToken(user, tokenId);
  user.refreshTokens.push({
    tokenId,
    tokenHash: hashToken(refreshToken),
    expiresAt: refreshExpiryDate()
  });
  await user.save();

  return {
    accessToken: signAccessToken(user),
    refreshToken
  };
}

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, organizationName, organizationId } = req.body;

  let organization;
  let role = Roles.MEMBER;

  if (organizationName) {
    organization = await Organization.create({ name: organizationName });
    role = Roles.ADMIN;
  } else {
    organization = await Organization.findById(organizationId);
    if (!organization) {
      throw new AppError(404, 'ORGANIZATION_NOT_FOUND', 'Organization not found');
    }
  }

  const user = await User.create({
    name,
    email,
    password,
    role,
    organization: organization.id
  });

  const tokens = await issueTokenPair(user);

  res.status(201).json({
    user: user.toSafeJSON(),
    tokens
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

  if (!user || !(await user.comparePassword(password))) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  user.refreshTokens = user.refreshTokens.filter((token) => token.expiresAt > new Date());
  const tokens = await issueTokenPair(user);

  res.json({
    user: user.toSafeJSON(),
    tokens
  });
});

export const refresh = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  let payload;
  try {
    payload = jwt.verify(refreshToken, env.jwtRefreshSecret);
  } catch {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is invalid or expired');
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token user no longer exists');
  }

  const tokenHash = hashToken(refreshToken);
  const storedToken = user.refreshTokens.find(
    (token) => token.tokenId === payload.tokenId && token.tokenHash === tokenHash
  );

  if (!storedToken || storedToken.expiresAt <= new Date()) {
    user.refreshTokens = [];
    await user.save();
    throw new AppError(401, 'REFRESH_TOKEN_REUSE_DETECTED', 'Refresh token rotation failed');
  }

  user.refreshTokens = user.refreshTokens.filter((token) => token.tokenId !== payload.tokenId);
  const tokens = await issueTokenPair(user);

  res.json({ tokens });
});

export const logout = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  if (refreshToken) {
    const tokenHash = hashToken(refreshToken);
    await User.updateOne(
      { _id: req.user.id },
      { $pull: { refreshTokens: { tokenHash } } }
    );
  }

  res.status(204).send();
});
