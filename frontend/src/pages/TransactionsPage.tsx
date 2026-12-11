import { API } from "../config/api";
import { queryKeys } from "../config/queryKeys";
import {
  useFetch,
  usePatch,
  usePost,
  useSession,
} from "../hooks/useAPI";
import type { User } from "../interface/User.interface";
import type {
  MatchProposalResponse,
  RespondMatchPayload,
} from "../interface/Match.interface";
import type {
  CreateTransactionPayload,
  MyMatch,
  Transaction,
  UpdateTransactionStatusPayload,
} from "../interface/Transaction.interface";
import TransactionView from "../components/TransactionView";

export default function TransactionsPage() {
  const { data: user, isPending: isUserPending } = useSession<User>(
    API.users.me,
    queryKeys.session,
  );
  const {
    data: transactions = [],
    isPending: areTransactionsPending,
    isError: transactionsError,
    error: transactionsErrorMessage,
    refetch: refetchTransactions,
  } = useFetch<Transaction[]>(
    queryKeys.transactions,
    API.transactions.myTransactions,
  );
  const {
    data: matches = [],
    isPending: areMatchesPending,
    isError: matchesError,
    error: matchesErrorMessage,
    refetch: refetchMatches,
  } = useFetch<MyMatch[]>(queryKeys.matches, API.matches.myMatches);

  const { mutateAsync: createTransaction, isPending: isCreating } = usePost<
    CreateTransactionPayload,
    Transaction
  >(API.transactions.create, [queryKeys.transactions, queryKeys.matches]);
  const { mutateAsync: updateStatus, isPending: isUpdating } = usePatch<
    UpdateTransactionStatusPayload,
    Transaction
  >(API.transactions.status, [
    queryKeys.transactions,
    queryKeys.matches,
    queryKeys.transactionEvents,
  ]);
  const { mutateAsync: respondToMatch, isPending: isResponding } = usePatch<
    RespondMatchPayload,
    MatchProposalResponse
  >(API.matches.respond, [
    queryKeys.matches,
    queryKeys.requests,
    queryKeys.myRequests,
  ]);

  const refetch = () => {
    void refetchTransactions();
    void refetchMatches();
  };

  const errorMessage = transactionsError
    ? transactionsErrorMessage.message
    : matchesError
      ? matchesErrorMessage.message
      : undefined;

  return (
    <TransactionView
      currentUserId={user?.id}
      transactions={transactions}
      matches={matches}
      isPending={isUserPending || areTransactionsPending || areMatchesPending}
      isCreating={isCreating}
      isUpdating={isUpdating}
      isResponding={isResponding}
      errorMessage={errorMessage}
      onRetry={refetch}
      onCreate={async (payload) => {
        await createTransaction(payload);
      }}
      onUpdateStatus={async (
        transactionId: string,
        payload: UpdateTransactionStatusPayload,
      ) => {
        await updateStatus({ id: transactionId, payload });
      }}
      onRespondMatch={async (matchId, payload) => {
        await respondToMatch({ id: matchId, payload });
      }}
    />
  );
}
