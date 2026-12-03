import { useSelector } from "react-redux";
import { useApiMutation } from "@/hooks/useApiMutation";
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { isViewerUser } from "@/utils/permissions";

const ToggleStatus = ({
  initialStatus,
  apiUrl,
  payloadKey = "status",
  activeValue = "Active",
  inactiveValue = "Inactive",
  method = "PUT",
  onSuccess,
  onError,
}) => {
  const [status, setStatus] = useState(initialStatus);
  const { trigger, loading } = useApiMutation();
  const queryClient = useQueryClient();
  const user = useSelector((state) => state.auth?.user);
  const isRestrictedUser = Number(user?.user_type) === 4;
  // Quotation / revised quotation / project status toggles are available to
  // every role. Other modules keep their existing role restrictions.
  const isQuotationProjectEndpoint = /\/(quotations|rev-quotations|projects|rev-projects)\//.test(
    apiUrl || ""
  );
  const canToggleStatus =
    isQuotationProjectEndpoint || (!isRestrictedUser && !isViewerUser(user));

  useEffect(() => {
    setStatus(initialStatus);
  }, [initialStatus]);

  if (!canToggleStatus) {
    return (
      <span
        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${
          status === activeValue
            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
            : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
        }`}
      >
        {status || activeValue}
      </span>
    );
  }

  const handleToggle = async () => {
    const newStatus = status === activeValue ? inactiveValue : activeValue;

    try {
      const res = await trigger({
        url: apiUrl,
        method,
        data: {
          [payloadKey]: newStatus,
        },
      });

      if (res?.code === 200 || res?.code === 201) {
        setStatus(newStatus);
        queryClient.invalidateQueries();
        onSuccess?.();

        toast.success(res.message, {
          description: `Status changed to ${newStatus}`,
        });
      } else {
        if (onError) {
          onError(res);
        } else {
          toast.error(res?.message || "Unable to update status");
        }
      }
    } catch (err) {
      if (onError) {
        onError(err);
      } else {
        toast.error(err?.message || "Unable to update status");
      }
    }
  };

  return (
    <div className="flex items-center gap-3 px-1 py-1 min-w-[120px]">
      <Switch
        checked={status === activeValue}
        onCheckedChange={handleToggle}
        disabled={loading}
        className="shrink-0"
      />
      <span className={`text-xs font-bold leading-none select-none w-[55px] inline-block shrink-0 ${
        status === activeValue
          ? "text-success"
          : "text-muted-foreground"
      }`}>
        {status}
      </span>
      <div className="w-3.5 h-3.5 flex items-center justify-center shrink-0">
        {loading && <RefreshCcw className="h-3 w-3 animate-spin text-muted-foreground" />}
      </div>
    </div>
  );
};

export default ToggleStatus;
