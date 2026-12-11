import { Router } from "express";
import {
  postCreateTransaction,
  getOneTransaction,
  getMyTransactions,
  patchTransactionStatus,
  getTransactionEvents,
} from "../controllers/transactionController.js";
import { requireAuth } from "../middlewares/requireAuth.js";

const transactionRouter = Router();

export default transactionRouter
  .post('/create', requireAuth, postCreateTransaction)
  .get('/get/:id', requireAuth, getOneTransaction)
  .get('/myTransactions', requireAuth, getMyTransactions)
  .patch('/status/:id', requireAuth, patchTransactionStatus)
  .get('/events/:id', requireAuth, getTransactionEvents)
