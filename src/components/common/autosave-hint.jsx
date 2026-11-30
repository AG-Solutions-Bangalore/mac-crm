import React from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

const formatSavedAt = (savedAt) =>
  new Date(savedAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

const AutosaveHint = ({
  lastSavedAt,
  showReset = false,
  onReset,
  disabled = false,
  className = "",
}) => {
  return (
    <div className={`flex flex-wrap items-center gap-2 self-center ${className}`}>
      <span
        className="text-xs text-slate-500 dark:text-slate-400"
        title="Saved in this browser so leaving, refreshing, or logging out does not lose your work. Click Save to store it in the CRM."
      >
        {lastSavedAt
          ? `Draft auto-saved at ${formatSavedAt(lastSavedAt)}`
          : "Changes auto-save in this browser"}
      </span>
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
