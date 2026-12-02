import React, { useState, useCallback } from "react";
import moment from "moment";
import { History } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";

export function useRevisionHistory(fetchHistory) {
  const [open, setOpen] = useState(false);
  const [quotationRefRev, setQuotationRefRev] = useState("");
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const openHistory = useCallback(
    async (row) => {
      const refRev = row?.quotation_ref_rev || "";
      setQuotationRefRev(refRev);
      setData(null);
      setError("");
      setOpen(true);
      setIsLoading(true);
      try {
        const res = await fetchHistory(refRev);
        setData(res);
      } catch (err) {
        setError(
          err?.response?.data?.message ||
            err.message ||
            "Failed to load history"
        );
      } finally {
        setIsLoading(false);
      }
    },
    [fetchHistory]
  );

  return {
    openHistory,
    dialogProps: {
      open,
      onOpenChange: setOpen,
      quotationRefRev,
      data,
      isLoading,
      error,
    },
  };
}

const extractHistoryRows = (payload) => {
  const root = payload?.data ?? payload;
  if (Array.isArray(root)) return root;
  if (Array.isArray(root?.data)) return root.data;
  if (Array.isArray(root?.history)) return root.history;
  return [];
};

const formatDateValue = (value) => {
  if (!value) return "-";
  const parsed = moment(value);
  return parsed.isValid() ? parsed.format("DD-MM-YYYY") : String(value);
};

const RevisionHistoryDialog = ({
  open,
  onOpenChange,
  title = "History",
  quotationRefRev = "",
  data,
  isLoading = false,
  error = "",
}) => {
  const rows = extractHistoryRows(data);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="h-5 w-5 text-slate-600" />
            {title}
            {quotationRefRev ? (
              <span className="text-xs font-normal text-muted-foreground">
                ({quotationRefRev})
              </span>
            ) : null}
          </DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Loading history...
          </p>
        ) : error ? (
          <p className="py-6 text-center text-sm text-red-500">{error}</p>
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground border border-dashed rounded-lg">
            No history found.
          </p>
        ) : (
          <div className="max-h-[55vh] overflow-auto rounded-lg border border-border">
            <Table className="text-xs">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>History Of</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((item, index) => (
                  <TableRow key={item.id ?? index}>
                    <TableCell className="text-muted-foreground">
                      {index + 1}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {formatDateValue(item.history_date)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {item.history_time || "-"}
                    </TableCell>
                    <TableCell className="font-medium">
                      {item.user_name || "-"}
                    </TableCell>
                    <TableCell>{item.history_of || "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default RevisionHistoryDialog;
