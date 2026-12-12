import { asyncHandler } from "../utils/asyncHandler.js";
import {
  createTask,
  deleteTask,
  getTask,
  listTasks,
  updateTask,
} from "../services/taskService.js";

export const list = asyncHandler(async (req, res) => {
  res.status(200).json(await listTasks(req.user.id, req.query));
});

export const get = asyncHandler(async (req, res) => {
  res.status(200).json(await getTask(req.user.id, req.params.id));
});

export const create = asyncHandler(async (req, res) => {
  res.status(201).json(await createTask(req.user.id, req.body));
});

export const update = asyncHandler(async (req, res) => {
  res.status(200).json(await updateTask(req.user.id, req.params.id, req.body));
});

export const remove = asyncHandler(async (req, res) => {
  res.status(200).json(await deleteTask(req.user.id, req.params.id));
});
