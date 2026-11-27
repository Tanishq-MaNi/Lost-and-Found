import { Link } from "react-router-dom";

import Badge from "../../components/common/Badge";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import { useState } from "react";
import { useToast } from "../../context/ToastContext";
import { useFetch } from "../../hooks/useFetch";
import { claimService } from "../../services/claimService";
import { CLAIM_STATUS, cap, fmtDate } from "../../utils/format";


const MyClaims = () => {
  const { data, error, reload } = useFetch(() => claimService.mine(), []);
  const [withdrawingId, setWithdrawingId] = useState("");
  const { notify } = useToast();

  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <Loader />;


  const handleWithdraw = async (claimId) => {
    if (!window.confirm("Are you sure you want to withdraw this claim?")) {
      return;
    }

    setWithdrawingId(claimId);

    try {
      await claimService.withdraw(claimId);
      notify("Claim withdrawn successfully.");
      await reload();
    } catch (err) {
      notify(err.message || "Failed to withdraw claim.", "error");
    } finally {
      setWithdrawingId("");
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-semibold">My Claims</h1>
      <p className="mt-1 text-sm text-slate-400">
        Ownership claims you have submitted.
      </p>

      <div className="mt-5">
        {data.length === 0 ? (
          <EmptyState
            title="No claims yet"
            message="Open a found item and choose “Claim it” if it's yours."
          />
        ) : (
          <div className="flex flex-col gap-3">
            {data.map((claim) => (
              <article
                key={claim._id}
                className="rounded-xl border border-white/5 bg-[#171e27] p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {claim.report ? (
                      <Link
                        to={`/items/${claim.report._id}`}
                        className="font-semibold text-gray-100 hover:text-sky-300"
                      >
                        {claim.report.title}
                      </Link>
                    ) : (
                      <span className="font-semibold text-slate-400">Deleted item</span>
                    )}
                    <p className="mt-1 text-xs text-slate-500">
                      {claim.report && `${cap(claim.report.type)} · ${claim.report.location} · `}
                      Claimed {fmtDate(claim.createdAt)}
                    </p>
                  </div>
                  <Badge>{CLAIM_STATUS[claim.status] || cap(claim.status)}</Badge>
                </div>

                <p className="mt-3 text-sm text-slate-300">
                  <span className="text-slate-500">Your message: </span>
                  {claim.message}
                </p>
                <p className="mt-1 text-sm text-slate-300">
                  <span className="text-slate-500">Your proof: </span>
                  {claim.proofDescription}
                </p>

                {claim.decisionReason && (
                  <p className="mt-3 rounded-lg bg-white/3 p-3 text-sm text-slate-300">
                    <span className="text-slate-500">Admin note: </span>
                    {claim.decisionReason}
                  </p>
                )}

                {["pending", "under_review"].includes(claim.status) && (
                  <div className="mt-4 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleWithdraw(claim._id)}
                      disabled={withdrawingId === claim._id}
                      className="rounded-lg border border-red-500/30 px-4 py-2 text-sm font-medium text-red-400 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {withdrawingId === claim._id ? "Withdrawing..." : "Withdraw claim"}
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default MyClaims;