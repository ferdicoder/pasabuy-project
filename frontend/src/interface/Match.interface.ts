export interface ProposeMatchPayload {
  request_id: string;
  trip_id: string;
  proposed_fee?: number;
  note?: string;
}

export interface MatchProposalResponse {
  match_id: string;
  status: string;
}

export interface RespondMatchPayload {
  action: "accepted" | "rejected" | "withdrawn";
}
