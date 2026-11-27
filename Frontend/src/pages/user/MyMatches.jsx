
import { Link } from "react-router-dom";

import Badge from "../../components/common/Badge";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";

import { useFetch } from "../../hooks/useFetch";
import { userService } from "../../services/userService";
import { fmtDate } from "../../utils/format";

const MATCH_STATUS = {
  Suggested: "Suggested",
  Reviewed: "Reviewed",
  Claimed: "Claimed",
  Confirmed: "Confirmed",
  Rejected: "Rejected",
};

const MyMatches = () => {
  const { data, error, reload } = useFetch(
    () => userService.matches(),
    []
  );

  if (error && !data) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  if (!data) return <Loader />;

  return (
    <div>
      <h1 className="text-2xl font-semibold">My Matches</h1>
      <p className="mt-1 text-sm text-slate-400">
        Possible matches between your reports and other items in your college.
      </p>

      <div className="mt-5">
        {data.length === 0 ? (
          <EmptyState
            title="No matches yet"
            message="When a possible match is found for one of your reports, it will appear here."
          />
        ) : (
          <div className="flex flex-col gap-3">
            {data.map((match) => (
              <article
                key={match._id}
                className="rounded-xl border border-white/5 bg-[#171e27] p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500">
                      Match score
                    </p>
                    <p className="text-xl font-semibold text-sky-300">
                      {match.score}%
                    </p>
                  </div>

                  <Badge>
                    {MATCH_STATUS[match.status] || match.status}
                  </Badge>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg bg-white/3 p-3">
                    <p className="text-xs font-medium text-slate-500">
                      Lost item
                    </p>

                    {match.lostReport ? (
                      <>
                        <Link
                          to={`/items/${match.lostReport._id}`}
                          className="mt-1 block font-semibold text-gray-100 hover:text-sky-300"
                        >
                          {match.lostReport.title}
                        </Link>
                        <p className="mt-1 text-xs text-slate-400">
                          {match.lostReport.location}
                        </p>
                      </>
                    ) : (
                      <p className="mt-1 text-sm text-slate-400">
                        Report unavailable
                      </p>
                    )}
                  </div>

                  <div className="rounded-lg bg-white/3 p-3">
                    <p className="text-xs font-medium text-slate-500">
                      Found item
                    </p>

                    {match.foundReport ? (
                      <>
                        <Link
                          to={`/items/${match.foundReport._id}`}
                          className="mt-1 block font-semibold text-gray-100 hover:text-sky-300"
                        >
                          {match.foundReport.title}
                        </Link>
                        <p className="mt-1 text-xs text-slate-400">
                          {match.foundReport.location}
                        </p>
                      </>
                    ) : (
                      <p className="mt-1 text-sm text-slate-400">
                        Report unavailable
                      </p>
                    )}
                  </div>
                </div>

                <p className="mt-3 text-xs text-slate-500">
                  Match generated {fmtDate(match.createdAt)}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default MyMatches;
