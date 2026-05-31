import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listUsers = asyncHandler(async (req, res) => {
  const users = await User.find({ organization: req.user.organization }).sort({ createdAt: -1 });
  res.json({ data: users.map((user) => user.toSafeJSON()) });
});

export const updateUserRole = asyncHandler(async (req, res) => {
  if (req.params.id === req.user.id) {
    throw new AppError(400, 'SELF_ROLE_UPDATE_NOT_ALLOWED', 'You cannot change your own role');
  }

  const user = await User.findOneAndUpdate(
    { _id: req.params.id, organization: req.user.organization },
    { role: req.body.role },
    { new: true }
  );

  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found in your organization');
  }

  res.json({ data: user.toSafeJSON() });
});

export const deleteUser = asyncHandler(async (req, res) => {
  if (req.params.id === req.user.id) {
    throw new AppError(400, 'SELF_DELETE_NOT_ALLOWED', 'You cannot delete yourself');
  }

  const user = await User.findOneAndDelete({
    _id: req.params.id,
    organization: req.user.organization
  });

  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found in your organization');
  }

  res.status(204).send();
});
