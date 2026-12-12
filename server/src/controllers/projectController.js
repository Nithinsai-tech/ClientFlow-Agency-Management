import { asyncHandler } from "../utils/asyncHandler.js";
import {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject,
} from "../services/projectService.js";

export const list = asyncHandler(async (req, res) => {
  res.status(200).json(await listProjects(req.user.id, req.query));
});

export const get = asyncHandler(async (req, res) => {
  res.status(200).json(await getProject(req.user.id, req.params.id));
});

export const create = asyncHandler(async (req, res) => {
  res.status(201).json(await createProject(req.user.id, req.body));
});

export const update = asyncHandler(async (req, res) => {
  res.status(200).json(await updateProject(req.user.id, req.params.id, req.body));
});

export const remove = asyncHandler(async (req, res) => {
  res.status(200).json(await deleteProject(req.user.id, req.params.id, { force: req.query.force || false }));
});
