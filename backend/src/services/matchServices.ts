import { sql, withActor } from "../config/query.js";
import type { ProposeMatch } from "../interface/match.interface.js";

async function readCandidateTripsForRequest(requestId: string) {
  const query = `
    SELECT
      c.request_id,
      c.trip_id,
      c.score::float AS "score",
      c.score_parts,
      c.score_version,
      c.created_at AS "candidateCreatedAt",
      t.current_location AS "currentLoc",
      t.destination,
      t.depart_date AS "departDate",
      t.arrival_date AS "arrivalDate",
      t.capacity_kg AS "capacityKg",
      t.reserved_kg AS "reservedKg",
      t.image_url AS "imageUrl",
      t.status AS "tripStatus",
      u.id AS traveler_id,
      u.name AS "travelerUsername"
    FROM match_candidates c
    JOIN trips t ON t.trip_id = c.trip_id
    JOIN "user" u ON u.id = t.user_id
    WHERE c.request_id = $1
      AND c.consumed_at IS NULL
      AND c.buyer_dismissed_at IS NULL
    ORDER BY c.score DESC, c.candidate_id DESC
  `;

  const result = await sql(query, [requestId]);
  return result.rows;
}

async function readCandidateRequestsForTrip(tripId: string) {
  const query = `
    SELECT
      c.request_id,
      c.trip_id,
      c.score::float AS "score",
      c.score_parts,
      c.score_version,
      c.created_at AS "candidateCreatedAt",
      r.title,
      r.description,
      r.estimated_price::float AS "estimatedPrice",
      r.weight_kg AS "weightKg",
      r.origin,
      r.delivery_location AS "deliveryLocation",
      r.image_url AS "imageUrl",
      r.status AS "requestStatus",
      r.buyer_id,
      u.name AS "buyerUsername"
    FROM match_candidates c
    JOIN requests r ON r.request_id = c.request_id
    JOIN "user" u ON u.id = r.buyer_id
    WHERE c.trip_id = $1
      AND c.consumed_at IS NULL
      AND c.traveler_dismissed_at IS NULL
    ORDER BY c.score DESC, c.candidate_id DESC
  `;

  const result = await sql(query, [tripId]);
  return result.rows;
}

async function dismissCandidate(
  requestId: string,
  tripId: string,
  side: 'buyer' | 'traveler'
) {
  const column =
    side === 'buyer' ? 'buyer_dismissed_at' : 'traveler_dismissed_at';
  const query = `
    UPDATE match_candidates
       SET ${column} = now(),
           updated_at = now()
     WHERE request_id = $1
       AND trip_id = $2
       AND consumed_at IS NULL
     RETURNING *
  `;

  const result = await sql(query, [requestId, tripId]);
  if (result.rowCount === 0) throw new Error('not found');
  return result.rows[0];
}

async function proposeMatch(actorId: string, data: ProposeMatch) {
  const query = `
    INSERT INTO matches (request_id, trip_id, proposed_by, proposed_fee, note)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING *
  `;
  const values = [
    data.request_id,
    data.trip_id,
    actorId,
    data.proposed_fee ?? null,
    data.note ?? null,
  ];

  const result = await sql(query, values);
  if (result.rowCount === 0) throw new Error('creation failed');
  return result.rows[0];
}

async function readMatchForActor(matchId: string) {
  const query = `
    SELECT
      m.*,
      r.buyer_id,
      r.status AS "request_status",
      r.title,
      t.user_id AS traveler_id,
      t.status AS "trip_status"
    FROM matches m
    JOIN requests r ON r.request_id = m.request_id
    JOIN trips t ON t.trip_id = m.trip_id
    WHERE m.match_id = $1
  `;

  const result = await sql(query, [matchId]);
  if (result.rowCount === 0) throw new Error('not found');
  return result.rows[0];
}

async function respondToMatch(
  actorId: string,
  matchId: string,
  action: 'accepted' | 'rejected' | 'withdrawn'
) {
  return withActor(actorId, async (q) => {
    const updated = await q(
      `
        UPDATE matches
           SET status = $2,
               responded_at = now()
         WHERE match_id = $1
           AND status = 'proposed'
         RETURNING *
      `,
      [matchId, action]
    );
    if (updated.rowCount === 0) throw new Error('conflict');

    if (action === 'accepted') {
      const match = updated.rows[0] as { request_id: string };
      await q(`UPDATE requests SET status = 'taken' WHERE request_id = $1`, [
        match.request_id,
      ]);
    }

    return updated.rows[0];
  });
}

async function queryMyMatches(userId: string) {
  const query = `
    SELECT
      m.match_id,
      m.request_id,
      m.trip_id,
      m.proposed_by,
      m.proposed_fee::float AS "proposedFee",
      m.note,
      m.status,
      m.responded_at AS "respondedAt",
      m.created_at AS "createdAt",
      r.title,
      r.weight_kg AS "weightKg",
      r.buyer_id,
      t.depart_date AS "departDate",
      t.destination,
      t.user_id AS traveler_id,
      bu.name AS "buyerUsername",
      tu.name AS "travelerUsername",
      tx.transaction_id,
      tx.status AS "transactionStatus"
    FROM matches m
    JOIN requests r ON r.request_id = m.request_id
    JOIN trips t ON t.trip_id = m.trip_id
    JOIN "user" bu ON bu.id = r.buyer_id
    JOIN "user" tu ON tu.id = t.user_id
    LEFT JOIN transactions tx ON tx.match_id = m.match_id
    WHERE r.buyer_id = $1 OR t.user_id = $1
    ORDER BY m.created_at DESC
  `;

  const result = await sql(query, [userId]);
  return result.rows;
}

export {
  readCandidateTripsForRequest,
  readCandidateRequestsForTrip,
  dismissCandidate,
  proposeMatch,
  readMatchForActor,
  respondToMatch,
  queryMyMatches,
};
