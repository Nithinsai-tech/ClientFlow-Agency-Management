import { asyncHandler } from "../utils/asyncHandler.js";
import {
  createClient,
  deleteClient,
  getClient,
  listClients,
  updateClient,
} from "../services/clientService.js";

export const list = asyncHandler(async (req, res) => {
  res.status(200).json(await listClients(req.user.id, req.query));
});

export const get = asyncHandler(async (req, res) => {
  res.status(200).json(await getClient(req.user.id, req.params.id));
});

export const create = asyncHandler(async (req, res) => {
  res.status(201).json(await createClient(req.user.id, req.body));
});

export const update = asyncHandler(async (req, res) => {
  res.status(200).json(await updateClient(req.user.id, req.params.id, req.body));
});

export const remove = asyncHandler(async (req, res) => {
  res.status(200).json(await deleteClient(req.user.id, req.params.id, { force: req.query.force || false }));
});
