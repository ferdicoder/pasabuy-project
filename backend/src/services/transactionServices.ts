import { sql, withActor } from "../config/query.js";
import type { CreateTransaction } from "../interface/transaction.interface.js";

async function createTransaction(actorId: string, data: CreateTransaction) {
  return withActor(actorId, async (q) => {
    const result = await q(
      `
        INSERT INTO transactions (
          match_id, buyer_id, traveler_id, weight_kg, currency,
          item_price, service_fee, delivery_fee
        )
        SELECT
          m.match_id,
          r.buyer_id,
          t.user_id,
          $2,
          $3,
          $4,
          $5,
          $6
        FROM matches m
        JOIN requests r ON r.request_id = m.request_id
        JOIN trips t ON t.trip_id = m.trip_id
        WHERE m.match_id = $1
        RETURNING *
      `,
      [
        data.match_id,
        data.weight_kg,
        data.currency,
        data.item_price,
        data.service_fee,
        data.delivery_fee,
      ]
    );
    if (result.rowCount === 0) throw new Error('not found');
    return result.rows[0];
  });
}

async function readTransactionForActor(transactionId: string) {
  const query = `
    SELECT
      tx.*,
      tx.total_price::float AS "totalPrice",
      tx.item_price::float AS "itemPrice",
      tx.service_fee::float AS "serviceFee",
      tx.delivery_fee::float AS "deliveryFee",
      tx.weight_kg::float AS "weightKg",
      r.buyer_id,
      t.user_id AS traveler_id,
      r.title,
      bu.name AS "buyerUsername",
      tu.name AS "travelerUsername"
    FROM transactions tx
    JOIN matches m ON m.match_id = tx.match_id
    JOIN requests r ON r.request_id = m.request_id
    JOIN trips t ON t.trip_id = m.trip_id
    JOIN "user" bu ON bu.id = tx.buyer_id
    JOIN "user" tu ON tu.id = tx.traveler_id
    WHERE tx.transaction_id = $1
  `;

  const result = await sql(query, [transactionId]);
  if (result.rowCount === 0) throw new Error('not found');
  return result.rows[0];
}

async function queryMyTransactions(userId: string) {
  const query = `
    SELECT
      tx.transaction_id,
      tx.match_id,
      tx.status,
      tx.weight_kg::float AS "weightKg",
      tx.currency,
      tx.item_price::float AS "itemPrice",
      tx.service_fee::float AS "serviceFee",
      tx.delivery_fee::float AS "deliveryFee",
      tx.total_price::float AS "totalPrice",
      tx.purchased_at AS "purchasedAt",
      tx.delivered_at AS "deliveredAt",
      tx.completed_at AS "completedAt",
      tx.cancelled_at AS "cancelledAt",
      tx.cancel_reason AS "cancelReason",
      tx.created_at AS "createdAt",
      tx.buyer_id,
      tx.traveler_id,
      bu.name AS "buyerUsername",
      tu.name AS "travelerUsername",
      r.title
    FROM transactions tx
    JOIN "user" bu ON bu.id = tx.buyer_id
    JOIN "user" tu ON tu.id = tx.traveler_id
    JOIN matches m ON m.match_id = tx.match_id
    JOIN requests r ON r.request_id = m.request_id
    WHERE tx.buyer_id = $1 OR tx.traveler_id = $1
    ORDER BY tx.created_at DESC
  `;

  const result = await sql(query, [userId]);
  return result.rows;
}

async function updateTransactionStatus(
  actorId: string,
  transactionId: string,
  status: 'purchased' | 'in_transit' | 'delivered' | 'completed' | 'cancelled' | 'disputed',
  cancelReason?: string
) {
  return withActor(actorId, async (q) => {
    const cancelling = status === 'cancelled';
    const result = await q(
      `
        UPDATE transactions
           SET status = $2,
               cancelled_by = CASE WHEN $3 THEN $4 ELSE cancelled_by END,
               cancel_reason = CASE WHEN $3 THEN $5 ELSE cancel_reason END
         WHERE transaction_id = $1
         RETURNING *
      `,
      [transactionId, status, cancelling, actorId, cancelReason ?? null]
    );
    if (result.rowCount === 0) throw new Error('not found');
    return result.rows[0];
  });
}

async function readTransactionEvents(transactionId: string) {
  const query = `
    SELECT
      e.event_id,
      e.from_status AS "fromStatus",
      e.to_status AS "toStatus",
      e.actor_id AS "actorId",
      u.name AS "actorUsername",
      e.note,
      e.created_at AS "createdAt"
    FROM transaction_events e
    LEFT JOIN "user" u ON u.id = e.actor_id
    WHERE e.transaction_id = $1
    ORDER BY e.created_at ASC, e.event_id ASC
  `;

  const result = await sql(query, [transactionId]);
  return result.rows;
}

export {
  createTransaction,
  readTransactionForActor,
  queryMyTransactions,
  updateTransactionStatus,
  readTransactionEvents,
};
