import { Router } from "express";
import {
  getCandidatesForRequest,
  getCandidatesForTrip,
  dismiss,
  postPropose,
  patchRespond,
  getMyMatches,
} from "../controllers/matchController.js";
import { requireAuth } from "../middlewares/requireAuth.js";

const matchRouter = Router();

export default matchRouter
  .get('/candidates/forRequest/:id', requireAuth, getCandidatesForRequest)
  .get('/candidates/forTrip/:id', requireAuth, getCandidatesForTrip)
  .patch('/candidates/dismiss', requireAuth, dismiss)
  .post('/propose', requireAuth, postPropose)
  .patch('/respond/:id', requireAuth, patchRespond)
  .get('/myMatches', requireAuth, getMyMatches)
