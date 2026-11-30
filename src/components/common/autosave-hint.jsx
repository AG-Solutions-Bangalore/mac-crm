import React from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

const formatSavedAt = (savedAt) =>
  new Date(savedAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

export const LineItemSaveDot = ({ saved = false }) => (
  <span
    data-save-status={saved ? "saved" : "pending"}
    title={
      saved
        ? "Saved in CRM"
        : "Pending CRM save (auto-saved locally in browser)"
    }
    aria-label={saved ? "Saved in CRM" : "Pending CRM save"}
    className={`inline-block h-2.5 w-2.5 rounded-full shrink-0 ring-2 ${
      saved
        ? "bg-emerald-500 ring-emerald-500/20"
        : "bg-orange-500 ring-orange-500/25"
    }`}
  />
);

const AutosaveHint = ({
  lastSavedAt,
  serverStatus = "idle", // 'idle' | 'saving' | 'saved' | 'fallback'
  serverSavedAt = null,
  serverError = "",
  localOnly = false,
  showReset = false,
  onReset,
  disabled = false,
  className = "",
}) => {
  const statusNode = (() => {
    if (localOnly) {
      return (
        <span
          className="text-xs text-slate-500 dark:text-slate-400"
          title="This form saves in this browser while you create it. It is stored in the CRM when you press Save."
        >
          {lastSavedAt
            ? `Draft auto-saved locally at ${formatSavedAt(lastSavedAt)}`
            : "Changes auto-save locally in this browser"}
        </span>
      );
    }
    if (serverStatus === "saving") {
      return (
        <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
          Saving to server...
        </span>
      );
    }
    if (serverStatus === "saved" && serverSavedAt) {
      return (
        <span
          className="text-xs font-medium text-emerald-600 dark:text-emerald-400"
          title="Saved directly to the CRM server (local browser backup active as fallback)."
        >
          Saved to server at {formatSavedAt(serverSavedAt)}
        </span>
      );
    }
    if (serverStatus === "waiting" && serverError) {
      return (
        <span
          className="text-xs font-medium text-amber-600 dark:text-amber-400"
          title="Backend requires header + at least 1 complete item before saving to server. Your work is safely backed up locally."
        >
          {serverError}
        </span>
      );
    }
    if (serverStatus === "fallback") {
      return (
        <span
          className="text-xs font-medium text-orange-600 dark:text-orange-400"
          title={serverError || "Server save unavailable — changes are safely backed up locally in this browser."}
        >
          {lastSavedAt
            ? `Local fallback saved at ${formatSavedAt(lastSavedAt)}`
            : "Local fallback active — server unreachable"}
        </span>
      );
    }
    return (
      <span
        className="text-xs text-slate-500 dark:text-slate-400"
        title="Auto-saves completed line items to CRM server first; keeps local browser backup as fallback."
      >
        {lastSavedAt
          ? `Server-first auto-save · local backup at ${formatSavedAt(lastSavedAt)}`
          : "Server-first auto-save · local backup ready"}
      </span>
    );
  })();

  return (
    <div className={`flex flex-wrap items-center gap-2 self-center ${className}`}>
      {statusNode}
      {!localOnly && (
        <span
          className="hidden sm:inline-flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 pl-2 border-l dark:border-slate-800"
          title="Line item status: orange = not yet saved to CRM, green = saved to CRM."
        >
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-orange-500" />
            Pending
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
            Saved
          </span>
        </span>
      )}
      {showReset && typeof onReset === "function" && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onReset}
          disabled={disabled}
          className="h-7 px-2 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
          title="Clear local saved draft data and reset form in 1 click"
        >
          <RotateCcw className="w-3.5 h-3.5 mr-1" />
          Reset Draft
        </Button>
      )}
    </div>
  );
};

export default AutosaveHint;
