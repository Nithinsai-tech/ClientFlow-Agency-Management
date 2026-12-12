import { useEffect, useState } from "react";
import { listActivity } from "../api/activity.js";
import { getApiError } from "../api/http.js";
import ActivityTimeline from "../components/ActivityTimeline.jsx";
import { EmptyState, ErrorState, LoadingState, PageHeader, Pagination } from "../components/ui.jsx";
import { ACTIVITY_TYPES, ENTITY_TYPES, humanize } from "../lib/constants.js";

const PAGE_SIZE = 15;

export default function ActivityPage() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [filters, setFilters] = useState({ type: "", entityType: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async (page = pagination.page, nextFilters = filters) => {
    setLoading(true);
    setError("");
    try {
      const result = await listActivity({
        page,
        limit: PAGE_SIZE,
        ...(nextFilters.type ? { type: nextFilters.type } : {}),
        ...(nextFilters.entityType ? { entityType: nextFilters.entityType } : {}),
      });
      setItems(result.activities);
      setPagination(result.pagination);
    } catch (requestError) {
      setError(getApiError(requestError, "Could not load activity."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(1, filters); }, [filters.type, filters.entityType]);

  const updateFilter = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPagination((current) => ({ ...current, page: 1 }));
  };

  return (
    <>
      <PageHeader title="Activity" description="A chronological record of changes made in your workspace." />
      <section className="overflow-hidden rounded-xl border border-line bg-panel">
        <div className="flex flex-col gap-3 border-b border-line px-4 py-4 sm:flex-row sm:items-center sm:px-5">
          <p className="mr-auto text-sm font-medium text-ink">Workspace activity</p>
          <select aria-label="Filter by activity type" className="field sm:w-48" value={filters.type} onChange={(event) => updateFilter("type", event.target.value)}>
            <option value="">All activity types</option>
            {ACTIVITY_TYPES.map((type) => <option key={type} value={type}>{humanize(type)}</option>)}
          </select>
          <select aria-label="Filter by entity type" className="field sm:w-44" value={filters.entityType} onChange={(event) => updateFilter("entityType", event.target.value)}>
            <option value="">All records</option>
            {ENTITY_TYPES.map((type) => <option key={type} value={type}>{humanize(type)}s</option>)}
          </select>
        </div>
        {loading ? <LoadingState label="Loading activity..." /> : error ? <div className="p-5"><ErrorState message={error} onRetry={() => load()} /></div> : items.length ? <ActivityTimeline activities={items} /> : <EmptyState title="No activity found" description="Try changing the filters or make a change in your workspace." />}
        {!loading && !error && pagination.total > 0 && <Pagination page={pagination.page} pages={pagination.pages} total={pagination.total} onChange={(page) => { setPagination((current) => ({ ...current, page })); void load(page); }} />}
      </section>
    </>
  );
}
