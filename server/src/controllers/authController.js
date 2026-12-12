import { asyncHandler } from "../utils/asyncHandler.js";
import { getCurrentUser, loginUser, registerUser, rotateMcpToken } from "../services/authService.js";

export const register = asyncHandler(async (req, res) => {
  const result = await registerUser({
    name: req.body.name,
    email: req.body.email,
    password: req.body.password,
    agencyName: req.body.agencyName,
  });
  res.status(201).json(result);
});

export const login = asyncHandler(async (req, res) => {
  const result = await loginUser({
    email: req.body.email,
    password: req.body.password,
  });
  res.status(200).json(result);
});

export const me = asyncHandler(async (req, res) => {
  const result = await getCurrentUser(req.user.id);
  res.status(200).json(result);
});

export const rotateToken = asyncHandler(async (req, res) => {
  const result = await rotateMcpToken(req.user.id);
  res.status(200).json(result);
});
