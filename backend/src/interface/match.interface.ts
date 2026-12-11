import { z } from 'zod';

const ProposeMatchSchema = z.object({
  request_id: z.uuid(),
  trip_id: z.uuid(),
  note: z.string().optional(),
  proposed_fee: z.number().nonnegative().optional(),
});

const RespondMatchSchema = z.object({
  action: z.enum(['accepted', 'rejected', 'withdrawn']),
});

const DismissCandidateSchema = z.object({
  request_id: z.uuid(),
  trip_id: z.uuid(),
});

type ProposeMatch = z.infer<typeof ProposeMatchSchema>;
type RespondMatch = z.infer<typeof RespondMatchSchema>;
type DismissCandidate = z.infer<typeof DismissCandidateSchema>;

export {
  ProposeMatchSchema,
  RespondMatchSchema,
  DismissCandidateSchema,
};

export type {
  ProposeMatch,
  RespondMatch,
  DismissCandidate,
};
