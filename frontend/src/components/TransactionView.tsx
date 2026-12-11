import { useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CircleAlert,
  Clock3,
  MapPin,
  Package,
  PackageCheck,
  ReceiptText,
  ShieldAlert,
  Truck,
  X,
} from "lucide-react";
import { API } from "../config/api";
import { queryKeys } from "../config/queryKeys";
import { useFetch } from "../hooks/useAPI";
import type { RespondMatchPayload } from "../interface/Match.interface";
import type {
  CreateTransactionPayload,
  MyMatch,
  Transaction,
  TransactionEvent,
  TransactionStatus,
  UpdateTransactionStatusPayload,
} from "../interface/Transaction.interface";
import Header from "./Header";
import LoadingSpinner from "./LoadingSpinner";

interface TransactionViewProps {
  currentUserId?: string;
  transactions: Transaction[];
  matches: MyMatch[];
  isPending: boolean;
  isCreating: boolean;
  isUpdating: boolean;
  isResponding: boolean;
  errorMessage?: string;
  onRetry: () => void;
  onCreate: (payload: CreateTransactionPayload) => Promise<void>;
  onUpdateStatus: (
    transactionId: string,
    payload: UpdateTransactionStatusPayload,
  ) => Promise<void>;
  onRespondMatch: (
    matchId: string,
    payload: RespondMatchPayload,
  ) => Promise<void>;
}

const statusDetails: Record<
  TransactionStatus,
  { label: string; className: string; icon: ReactNode }
> = {
  awaiting_purchase: {
    label: "Awaiting purchase",
    className: "bg-[#fff0e7] text-[#a84300]",
    icon: <Clock3 size={15} aria-hidden="true" />,
  },
  purchased: {
    label: "Purchased",
    className: "bg-[#fff0e7] text-[#a84300]",
    icon: <Check size={15} aria-hidden="true" />,
  },
  in_transit: {
    label: "In transit",
    className: "bg-[#e5ecdf] text-[#426145]",
    icon: <Truck size={15} aria-hidden="true" />,
  },
  delivered: {
    label: "Delivered",
    className: "bg-[#e5ecdf] text-[#426145]",
    icon: <PackageCheck size={15} aria-hidden="true" />,
  },
  completed: {
    label: "Completed",
    className: "bg-black/5 text-black/60",
    icon: <Check size={15} aria-hidden="true" />,
  },
  cancelled: {
    label: "Cancelled",
    className: "bg-[#f6e5e1] text-[#a64a3d]",
    icon: <X size={15} aria-hidden="true" />,
  },
  disputed: {
    label: "Under review",
    className: "bg-[#f4eadb] text-[#8d5b22]",
    icon: <ShieldAlert size={15} aria-hidden="true" />,
  },
};

const progressStages = [
  "Created",
  "Purchased",
  "In transit",
  "Delivered",
  "Completed",
];

const progressIndex: Partial<Record<TransactionStatus, number>> = {
  awaiting_purchase: 0,
  purchased: 1,
  in_transit: 2,
  delivered: 3,
  completed: 4,
};

function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(amount);
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function availableActions(
  status: TransactionStatus,
  isBuyer: boolean,
): { status: UpdateTransactionStatusPayload["status"]; label: string }[] {
  switch (status) {
    case "awaiting_purchase":
      return isBuyer
        ? [{ status: "cancelled", label: "Cancel transaction" }]
        : [{ status: "purchased", label: "Mark as purchased" }];
    case "purchased":
      return [
        ...(isBuyer
          ? [{ status: "cancelled" as const, label: "Cancel transaction" }]
          : [{ status: "in_transit" as const, label: "Mark in transit" }]),
        { status: "disputed", label: "Report an issue" },
      ];
    case "in_transit":
      return [
        ...(isBuyer
          ? []
          : [{ status: "delivered" as const, label: "Mark as delivered" }]),
        { status: "disputed", label: "Report an issue" },
      ];
    case "delivered":
      return [
        ...(isBuyer
          ? [{ status: "completed" as const, label: "Confirm completion" }]
          : []),
        { status: "disputed", label: "Report an issue" },
      ];
    case "disputed":
      return [
        ...(isBuyer
          ? [{ status: "completed" as const, label: "Complete transaction" }]
          : []),
        { status: "cancelled", label: "Cancel transaction" },
      ];
    case "completed":
    case "cancelled":
      return [];
  }
}

function Timeline({ transaction }: { transaction: Transaction }) {
  const activeIndex = progressIndex[transaction.status] ?? -1;

  return (
    <ol
      aria-label="Transaction progress"
      className="grid grid-cols-5 gap-2"
    >
      {progressStages.map((stage, index) => {
        const complete = activeIndex >= index;
        return (
          <li key={stage} className="min-w-0">
            <div className="flex items-center">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                  complete
                    ? "border-[#ff6500] bg-[#ff6500] text-[#191a17]"
                    : "border-black/15 bg-white text-black/40"
                }`}
              >
                {complete ? <Check size={14} aria-hidden="true" /> : index + 1}
              </span>
              {index < progressStages.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`h-px flex-1 ${
                    activeIndex > index ? "bg-[#ff6500]" : "bg-black/10"
                  }`}
                />
              )}
            </div>
            <span
              className={`mt-2 block truncate text-[11px] ${
                complete ? "font-semibold text-[#191a17]" : "text-black/45"
              }`}
            >
              {stage}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function TransactionHistory({ transactionId }: { transactionId: string }) {
  const { data: events = [], isPending, isError, error } = useFetch<
    TransactionEvent[]
  >(
    [...queryKeys.transactionEvents, transactionId],
    API.transactions.events(transactionId),
  );

  if (isPending) return <LoadingSpinner label="Loading history..." className="py-6" />;
  if (isError) {
    return (
      <p role="alert" className="py-4 text-sm text-red-700">
        {error.message}
      </p>
    );
  }
  if (events.length === 0) {
    return <p className="py-4 text-sm text-black/55">No status updates yet.</p>;
  }

  return (
    <ol className="relative ml-2 border-l border-black/10 pl-5">
      {events.map((event) => (
        <li key={event.event_id} className="relative pb-5 last:pb-0">
          <span className="absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full border-2 border-[#fbfaf7] bg-[#ff6500]" />
          <p className="text-sm font-semibold text-[#191a17]">
            {event.fromStatus
              ? `${statusDetails[event.fromStatus].label} → ${statusDetails[event.toStatus].label}`
              : statusDetails[event.toStatus].label}
          </p>
          <p className="mt-1 text-xs text-black/50">
            {event.actorUsername ?? "Pasabuy"} · {formatDate(event.createdAt)}
          </p>
          {event.note && (
            <p className="mt-2 text-sm leading-6 text-black/70">{event.note}</p>
          )}
        </li>
      ))}
    </ol>
  );
}

function TransactionCard({
  transaction,
  currentUserId,
  onSelectAction,
}: {
  transaction: Transaction;
  currentUserId?: string;
  onSelectAction: (
    transaction: Transaction,
    status: UpdateTransactionStatusPayload["status"],
    label: string,
  ) => void;
}) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const isBuyer = transaction.buyer_id === currentUserId;
  const otherParty = isBuyer
    ? transaction.travelerUsername
    : transaction.buyerUsername;
  const status = statusDetails[transaction.status];
  const actions = availableActions(transaction.status, isBuyer);

  return (
    <article className="overflow-hidden rounded-2xl border border-black/8 bg-white shadow-sm transition-shadow hover:shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/8 px-5 py-5 sm:px-7">
        <div className="min-w-0">
          <p className="text-xs font-medium text-black/45">
            {isBuyer ? "You are the buyer" : "You are the traveler"}
          </p>
          <h2 className="mt-1 truncate text-xl font-semibold tracking-tight text-[#191a17]">
            {transaction.title}
          </h2>
          <p className="mt-1 text-sm text-black/55">With {otherParty}</p>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${status.className}`}
        >
          {status.icon}
          {status.label}
        </span>
      </div>

      <div className="grid gap-6 px-5 py-5 sm:px-7 lg:grid-cols-[1fr_0.8fr]">
        <div className="space-y-5">
          <Timeline transaction={transaction} />
          <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-black/60">
            <span className="inline-flex items-center gap-2">
              <Package size={16} className="text-[#ff6500]" aria-hidden="true" />
              {transaction.weightKg} kg · {formatDate(transaction.createdAt)}
            </span>
            <span className="inline-flex items-center gap-2">
              <ReceiptText size={16} className="text-[#ff6500]" aria-hidden="true" />
              Total {formatMoney(transaction.totalPrice, transaction.currency)}
            </span>
          </div>
        </div>

        <div className="rounded-xl bg-[#fbfaf7] p-4">
          <h3 className="text-sm font-semibold text-[#191a17]">Price breakdown</h3>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-4 text-black/60">
              <dt>Item price</dt>
              <dd>{formatMoney(transaction.itemPrice, transaction.currency)}</dd>
            </div>
            <div className="flex justify-between gap-4 text-black/60">
              <dt>Service fee</dt>
              <dd>{formatMoney(transaction.serviceFee, transaction.currency)}</dd>
            </div>
            <div className="flex justify-between gap-4 text-black/60">
              <dt>Delivery fee</dt>
              <dd>{formatMoney(transaction.deliveryFee, transaction.currency)}</dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-black/10 pt-2 font-semibold text-[#191a17]">
              <dt>Total</dt>
              <dd>{formatMoney(transaction.totalPrice, transaction.currency)}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-black/8 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <button
          type="button"
          onClick={() => setHistoryOpen((open) => !open)}
          aria-expanded={historyOpen}
          className="min-h-11 w-fit rounded-full px-4 text-sm font-medium text-black/65 transition-colors hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff6500]"
        >
          {historyOpen ? "Hide history" : "View history"}
        </button>
        <div className="flex flex-wrap gap-2">
          {actions.map((action) => {
            const destructive =
              action.status === "cancelled" || action.status === "disputed";
            return (
              <button
                key={action.status}
                type="button"
                onClick={() =>
                  onSelectAction(transaction, action.status, action.label)
                }
                className={`min-h-11 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff6500] ${
                  destructive
                    ? "border border-black/15 text-[#191a17] hover:bg-black/5"
                    : "bg-[#ff6500] text-[#191a17] hover:bg-[#ff7a21]"
                }`}
              >
                {action.label}
              </button>
            );
          })}
        </div>
      </div>

      {historyOpen && (
        <div className="border-t border-black/8 bg-[#fbfaf7] px-5 py-5 sm:px-7">
          <h3 className="mb-4 text-sm font-semibold">Transaction history</h3>
          <TransactionHistory transactionId={transaction.transaction_id} />
        </div>
      )}
    </article>
  );
}

function CreateTransactionDialog({
  match,
  isSubmitting,
  onClose,
  onSubmit,
}: {
  match: MyMatch;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateTransactionPayload) => Promise<void>;
}) {
  const [itemPrice, setItemPrice] = useState("");
  const [serviceFee, setServiceFee] = useState(
    () => match.proposedFee?.toString() ?? "",
  );
  const [deliveryFee, setDeliveryFee] = useState("0");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const parsedItemPrice = Number(itemPrice);
  const parsedServiceFee = Number(serviceFee || 0);
  const parsedDeliveryFee = Number(deliveryFee || 0);
  const isValid =
    itemPrice.trim() !== "" &&
    Number.isFinite(parsedItemPrice) &&
    parsedItemPrice >= 0 &&
    Number.isFinite(parsedServiceFee) &&
    parsedServiceFee >= 0 &&
    Number.isFinite(parsedDeliveryFee) &&
    parsedDeliveryFee >= 0;
  const total = parsedItemPrice + parsedServiceFee + parsedDeliveryFee;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isValid || submitting) return;

    setSubmitting(true);
    setError("");
    try {
      await onSubmit({
        match_id: match.match_id,
        weight_kg: match.weightKg,
        item_price: parsedItemPrice,
        service_fee: parsedServiceFee,
        delivery_fee: parsedDeliveryFee,
        currency: "PHP",
      });
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to create the transaction.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-transaction-title"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-black/10 bg-[#fbfaf7] shadow-2xl"
      >
        <div className="flex items-start justify-between border-b border-black/8 px-6 py-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#d95700]">
              Accepted match
            </p>
            <h2
              id="create-transaction-title"
              className="mt-1 text-xl font-semibold text-[#191a17]"
            >
              Set up {match.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close transaction form"
            className="rounded-full p-2 text-black/50 transition-colors hover:bg-black/5 hover:text-black disabled:opacity-50"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 px-6 py-5">
          <div className="rounded-xl border border-black/8 bg-white px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <p className="font-semibold text-[#191a17]">{match.title}</p>
              <span className="rounded-full bg-[#e5ecdf] px-3 py-1 text-xs font-semibold text-[#426145]">
                {match.weightKg} kg
              </span>
            </div>
            <p className="mt-2 text-sm text-black/55">
              Weight is taken from the accepted request.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm font-medium text-black/75">
              Agreed item price (PHP)
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={itemPrice}
                onChange={(event) => setItemPrice(event.target.value)}
                className="h-12 w-full rounded-lg border border-black/15 bg-white px-3 text-base text-[#191a17] outline-none focus:border-[#ff6500] focus:ring-2 focus:ring-[#ff6500]/15"
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium text-black/75">
              Service fee (PHP)
              <input
                type="number"
                min="0"
                step="0.01"
                value={serviceFee}
                onChange={(event) => setServiceFee(event.target.value)}
                className="h-12 w-full rounded-lg border border-black/15 bg-white px-3 text-base text-[#191a17] outline-none focus:border-[#ff6500] focus:ring-2 focus:ring-[#ff6500]/15"
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium text-black/75 sm:col-span-2">
              Delivery fee (PHP)
              <input
                type="number"
                min="0"
                step="0.01"
                value={deliveryFee}
                onChange={(event) => setDeliveryFee(event.target.value)}
                className="h-12 w-full rounded-lg border border-black/15 bg-white px-3 text-base text-[#191a17] outline-none focus:border-[#ff6500] focus:ring-2 focus:ring-[#ff6500]/15"
              />
            </label>
          </div>

          <div className="flex items-center justify-between border-t border-black/10 pt-4 text-base font-semibold">
            <span>Total</span>
            <span>{formatMoney(Number.isFinite(total) ? total : 0, "PHP")}</span>
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-11 rounded-full border border-black/15 px-5 text-sm font-medium transition-colors hover:bg-black/5 disabled:opacity-50"
            >
              Go back
            </button>
            <button
              type="submit"
              disabled={!isValid || submitting || isSubmitting}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#ff6500] px-5 text-sm font-semibold text-[#191a17] transition-colors hover:bg-[#ff7a21] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {submitting || isSubmitting ? "Creating..." : "Create transaction"}
              {!submitting && !isSubmitting && (
                <ArrowRight size={16} aria-hidden="true" />
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function TransactionActionDialog({
  transaction,
  status,
  label,
  isSubmitting,
  onClose,
  onConfirm,
}: {
  transaction: Transaction;
  status: UpdateTransactionStatusPayload["status"];
  label: string;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: (
    transactionId: string,
    payload: UpdateTransactionStatusPayload,
  ) => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const requiresReason = status === "cancelled";

  const handleConfirm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (requiresReason && !reason.trim()) {
      setError("Enter a reason for cancelling this transaction.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      await onConfirm(transaction.transaction_id, {
        status,
        ...(requiresReason ? { cancel_reason: reason.trim() } : {}),
      });
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to update the transaction.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const explanation =
    status === "disputed"
      ? "The transaction will be marked for review. The other participant can see this status update."
      : status === "cancelled"
        ? "This transaction will be cancelled and its trip capacity released."
        : `This will update the transaction to ${statusDetails[status].label.toLowerCase()}.`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="transaction-action-title"
        className="w-full max-w-md rounded-2xl border border-black/10 bg-[#fbfaf7] shadow-2xl"
      >
        <form onSubmit={handleConfirm} className="space-y-5 p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#fff0e7] text-[#d95700]">
              {status === "disputed" ? (
                <CircleAlert size={20} aria-hidden="true" />
              ) : (
                <PackageCheck size={20} aria-hidden="true" />
              )}
            </span>
            <div>
              <h2
                id="transaction-action-title"
                className="text-lg font-semibold text-[#191a17]"
              >
                {label}?
              </h2>
              <p className="mt-1 text-sm leading-6 text-black/60">{explanation}</p>
            </div>
          </div>

          {requiresReason && (
            <label className="block space-y-1.5 text-sm font-medium text-black/75">
              Cancellation reason
              <textarea
                autoFocus
                required
                rows={3}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className="w-full resize-y rounded-lg border border-black/15 bg-white px-3 py-2.5 text-base text-[#191a17] outline-none focus:border-[#ff6500] focus:ring-2 focus:ring-[#ff6500]/15"
              />
            </label>
          )}

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-11 rounded-full border border-black/15 px-5 text-sm font-medium transition-colors hover:bg-black/5 disabled:opacity-50"
            >
              Keep transaction
            </button>
            <button
              type="submit"
              disabled={submitting || isSubmitting || (requiresReason && !reason.trim())}
              className={`min-h-11 rounded-full px-5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${
                status === "cancelled" || status === "disputed"
                  ? "border border-black/15 text-[#191a17] hover:bg-black/5"
                  : "bg-[#ff6500] text-[#191a17] hover:bg-[#ff7a21]"
              }`}
            >
              {submitting || isSubmitting ? "Updating..." : label}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function TransactionView({
  currentUserId,
  transactions,
  matches,
  isPending,
  isCreating,
  isUpdating,
  isResponding,
  errorMessage,
  onRetry,
  onCreate,
  onUpdateStatus,
  onRespondMatch,
}: TransactionViewProps) {
  const [selectedMatch, setSelectedMatch] = useState<MyMatch | null>(null);
  const [selectedAction, setSelectedAction] = useState<{
    transaction: Transaction;
    status: UpdateTransactionStatusPayload["status"];
    label: string;
  } | null>(null);
  const [matchActionError, setMatchActionError] = useState("");

  const pendingMatches = matches.filter((match) => match.status === "proposed");
  const startableMatches = matches.filter(
    (match) => match.status === "accepted" && !match.transaction_id,
  );

  const handleMatchResponse = async (
    matchId: string,
    payload: RespondMatchPayload,
  ) => {
    setMatchActionError("");
    try {
      await onRespondMatch(matchId, payload);
    } catch (error) {
      setMatchActionError(
        error instanceof Error ? error.message : "Unable to update the match proposal.",
      );
    }
  };

  return (
    <>
      <Header />
      <main className="min-h-screen bg-[#fbfaf7] px-4 pb-16 pt-28 text-[#191a17] sm:px-8 lg:px-12">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-col justify-between gap-5 border-b border-black/10 pb-7 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm font-semibold text-[#d95700]">Pasabuy account</p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
                Transactions
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-black/60 sm:text-base">
                Agree on the price, follow delivery, and confirm when the item arrives.
              </p>
            </div>
            <div className="flex items-center gap-2 text-sm text-black/55">
              <ReceiptText size={18} className="text-[#ff6500]" aria-hidden="true" />
              {transactions.length}{" "}
              {transactions.length === 1 ? "transaction" : "transactions"}
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mt-6 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
            >
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={onRetry}
                className="min-h-10 rounded-full border border-red-300 px-4 font-semibold transition-colors hover:bg-red-100"
              >
                Try again
              </button>
            </div>
          )}

          <section aria-labelledby="match-proposals-heading" className="mt-8">
            <div className="mb-4">
              <h2 id="match-proposals-heading" className="text-xl font-semibold">
                Match proposals
              </h2>
              <p className="mt-1 text-sm text-black/55">
                Accept a proposal before setting up its transaction.
              </p>
            </div>

            {matchActionError && (
              <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                {matchActionError}
              </p>
            )}

            {isPending ? (
              <LoadingSpinner label="Loading match proposals..." className="py-8" />
            ) : pendingMatches.length === 0 ? (
              <div className="rounded-xl border border-dashed border-black/15 bg-white/60 px-5 py-5 text-sm text-black/55">
                No open proposals. Proposals you send or receive will appear here.
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {pendingMatches.map((match) => {
                  const isOutgoing = match.proposed_by === currentUserId;
                  const otherUsername =
                    match.buyer_id === currentUserId
                      ? match.travelerUsername
                      : match.buyerUsername;
                  return (
                    <article
                      key={match.match_id}
                      className="flex flex-col justify-between gap-5 rounded-2xl border border-black/8 bg-white p-5 shadow-sm sm:p-6"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-medium text-black/45">
                              {isOutgoing ? `Your proposal to ${otherUsername}` : `From ${otherUsername}`}
                            </p>
                            <h3 className="mt-1 text-lg font-semibold">{match.title}</h3>
                          </div>
                          <span className="shrink-0 rounded-full bg-[#fff0e7] px-3 py-1 text-xs font-semibold text-[#a84300]">
                            Awaiting response
                          </span>
                        </div>
                        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-black/60">
                          <span className="inline-flex items-center gap-2">
                            <Package size={15} className="text-[#ff6500]" aria-hidden="true" />
                            {match.weightKg} kg
                          </span>
                          <span className="inline-flex items-center gap-2">
                            <CalendarDays size={15} className="text-[#ff6500]" aria-hidden="true" />
                            Departs {formatDate(match.departDate)}
                          </span>
                          {match.destination && (
                            <span className="inline-flex items-center gap-2">
                              <Truck size={15} className="text-[#ff6500]" aria-hidden="true" />
                              To {match.destination}
                            </span>
                          )}
                          {match.proposedFee !== null && (
                            <span>
                              Proposed service fee: {formatMoney(match.proposedFee, "PHP")}
                            </span>
                          )}
                        </div>
                        {match.note && (
                          <p className="mt-3 rounded-lg bg-[#fbfaf7] px-3 py-2 text-sm leading-6 text-black/65">
                            {match.note}
                          </p>
                        )}
                      </div>

                      {isOutgoing ? (
                        <button
                          type="button"
                          disabled={isResponding}
                          onClick={() =>
                            void handleMatchResponse(match.match_id, { action: "withdrawn" })
                          }
                          className="min-h-11 rounded-full border border-black/15 px-5 text-sm font-medium transition-colors hover:bg-black/5 disabled:opacity-50"
                        >
                          {isResponding ? "Updating…" : "Withdraw proposal"}
                        </button>
                      ) : (
                        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                          <button
                            type="button"
                            disabled={isResponding}
                            onClick={() =>
                              void handleMatchResponse(match.match_id, { action: "rejected" })
                            }
                            className="min-h-11 rounded-full border border-black/15 px-5 text-sm font-medium transition-colors hover:bg-black/5 disabled:opacity-50"
                          >
                            Decline
                          </button>
                          <button
                            type="button"
                            disabled={isResponding || !currentUserId}
                            onClick={() =>
                              void handleMatchResponse(match.match_id, { action: "accepted" })
                            }
                            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#ff6500] px-5 text-sm font-semibold text-[#191a17] transition-colors hover:bg-[#ff7a21] disabled:cursor-not-allowed disabled:opacity-55"
                          >
                            Accept proposal
                            <Check size={16} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section aria-labelledby="ready-matches-heading" className="mt-8">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="ready-matches-heading" className="text-xl font-semibold">
                  Accepted matches
                </h2>
                <p className="mt-1 text-sm text-black/55">
                  Start a transaction for a match both sides accepted.
                </p>
              </div>
              {startableMatches.length > 0 && (
                <span className="rounded-full bg-[#fff0e7] px-3 py-1 text-xs font-semibold text-[#a84300]">
                  {startableMatches.length} ready
                </span>
              )}
            </div>

            {isPending ? (
              <LoadingSpinner label="Loading accepted matches..." className="py-10" />
            ) : startableMatches.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-black/15 bg-white/60 px-6 py-8 text-center">
                <PackageCheck
                  size={25}
                  className="mx-auto text-black/35"
                  aria-hidden="true"
                />
                <p className="mt-3 font-medium text-[#191a17]">
                  No accepted matches to start
                </p>
                <p className="mt-1 text-sm text-black/55">
                  When both sides accept a match, it will appear here.
                </p>
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {startableMatches.map((match) => {
                  const isBuyer = match.buyer_id === currentUserId;
                  return (
                    <article
                      key={match.match_id}
                      className="flex flex-col justify-between gap-5 rounded-2xl border border-black/8 bg-white p-5 shadow-sm transition-shadow hover:shadow-md sm:p-6"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-medium text-black/45">
                              {isBuyer ? "Your request" : "Accepted request"}
                            </p>
                            <h3 className="mt-1 text-lg font-semibold">{match.title}</h3>
                          </div>
                          <span className="shrink-0 rounded-full bg-[#e5ecdf] px-3 py-1 text-xs font-semibold text-[#426145]">
                            Accepted
                          </span>
                        </div>
                        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-black/60">
                          <span className="inline-flex items-center gap-2">
                            <MapPin size={15} className="text-[#ff6500]" aria-hidden="true" />
                            {match.weightKg} kg
                          </span>
                          <span className="inline-flex items-center gap-2">
                            <CalendarDays size={15} className="text-[#ff6500]" aria-hidden="true" />
                            Departs {formatDate(match.departDate)}
                          </span>
                          {match.destination && (
                            <span className="inline-flex items-center gap-2">
                              <Truck size={15} className="text-[#ff6500]" aria-hidden="true" />
                              To {match.destination}
                            </span>
                          )}
                          <span>
                            With {isBuyer ? match.travelerUsername : match.buyerUsername}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedMatch(match)}
                        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#ff6500] px-5 text-sm font-semibold text-[#191a17] transition-colors hover:bg-[#ff7a21] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff6500]"
                      >
                        Set up transaction
                        <ArrowRight size={16} aria-hidden="true" />
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section aria-labelledby="my-transactions-heading" className="mt-10">
            <div className="mb-4">
              <h2 id="my-transactions-heading" className="text-xl font-semibold">
                Your transactions
              </h2>
              <p className="mt-1 text-sm text-black/55">
                Current status, price details, and the update history.
              </p>
            </div>

            {isPending ? (
              <LoadingSpinner label="Loading transactions..." className="py-10" />
            ) : transactions.length === 0 ? (
              <div className="rounded-2xl border border-black/8 bg-white px-6 py-8 text-center">
                <ReceiptText
                  size={25}
                  className="mx-auto text-black/35"
                  aria-hidden="true"
                />
                <p className="mt-3 font-medium text-[#191a17]">
                  Your transactions will appear here
                </p>
                <p className="mt-1 text-sm text-black/55">
                  Start one from an accepted match to track its progress.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {transactions.map((transaction) => (
                  <TransactionCard
                    key={transaction.transaction_id}
                    transaction={transaction}
                    currentUserId={currentUserId}
                    onSelectAction={(selected, status, label) =>
                      setSelectedAction({ transaction: selected, status, label })
                    }
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      {selectedMatch && (
        <CreateTransactionDialog
          match={selectedMatch}
          isSubmitting={isCreating}
          onClose={() => setSelectedMatch(null)}
          onSubmit={onCreate}
        />
      )}

      {selectedAction && (
        <TransactionActionDialog
          transaction={selectedAction.transaction}
          status={selectedAction.status}
          label={selectedAction.label}
          isSubmitting={isUpdating}
          onClose={() => setSelectedAction(null)}
          onConfirm={onUpdateStatus}
        />
      )}
    </>
  );
}
