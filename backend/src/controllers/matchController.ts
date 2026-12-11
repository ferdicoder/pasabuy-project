import type { Request, Response } from 'express';
import {
  ProposeMatchSchema,
  RespondMatchSchema,
  DismissCandidateSchema,
} from '../interface/match.interface.js';

import {
  readCandidateTripsForRequest,
  readCandidateRequestsForTrip,
  dismissCandidate,
  proposeMatch,
  readMatchForActor,
  respondToMatch,
  queryMyMatches,
} from '../services/matchServices.js';
import { readOneReqList } from '../services/requestServices.js';
import { readOneTrip } from '../services/tripServices.js';
import { validateBody } from '../utils/validateBody.js';

function errorStatus(error: unknown): { status: number; message?: string } {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === '23505'
  ) {
    return { status: 409, message: 'conflict' };
  }
  if (error instanceof Error && error.message === 'conflict') {
    return { status: 409, message: 'conflict' };
  }
  if (error instanceof Error && error.message === 'not found') {
    return { status: 404 };
  }
  if (
    error instanceof Error &&
    (error.message.includes('must') ||
      error.message.includes('cannot') ||
      error.message.includes('only') ||
      error.message.includes('Invalid') ||
      error.message.includes('Request must be'))
  ) {
    return { status: 400, message: error.message };
  }
  return { status: 500 };
}

async function getCandidatesForRequest(
  req: Request<{ id: string }>,
  res: Response
) {
  if (!req.user) return res.sendStatus(401);
  const requestId = req.params.id;
  if (!requestId || typeof requestId !== 'string') return res.sendStatus(400);

  try {
    const request = await readOneReqList(requestId);
    if (!request) return res.sendStatus(404);
    if (request.buyer_id !== req.user.id) return res.sendStatus(403);

    const candidates = await readCandidateTripsForRequest(requestId);
    return res.status(200).json(candidates);
  } catch (error) {
    const { status } = errorStatus(error);
    if (status === 404) return res.sendStatus(404);
    console.log(`${error}`);
    return res.sendStatus(status);
  }
}

async function getCandidatesForTrip(
  req: Request<{ id: string }>,
  res: Response
) {
  if (!req.user) return res.sendStatus(401);
  const tripId = req.params.id;
  if (!tripId || typeof tripId !== 'string') return res.sendStatus(400);

  try {
    const trip = await readOneTrip(tripId);
    if (!trip) return res.sendStatus(404);
    if (trip.user_id !== req.user.id) return res.sendStatus(403);

    const candidates = await readCandidateRequestsForTrip(tripId);
    return res.status(200).json(candidates);
  } catch (error) {
    const { status } = errorStatus(error);
    if (status === 404) return res.sendStatus(404);
    console.log(`${error}`);
    return res.sendStatus(status);
  }
}

async function dismiss(req: Request, res: Response) {
  if (!req.user) return res.sendStatus(401);

  const result = validateBody(DismissCandidateSchema, req.body);
  if (!result.success) return res.sendStatus(400);

  const { request_id, trip_id } = result.data;

  try {
    const request = await readOneReqList(request_id);
    const trip = await readOneTrip(trip_id);
    if (!request || !trip) return res.sendStatus(404);

    let side: 'buyer' | 'traveler' | null = null;
    if (request.buyer_id === req.user.id) side = 'buyer';
    else if (trip.user_id === req.user.id) side = 'traveler';
    if (!side) return res.sendStatus(403);

    const candidate = await dismissCandidate(request_id, trip_id, side);
    return res.status(200).json(candidate);
  } catch (error) {
    const { status, message } = errorStatus(error);
    if (status === 404) return res.sendStatus(404);
    console.log(`${error}`);
    return message
      ? res.status(status).json({ message })
      : res.sendStatus(status);
  }
}

async function postPropose(req: Request, res: Response) {
  if (!req.user) return res.sendStatus(401);

  const result = validateBody(ProposeMatchSchema, req.body);
  if (!result.success) return res.sendStatus(400);

  const { request_id, trip_id } = result.data;

  try {
    const request = await readOneReqList(request_id);
    const trip = await readOneTrip(trip_id);
    if (!request || !trip) return res.sendStatus(404);

    const isBuyer = request.buyer_id === req.user.id;
    const isTraveler = trip.user_id === req.user.id;
    if (!isBuyer && !isTraveler) return res.sendStatus(403);

    const match = await proposeMatch(req.user.id, result.data);
    return res.status(201).json(match);
  } catch (error) {
    const { status, message } = errorStatus(error);
    console.log(`${error}`);
    return message
      ? res.status(status).json({ message })
      : res.sendStatus(status);
  }
}

async function patchRespond(
  req: Request<{ id: string }>,
  res: Response
) {
  if (!req.user) return res.sendStatus(401);

  const matchId = req.params.id;
  if (!matchId || typeof matchId !== 'string') return res.sendStatus(400);

  const result = validateBody(RespondMatchSchema, req.body);
  if (!result.success) return res.sendStatus(400);

  const { action } = result.data;

  try {
    const match = await readMatchForActor(matchId);
    if (!match) return res.sendStatus(404);
    const actor = req.user.id;

    if (action === 'withdrawn') {
      if (match.proposed_by !== actor) return res.sendStatus(403);
    } else {
      if (match.proposed_by === actor) return res.sendStatus(403);
      const isCounterparty =
        actor === match.buyer_id || actor === match.traveler_id;
      if (!isCounterparty) return res.sendStatus(403);
    }

    const updated = await respondToMatch(actor, matchId, action);
    return res.status(200).json(updated);
  } catch (error) {
    const { status, message } = errorStatus(error);
    if (status === 404) return res.sendStatus(404);
    console.log(`${error}`);
    return message
      ? res.status(status).json({ message })
      : res.sendStatus(status);
  }
}

async function getMyMatches(req: Request, res: Response) {
  if (!req.user) return res.sendStatus(401);

  try {
    const matches = await queryMyMatches(req.user.id);
    return res.status(200).json(matches);
  } catch (error) {
    console.log(`${error}`);
    return res.sendStatus(500);
  }
}

export {
  getCandidatesForRequest,
  getCandidatesForTrip,
  dismiss,
  postPropose,
  patchRespond,
  getMyMatches,
};
