import { pool } from "./connectDB.js";
import type { QueryResult, QueryResultRow } from "pg";

export async function sql<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  return pool.query(text, params);
}

type SqlFn = <T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
) => Promise<QueryResult<T>>;

// Runs fn inside a single client transaction with app.current_user_id set,
// so DB triggers (e.g. transaction_events.actor_id) know who is acting.
export async function withActor<T>(
  actorId: string,
  fn: (q: SqlFn) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.current_user_id', $1, true)", [
      actorId,
    ]);
    const result = await fn((text, params) => client.query(text, params));
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
