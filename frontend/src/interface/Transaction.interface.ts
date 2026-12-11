export type TransactionStatus =
  | "awaiting_purchase"
  | "purchased"
  | "in_transit"
  | "delivered"
  | "completed"
  | "cancelled"
  | "disputed";

export interface MyMatch {
  match_id: string;
  status: string;
  request_id: string;
  trip_id: string;
  proposed_by: string;
  proposedFee: number | null;
  note: string | null;
  transaction_id: string | null;
  transactionStatus: TransactionStatus | null;
  title: string;
  weightKg: number;
  buyer_id: string;
  traveler_id: string;
  buyerUsername: string;
  travelerUsername: string;
  departDate: string;
  destination: string | null;
}

export interface Transaction {
  transaction_id: string;
  match_id: string;
  status: TransactionStatus;
  weightKg: number;
  currency: string;
  itemPrice: number;
  serviceFee: number;
  deliveryFee: number;
  totalPrice: number;
  purchasedAt: string | null;
  deliveredAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  createdAt: string;
  buyer_id: string;
  traveler_id: string;
  buyerUsername: string;
  travelerUsername: string;
  title: string;
}

export interface TransactionEvent {
  event_id: string;
  fromStatus: TransactionStatus | null;
  toStatus: TransactionStatus;
  actorId: string | null;
  actorUsername: string | null;
  note: string | null;
  createdAt: string;
}

export interface CreateTransactionPayload {
  match_id: string;
  weight_kg: number;
  item_price: number;
  service_fee: number;
  delivery_fee: number;
  currency: string;
}

export interface UpdateTransactionStatusPayload {
  status: Exclude<TransactionStatus, "awaiting_purchase">;
  cancel_reason?: string;
}
