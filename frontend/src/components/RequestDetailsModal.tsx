import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock3,
  MapPin,
  Package,
  Send,
  Truck,
  X,
} from "lucide-react";
import { API } from "../config/api";
import { queryKeys } from "../config/queryKeys";
import { useFetch, usePost, useSession } from "../hooks/useAPI";
import type {
  MatchProposalResponse,
  ProposeMatchPayload,
} from "../interface/Match.interface";
import type { RequestResponse } from "../interface/Request.interface";
import type { Trip } from "../interface/Trip.interface";
import type { User } from "../interface/User.interface";
import formatDate from "../utils/formatDate";
import Avatar from "./Avatar";

interface RequestDetailsModalProps {
  request: RequestResponse;
  onClose: () => void;
}

function displayDate(value: Date | string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export default function RequestDetailsModal({
  request,
  onClose,
}: RequestDetailsModalProps) {
  const [step, setStep] = useState<"details" | "proposal" | "sent">("details");
  const [selectedTripId, setSelectedTripId] = useState("");
  const [proposedFee, setProposedFee] = useState("");
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState("");
  const detailsTitleId = useId();
  const proposalTitleId = useId();
  const proposalTitleRef = useRef<HTMLHeadingElement>(null);
  const detailsPanelRef = useRef<HTMLDivElement>(null);
  const proposalPanelRef = useRef<HTMLDivElement>(null);
  const [panelHeight, setPanelHeight] = useState(0);
  const [canAnimateHeight, setCanAnimateHeight] = useState(false);

  const { data: user, isPending: isUserPending } = useSession<User>(
    API.users.me,
    queryKeys.session,
  );
  const {
    data: trips = [],
    isPending: areTripsPending,
    isError: tripsError,
    error: tripsErrorMessage,
  } = useFetch<Trip[]>(queryKeys.myTrips, API.trips.myTrips, {
    enabled: step === "proposal" && !isUserPending,
  });
  const { mutateAsync: proposeMatch, isPending: isProposing } = usePost<
    ProposeMatchPayload,
    MatchProposalResponse
  >(API.matches.propose, queryKeys.matches);

  const isBuyer = user?.id === request.buyer_id;
  const availableTrips = trips.filter(
    (trip) =>
      trip.status === "open" &&
      trip.capacity_kg - (trip.reserved_kg ?? 0) >= request.weight_kg,
  );
  const parsedFee = proposedFee.trim() === "" ? undefined : Number(proposedFee);
  const isFeeValid =
    parsedFee === undefined ||
    (Number.isFinite(parsedFee) && parsedFee >= 0);

  useLayoutEffect(() => {
    const activePanel =
      step === "details" ? detailsPanelRef.current : proposalPanelRef.current;
    if (!activePanel) return;

    const measurePanel = () => {
      setPanelHeight(
        Math.min(activePanel.scrollHeight, Math.floor(window.innerHeight * 0.9)),
      );
    };

    measurePanel();
    const observer = new ResizeObserver(measurePanel);
    observer.observe(activePanel);
    window.addEventListener("resize", measurePanel);
    const animationFrame = requestAnimationFrame(() => setCanAnimateHeight(true));

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measurePanel);
      cancelAnimationFrame(animationFrame);
    };
  }, [step, trips, isUserPending, areTripsPending, tripsError, formError, isBuyer]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isProposing) onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isProposing, onClose]);

  useEffect(() => {
    if (step !== "details") proposalTitleRef.current?.focus({ preventScroll: true });
  }, [step]);

  const handleProposalSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedTripId || !isFeeValid || isProposing) return;

    setFormError("");
    try {
      await proposeMatch({
        request_id: request.request_id,
        trip_id: selectedTripId,
        ...(parsedFee === undefined ? {} : { proposed_fee: parsedFee }),
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      setStep("sent");
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Unable to send the proposal.",
      );
    }
  };

  const closeModal = () => {
    if (!isProposing) onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeModal();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={step === "details" ? detailsTitleId : proposalTitleId}
        className="relative w-full max-w-3xl overflow-hidden rounded-2xl border border-black/10 bg-[#fbfaf7] shadow-2xl"
      >
        <div
          className={`relative w-full overflow-hidden motion-reduce:transition-none ${
            canAnimateHeight
              ? "transition-[height] duration-[350ms] ease-in-out"
              : "transition-none"
          }`}
          style={{ height: panelHeight }}
        >
          <div
            ref={detailsPanelRef}
            aria-hidden={step !== "details"}
            inert={step !== "details"}
            className={`absolute inset-x-0 top-0 max-h-[90vh] w-full overflow-y-auto transition-[translate] duration-[350ms] ease-in-out motion-reduce:transition-none ${
              step === "details" ? "translate-x-0" : "-translate-x-full"
            }`}
          >
            <div className="grid md:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
              <div className="relative min-h-56 bg-[#e8e8e4] md:min-h-full">
                {request.imageUrl ? (
                  <img
                    src={request.imageUrl}
                    alt={request.title}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex min-h-56 items-center justify-center text-sm text-black/35 md:min-h-full">
                    No reference image
                  </div>
                )}
              </div>

              <div className="flex flex-col p-5 sm:p-7">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#d95700]">
                  Request details
                </p>
                <h2
                  id={detailsTitleId}
                  className="mt-2 pr-10 text-2xl font-semibold leading-tight text-[#191a17] sm:text-3xl"
                >
                  {request.title}
                </h2>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#fff0e7] px-3 py-1.5 text-sm font-semibold text-[#d95700]">
                    Estimated price · ₱{Number(request.estimated_price).toLocaleString("en-PH")}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e5ecdf] px-3 py-1.5 text-sm font-medium text-[#426145]">
                    <Package className="h-4 w-4" aria-hidden="true" />
                    {request.weight_kg} kg
                  </span>
                </div>

                <div className="mt-5 rounded-xl border border-black/8 bg-white p-4">
                  <p className="flex items-start gap-2 text-sm leading-6 text-[#191a17]">
                    <MapPin className="mt-1 h-4 w-4 shrink-0 text-[#ff6500]" aria-hidden="true" />
                    <span>
                      {request.origin ? (
                        <>
                          <span className="font-medium">{request.origin}</span>
                          <span className="mx-2 text-black/35">to</span>
                        </>
                      ) : null}
                      <span className="font-medium">{request.delivery_location}</span>
                    </span>
                  </p>
                </div>

                {request.description && (
                  <div className="mt-5">
                    <h3 className="text-sm font-semibold text-[#191a17]">What the buyer needs</h3>
                    <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-black/65">
                      {request.description}
                    </p>
                  </div>
                )}

                <div className="mt-6 flex items-center justify-between gap-3 border-t border-black/8 pt-5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar username={request.buyerUsername} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#191a17]">
                        {request.buyerUsername}
                      </p>
                      <p className="flex items-center gap-1 text-xs text-black/50">
                        <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                        Posted {formatDate(request.createdAt)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep("proposal")}
                    disabled={isUserPending}
                    className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-[#ff6500] px-5 text-sm font-semibold text-[#191a17] transition-colors hover:bg-[#ff7a21] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#191a17] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
                  >
                    Continue
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div
            ref={proposalPanelRef}
            aria-hidden={step === "details"}
            inert={step === "details"}
            className={`absolute inset-x-0 top-0 max-h-[90vh] w-full overflow-y-auto transition-[translate] duration-[350ms] ease-in-out motion-reduce:transition-none ${
              step === "details" ? "translate-x-full" : "translate-x-0"
            }`}
          >
            <div className="flex min-h-full flex-col p-5 sm:p-7">
              <div className="flex items-start justify-between gap-4 pr-10">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#d95700]">
                    {step === "sent" ? "Proposal sent" : "Next step"}
                  </p>
                  <h2
                    id={proposalTitleId}
                    ref={proposalTitleRef}
                    tabIndex={-1}
                    className="mt-2 text-2xl font-semibold leading-tight text-[#191a17] outline-none sm:text-3xl"
                  >
                    {step === "sent" ? "Your proposal is on its way" : "Choose a trip"}
                  </h2>
                </div>
              </div>

              {step === "sent" ? (
                <div className="mt-7 flex flex-1 flex-col">
                  <div className="rounded-xl border border-[#d5dfd0] bg-[#e5ecdf] p-4">
                    <div className="flex items-start gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#426145]">
                        <Check className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="font-semibold text-[#304c34]">Match proposal sent</p>
                        <p className="mt-1 text-sm leading-6 text-[#426145]">
                          The buyer needs to accept the match before you can set up the transaction.
                          You can follow the proposal from your Transactions page.
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-auto flex flex-col-reverse gap-3 pt-7 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={closeModal}
                      className="min-h-11 rounded-full border border-black/15 px-5 text-sm font-medium transition-colors hover:bg-black/5"
                    >
                      Close
                    </button>
                    <Link
                      to="/transactions"
                      onClick={closeModal}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#ff6500] px-5 text-sm font-semibold text-[#191a17] transition-colors hover:bg-[#ff7a21]"
                    >
                      View transactions
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleProposalSubmit}
                  className="mt-6 flex flex-1 flex-col gap-5"
                >
                  <div className="rounded-xl border border-black/8 bg-white p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-black/50">Request</p>
                        <p className="truncate font-semibold text-[#191a17]">{request.title}</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#e5ecdf] px-3 py-1 text-xs font-semibold text-[#426145]">
                        {request.weight_kg} kg
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-black/55">
                      A transaction can be set up after the buyer accepts your match proposal.
                    </p>
                  </div>

                  {isBuyer ? (
                    <p role="alert" className="rounded-lg bg-[#fff0e7] p-3 text-sm leading-6 text-[#a84300]">
                      You can’t propose a trip for your own request.
                    </p>
                  ) : isUserPending || areTripsPending ? (
                    <p className="py-4 text-sm text-black/55">Loading your open trips…</p>
                  ) : tripsError ? (
                    <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                      {tripsErrorMessage.message}
                    </p>
                  ) : availableTrips.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-black/15 bg-white/70 p-4">
                      <div className="flex items-start gap-3">
                        <Truck className="mt-0.5 h-5 w-5 shrink-0 text-[#ff6500]" aria-hidden="true" />
                        <div>
                          <p className="font-medium text-[#191a17]">No suitable open trips</p>
                          <p className="mt-1 text-sm leading-6 text-black/55">
                            Add an open trip with enough remaining capacity before proposing a match.
                          </p>
                          <Link
                            to="/activities"
                            onClick={closeModal}
                            className="mt-3 inline-flex min-h-10 items-center font-semibold text-[#d95700] underline-offset-4 hover:underline"
                          >
                            Manage your trips
                          </Link>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <label className="space-y-1.5 text-sm font-medium text-black/75">
                        Your trip
                        <select
                          required
                          value={selectedTripId}
                          onChange={(event) => setSelectedTripId(event.target.value)}
                          className="h-12 w-full rounded-lg border border-black/15 bg-white px-3 text-base text-[#191a17] outline-none focus:border-[#ff6500] focus:ring-2 focus:ring-[#ff6500]/15"
                        >
                          <option value="" disabled>Select an open trip</option>
                          {availableTrips.map((trip) => {
                            const remainingCapacity =
                              trip.capacity_kg - (trip.reserved_kg ?? 0);
                            return (
                              <option key={trip.trip_id} value={trip.trip_id}>
                                {trip.current_loc} to {trip.destination || "Destination not set"} ·{" "}
                                {displayDate(trip.depart_date)} · {remainingCapacity} kg available
                              </option>
                            );
                          })}
                        </select>
                      </label>

                      <label className="space-y-1.5 text-sm font-medium text-black/75">
                        Proposed service fee (PHP, optional)
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={proposedFee}
                          onChange={(event) => setProposedFee(event.target.value)}
                          className="h-12 w-full rounded-lg border border-black/15 bg-white px-3 text-base text-[#191a17] outline-none focus:border-[#ff6500] focus:ring-2 focus:ring-[#ff6500]/15"
                        />
                      </label>

                      <label className="space-y-1.5 text-sm font-medium text-black/75">
                        Note to the buyer (optional)
                        <textarea
                          rows={2}
                          value={note}
                          onChange={(event) => setNote(event.target.value)}
                          className="w-full resize-y rounded-lg border border-black/15 bg-white px-3 py-2.5 text-base text-[#191a17] outline-none focus:border-[#ff6500] focus:ring-2 focus:ring-[#ff6500]/15"
                        />
                      </label>
                    </>
                  )}

                  {formError && (
                    <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                      {formError}
                    </p>
                  )}

                  <div className="sticky bottom-0 z-10 mt-auto flex flex-col-reverse gap-3 border-t border-black/8 bg-[#fbfaf7] py-3 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setFormError("");
                        setStep("details");
                      }}
                      disabled={isProposing}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-black/15 px-5 text-sm font-medium transition-colors hover:bg-black/5 disabled:opacity-50"
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={
                        isBuyer ||
                        isUserPending ||
                        areTripsPending ||
                        tripsError ||
                        availableTrips.length === 0 ||
                        !selectedTripId ||
                        !isFeeValid ||
                        isProposing
                      }
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#ff6500] px-5 text-sm font-semibold text-[#191a17] transition-colors hover:bg-[#ff7a21] disabled:cursor-not-allowed disabled:opacity-55"
                    >
                      {isProposing ? "Sending…" : "Send proposal"}
                      {!isProposing && <Send className="h-4 w-4" aria-hidden="true" />}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={closeModal}
          disabled={isProposing}
          autoFocus={step === "details"}
          aria-label="Close request details"
          className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#191a17] shadow-sm transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff6500] disabled:opacity-50"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </section>
    </div>,
    document.body,
  );
}
