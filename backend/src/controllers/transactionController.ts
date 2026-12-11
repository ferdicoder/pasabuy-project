import type { Request, Response } from 'express';
import {
  CreateTransactionSchema,
  UpdateTransactionStatusSchema,
} from '../interface/transaction.interface.js';

import {
  createTransaction,
  readTransactionForActor,
  queryMyTransactions,
  updateTransactionStatus,
  readTransactionEvents,
} from '../services/transactionServices.js';
import { readMatchForActor } from '../services/matchServices.js';
import { validateBody } from '../utils/validateBody.js';

type TxnStatus =
  | 'awaiting_purchase'
  | 'purchased'
  | 'in_transit'
  | 'delivered'
  | 'completed'
  | 'cancelled'
  | 'disputed';

function errorStatus(error: unknown): { status: number; message?: string } {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === '23505'
  ) {
    return { status: 409, message: 'conflict' };
  }
  if (error instanceof Error && error.message === 'not found') {
    return { status: 404 };
  }
  if (error instanceof Error && error.message === 'conflict') {
    return { status: 409, message: 'conflict' };
  }
  if (
    error instanceof Error &&
    (error.message.includes('Invalid') ||
      error.message.includes('can only') ||
      error.message.includes('must match') ||
      error.message.includes('A transaction'))
  ) {
    return { status: 400, message: error.message };
  }
  return { status: 500 };
}

// Traveler buys and carries; buyer confirms and may cancel pre-delivery;
// either party may dispute. The DB whitelist enforces legal transitions.
function canAdvance(
  role: 'buyer' | 'traveler',
  from: TxnStatus,
  to: 'purchased' | 'in_transit' | 'delivered' | 'completed' | 'cancelled' | 'disputed'
): boolean {
  if (to === 'disputed') return true;
  if (to === 'completed') return role === 'buyer';
  if (to === 'purchased' || to === 'in_transit' || to === 'delivered') {
    return role === 'traveler';
  }
  if (to === 'cancelled') {
    return role === 'buyer' || from === 'disputed';
  }
  return false;
}

async function postCreateTransaction(req: Request, res: Response) {
  if (!req.user) return res.sendStatus(401);

  const result = validateBody(CreateTransactionSchema, req.body);
  if (!result.success) return res.sendStatus(400);

  try {
    const match = await readMatchForActor(result.data.match_id);
    if (!match) return res.sendStatus(404);
    const actor = req.user.id;
    if (actor !== match.buyer_id && actor !== match.traveler_id) {
      return res.sendStatus(403);
    }

    const transaction = await createTransaction(actor, result.data);
    return res.status(201).json(transaction);
  } catch (error) {
    const { status, message } = errorStatus(error);
    if (status === 404) return res.sendStatus(404);
    console.log(`${error}`);
    return message
      ? res.status(status).json({ message })
      : res.sendStatus(status);
  }
}

async function getOneTransaction(
  req: Request<{ id: string }>,
  res: Response
) {
  if (!req.user) return res.sendStatus(401);
  const transactionId = req.params.id;
  if (!transactionId || typeof transactionId !== 'string') {
    return res.sendStatus(400);
  }

  try {
    const transaction = await readTransactionForActor(transactionId);
    if (!transaction) return res.sendStatus(404);
    if (
      transaction.buyer_id !== req.user.id &&
      transaction.traveler_id !== req.user.id
    ) {
      return res.sendStatus(403);
    }
    return res.status(200).json(transaction);
  } catch (error) {
    const { status } = errorStatus(error);
    if (status === 404) return res.sendStatus(404);
    console.log(`${error}`);
    return res.sendStatus(status);
  }
}

async function getMyTransactions(req: Request, res: Response) {
  if (!req.user) return res.sendStatus(401);

  try {
    const transactions = await queryMyTransactions(req.user.id);
    return res.status(200).json(transactions);
  } catch (error) {
    console.log(`${error}`);
    return res.sendStatus(500);
  }
}

async function patchTransactionStatus(
  req: Request<{ id: string }>,
  res: Response
) {
  if (!req.user) return res.sendStatus(401);
  const transactionId = req.params.id;
  if (!transactionId || typeof transactionId !== 'string') {
    return res.sendStatus(400);
  }

  const result = validateBody(UpdateTransactionStatusSchema, req.body);
  if (!result.success) return res.sendStatus(400);

  const actor = req.user.id;

  try {
    const transaction = await readTransactionForActor(transactionId);
    if (!transaction) return res.sendStatus(404);
    if (
      transaction.buyer_id !== actor &&
      transaction.traveler_id !== actor
    ) {
      return res.sendStatus(403);
    }

    const role =
      transaction.buyer_id === actor ? ('buyer' as const) : ('traveler' as const);
    const from = transaction.status as TxnStatus;
    if (!canAdvance(role, from, result.data.status)) {
      return res.sendStatus(403);
    }

    const updated = await updateTransactionStatus(
      actor,
      transactionId,
      result.data.status,
      result.data.cancel_reason
    );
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

async function getTransactionEvents(
  req: Request<{ id: string }>,
  res: Response
) {
  if (!req.user) return res.sendStatus(401);
  const transactionId = req.params.id;
  if (!transactionId || typeof transactionId !== 'string') {
    return res.sendStatus(400);
  }

  try {
    const transaction = await readTransactionForActor(transactionId);
    if (!transaction) return res.sendStatus(404);
    if (
      transaction.buyer_id !== req.user.id &&
      transaction.traveler_id !== req.user.id
    ) {
      return res.sendStatus(403);
    }

    const events = await readTransactionEvents(transactionId);
    return res.status(200).json(events);
  } catch (error) {
    const { status } = errorStatus(error);
    if (status === 404) return res.sendStatus(404);
    console.log(`${error}`);
    return res.sendStatus(status);
  }
}

export {
  postCreateTransaction,
  getOneTransaction,
  getMyTransactions,
  patchTransactionStatus,
  getTransactionEvents,
};
