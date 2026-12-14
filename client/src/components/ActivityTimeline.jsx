import { Activity, ArrowUpRight, CirclePlus, Pencil, Trash2, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { formatDate, humanize } from "../lib/constants.js";

const entityPaths = {
  client: "/clients",
  project: "/projects",
};

function activityPresentation(type = "") {
  if (type.endsWith("_deleted")) return { icon: Trash2, color: "bg-danger-soft text-danger" };
  if (type.endsWith("_created")) return { icon: CirclePlus, color: "bg-accent-soft text-accent" };
  if (type === "task_assigned") return { icon: UserRound, color: "bg-purple/10 text-purple" };
  if (type.endsWith("_updated") || type === "status_changed") return { icon: Pencil, color: "bg-cyan/10 text-cyan" };
  return { icon: Activity, color: "bg-blue/10 text-blue" };
}

export default function ActivityTimeline({ activities = [], compact = false }) {
  if (!activities.length) {
    return (
      <div className="flex flex-col items-center px-5 py-9 text-center">
        <span className="flex size-10 items-center justify-center rounded-full bg-slate-100 text-muted"><Activity size={18} /></span>
        <p className="mt-3 text-sm font-medium text-ink">No activity yet</p>
        <p className="mt-1 text-xs text-muted">Actions you take will show up here.</p>
      </div>
    );
  }

  return (
    <ol className="divide-y divide-line">
      {activities.map((item) => {
        const href = entityPaths[item.entityType];
        const entityExists = !item.type?.endsWith("_deleted");
        const { icon: Icon, color } = activityPresentation(item.type);
        return (
          <li key={item._id} className={`flex gap-3 ${compact ? "px-4 py-3.5" : "px-5 py-4"}`}>
            <span className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full ${color}`}>
              <Icon size={15} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-5 text-ink">{item.summary}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                <span>{formatDate(item.createdAt, { dateStyle: "medium", timeStyle: "short" })}</span>
                <span aria-hidden="true">·</span>
                <span>{humanize(item.source || "dashboard")}</span>
                <span aria-hidden="true">·</span>
                <span>{humanize(item.type || "")}</span>
              </div>
            </div>
            {entityExists && (href || item.entityType === "task") && item.entityId && (
              <Link
                to={item.entityType === "task" ? `/tasks?taskId=${item.entityId}` : `${href}/${item.entityId}`}
                title={`Open ${item.entityType}`}
                aria-label={`Open ${item.entityType}`}
                className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-md text-muted hover:bg-slate-100 hover:text-accent"
              >
                <ArrowUpRight size={15} />
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}
