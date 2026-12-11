import { z } from 'zod';

const CreateTransactionSchema = z.object({
  match_id: z.uuid(),
  weight_kg: z.number().positive().max(9999.99),
  item_price: z.number().nonnegative(),
  service_fee: z.number().nonnegative(),
  delivery_fee: z.number().nonnegative().default(0),
  currency: z.string().length(3).default('PHP'),
});

const UpdateTransactionStatusSchema = z
  .object({
    status: z.enum([
      'purchased',
      'in_transit',
      'delivered',
      'completed',
      'cancelled',
      'disputed',
    ]),
    cancel_reason: z.string().min(1).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.status === 'cancelled' && !data.cancel_reason) {
      ctx.addIssue({
        code: 'custom',
        path: ['cancel_reason'],
        message: 'cancel_reason is required when cancelling',
      });
    }
  });

type CreateTransaction = z.infer<typeof CreateTransactionSchema>;
type UpdateTransactionStatus = z.infer<typeof UpdateTransactionStatusSchema>;

export {
  CreateTransactionSchema,
  UpdateTransactionStatusSchema,
};

export type {
  CreateTransaction,
  UpdateTransactionStatus,
};
