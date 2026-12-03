import React, { useMemo, useState } from "react";
import { Download, Wallet } from "lucide-react";
import DataTable from "@/components/common/data-table";
import PageHeader from "@/components/common/page-header";
import ApiErrorPage from "@/components/api-error/api-error";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { usePersistedPage } from "@/hooks/usePersistedPage";
import { usePersistedSearch } from "@/hooks/usePersistedSearch";
import {
  buildClientFilenamePart,
  downloadBlob,
} from "@/app/reports/quotation-xlsx";
import { extractPaymentList } from "../api/paymentApi";
import { usePaymentOutstandingQuery } from "../hooks/usePayment";
import { createStyledOutstandingWorkbook } from "../utils/outstanding-xlsx";

const PAGE_SIZE = 50;

const formatInr = (value) => {
  const num = Number(value || 0);
  const absFormatted = Math.abs(num).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });
  return num < 0 ? `-₹${absFormatted}` : `₹${absFormatted}`;
};

const getInitials = (name) => {
  const words = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  return words
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
};

const getBalancePillClass = (value) =>
  value < 0
    ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900"
    : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900";

const matchesSearch = (item, term) => {
  const q = String(term || "").trim().toLowerCase();
  if (!q) return true;
  return [
    item.buyer_name,
    item.buyer_id,
    item.total_projects,
    item.total_amount,
    item.total_received,
    item.balance,
  ].some((value) => String(value ?? "").toLowerCase().includes(q));
};

const PaymentOutstandingPage = () => {
  const [page, setPage] = usePersistedPage();
  const [searchTerm, setSearchTerm] = usePersistedSearch();
  const [buyerFilter, setBuyerFilter] = useState("all");
  const [balanceFilter, setBalanceFilter] = useState("all");

  const {
    data: responseData,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = usePaymentOutstandingQuery();

  const rawRows = useMemo(
    () => extractPaymentList(responseData),
    [responseData]
  );

  const buyerOptions = useMemo(() => {
    const names = new Set();
    rawRows.forEach((item) => {
      const name = String(item?.buyer_name || "").trim();
      if (name) names.add(name);
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [rawRows]);

  const filteredRows = useMemo(
    () =>
      rawRows.filter((item) => {
        if (!matchesSearch(item, searchTerm)) return false;
        if (
          buyerFilter !== "all" &&
          String(item?.buyer_name || "").trim() !== buyerFilter
        ) {
          return false;
        }
        const balance = Number(item?.balance || 0);
        if (balanceFilter === "cleared" && balance !== 0) return false;
        if (balanceFilter === "pending" && balance <= 0) return false;
        if (balanceFilter === "negative" && balance >= 0) return false;
        return true;
      }),
    [rawRows, searchTerm, buyerFilter, balanceFilter]
  );

  const total = filteredRows.length;
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(Math.max(1, page), lastPage);
  const paginatedRows = useMemo(
    () =>
      filteredRows.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE
      ),
    [filteredRows, currentPage]
  );

  const handleExportExcel = () => {
    if (filteredRows.length === 0) return;
    const blob = createStyledOutstandingWorkbook(filteredRows);
    const namePart = buildClientFilenamePart(
      buyerFilter !== "all"
        ? [buyerFilter]
        : filteredRows.map((item) => item?.buyer_name)
    );
    const fileName = namePart
      ? `Payment_Outstanding_${namePart}.xlsx`
      : "Payment_Outstanding.xlsx";
    downloadBlob(blob, fileName);
  };

  const renderMobileCard = (row, index) => {
    const totalAmount = Number(row.total_amount || 0);
    const totalReceived = Number(row.total_received || 0);
    const balance = Number(row.balance || 0);
    return (
      <div className="rounded-xl border border-border bg-card p-3.5 shadow-sm space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary border border-primary/20">
              {getInitials(row.buyer_name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {row.buyer_name || "—"}
              </p>
              <span className="inline-flex items-center mt-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900">
                {row.total_projects ?? 0} Projects
              </span>
            </div>
          </div>
          <span
            className={`shrink-0 inline-flex items-center px-2 py-0.5 rounded-md border text-xs font-semibold tabular-nums ${getBalancePillClass(
              balance
            )}`}
          >
            {formatInr(balance)}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="rounded-lg bg-muted/50 px-2.5 py-1.5 border border-border/60">
            <p className="text-[11px] text-muted-foreground">Total Amount</p>
            <p
              className={`font-semibold tabular-nums mt-0.5 ${
                totalAmount < 0 ? "text-red-600" : "text-foreground"
              }`}
            >
              {formatInr(totalAmount)}
            </p>
          </div>
          <div className="rounded-lg bg-emerald-50/70 dark:bg-emerald-950/20 px-2.5 py-1.5 border border-emerald-200/70 dark:border-emerald-900/50">
            <p className="text-[11px] text-muted-foreground">Total Received</p>
            <p
              className={`font-semibold tabular-nums mt-0.5 ${
                totalReceived < 0
                  ? "text-red-600"
                  : "text-emerald-700 dark:text-emerald-300"
              }`}
            >
              {formatInr(totalReceived)}
            </p>
          </div>
          <div
            className={`rounded-lg px-2.5 py-1.5 border ${
              balance < 0
                ? "bg-rose-50/70 border-rose-200/70 dark:bg-rose-950/20 dark:border-rose-900/50"
                : "bg-emerald-50/70 border-emerald-200/70 dark:bg-emerald-950/20 dark:border-emerald-900/50"
            }`}
          >
            <p className="text-[11px] text-muted-foreground">Balance</p>
            <p
              className={`font-semibold tabular-nums mt-0.5 ${
                balance < 0
                  ? "text-red-600 dark:text-rose-400"
                  : "text-emerald-700 dark:text-emerald-300"
              }`}
            >
              {formatInr(balance)}
            </p>
          </div>
        </div>

        <div className="border-t border-border pt-2">
          <span className="text-[11px] text-muted-foreground">
            #{(currentPage - 1) * PAGE_SIZE + index + 1}
          </span>
        </div>
      </div>
    );
  };

  const columns = [
    {
      header: "Sl No",
      id: "sl_no",
      size: 60,
      cell: ({ row }) => (
        <span className="text-muted-foreground tabular-nums">
          {(currentPage - 1) * PAGE_SIZE + row.index + 1}
        </span>
      ),
    },
    {
      header: "Buyer Name",
      accessorKey: "buyer_name",
      size: 210,
      cell: ({ row }) => (
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary border border-primary/20">
            {getInitials(row.original.buyer_name)}
          </span>
          <span className="font-medium truncate">
            {row.original.buyer_name || "-"}
          </span>
        </div>
      ),
    },
    {
      header: "Total Projects",
      accessorKey: "total_projects",
      size: 120,
      cell: ({ row }) => (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold tabular-nums bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900">
          {row.original.total_projects ?? 0}
        </span>
      ),
    },
    {
      header: "Total Amount (₹)",
      accessorKey: "total_amount",
      size: 150,
      cell: ({ row }) => {
        const val = Number(row.original.total_amount || 0);
        return (
          <span
            className={`whitespace-nowrap font-semibold tabular-nums ${
              val < 0 ? "text-red-600" : "text-slate-700 dark:text-slate-200"
            }`}
          >
            {formatInr(val)}
          </span>
        );
      },
    },
    {
      header: "Total Received (₹)",
      accessorKey: "total_received",
      size: 150,
      cell: ({ row }) => {
        const val = Number(row.original.total_received || 0);
        return (
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-md border whitespace-nowrap font-semibold text-xs tabular-nums ${
              val < 0
                ? "bg-rose-50 text-red-600 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900"
                : "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900"
            }`}
          >
            {formatInr(val)}
          </span>
        );
      },
    },
    {
      header: "Balance (₹)",
      accessorKey: "balance",
      size: 150,
      cell: ({ row }) => {
        const balance = Number(row.original.balance || 0);
        return (
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-md border whitespace-nowrap font-semibold text-xs tabular-nums ${getBalancePillClass(
              balance
            )}`}
          >
            {formatInr(balance)}
          </span>
        );
      },
    },
  ];

  if (isError && !responseData) return <ApiErrorPage onRetry={refetch} />;

  return (
    <div className="px-1">
      <PageHeader
        icon={Wallet}
        title="Payment Outstanding"
        description="Track buyer-wise payment totals and outstanding balances"
        rightContent={
          <Button
            onClick={handleExportExcel}
            disabled={isLoading || isFetching || filteredRows.length === 0}
            className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
          >
            <Download className="mr-2 h-4 w-4" />
            Export to Excel
          </Button>
        }
      />

      <DataTable
        isLoading={isLoading || isFetching}
        fitWidth
        extraButtonFullWidthOnMobile
        mobileCard={renderMobileCard}
        data={paginatedRows}
        columns={columns}
        searchPlaceholder="Search Buyer..."
        pageSize={PAGE_SIZE}
        searchValue={searchTerm}
        onSearchChange={(val) => {
          setSearchTerm(val);
          setPage(1);
        }}
        extraButton={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={buyerFilter}
              onValueChange={(val) => {
                setBuyerFilter(val);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-9 w-full sm:w-[170px] text-xs sm:text-sm">
                <SelectValue placeholder="All Buyers" />
              </SelectTrigger>
              <SelectContent className="max-h-60 overflow-y-auto">
                <SelectItem value="all">All Buyers</SelectItem>
                {buyerOptions.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={balanceFilter}
              onValueChange={(val) => {
                setBalanceFilter(val);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-9 w-full sm:w-[170px] text-xs sm:text-sm">
                <SelectValue placeholder="All Balances" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Balances</SelectItem>
                <SelectItem value="cleared">Cleared Payment</SelectItem>
                <SelectItem value="pending">Pending Balance</SelectItem>
                <SelectItem value="negative">Negative Balance</SelectItem>
              </SelectContent>
            </Select>
          </div>
        }
        backendPagination={true}
        page={currentPage}
        totalPages={lastPage}
        totalRecords={total}
        onPageChange={setPage}
      />
    </div>
  );
};

export default PaymentOutstandingPage;
