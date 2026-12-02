import React, { useMemo } from "react";
import { Wallet } from "lucide-react";
import DataTable from "@/components/common/data-table";
import PageHeader from "@/components/common/page-header";
import ApiErrorPage from "@/components/api-error/api-error";
import { usePersistedPage } from "@/hooks/usePersistedPage";
import { usePersistedSearch } from "@/hooks/usePersistedSearch";
import { extractPaymentList } from "../api/paymentApi";
import { usePaymentOutstandingQuery } from "../hooks/usePayment";

const PAGE_SIZE = 50;

const formatInr = (value) => {
  const num = Number(value || 0);
  const absFormatted = Math.abs(num).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });
  return num < 0 ? `-₹${absFormatted}` : `₹${absFormatted}`;
};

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

  const filteredRows = useMemo(
    () => rawRows.filter((item) => matchesSearch(item, searchTerm)),
    [rawRows, searchTerm]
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

  const renderMobileCard = (row, index) => {
    const balance = Number(row.balance || 0);
    return (
      <div className="rounded-xl border border-border bg-card p-3 shadow-sm space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              {row.buyer_name || "—"}
            </p>
            <p className="text-xs text-muted-foreground">
              Total Projects: {row.total_projects ?? 0}
            </p>
          </div>
          <span
            className={`shrink-0 font-semibold text-sm ${
              balance > 0 ? "text-rose-600" : "text-emerald-600"
            }`}
          >
            {formatInr(balance)}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 text-xs">
          <div>
            <p className="text-muted-foreground">Total Amount</p>
            <p className="font-medium">{formatInr(row.total_amount)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Total Received</p>
            <p className="font-medium text-emerald-600">
              {formatInr(row.total_received)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Balance</p>
            <p
              className={`font-semibold ${
                balance > 0 ? "text-rose-600" : "text-emerald-600"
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
      cell: ({ row }) => (currentPage - 1) * PAGE_SIZE + row.index + 1,
    },
    {
      header: "Buyer Name",
      accessorKey: "buyer_name",
      size: 200,
      cell: ({ row }) => (
        <span className="font-medium">{row.original.buyer_name || "-"}</span>
      ),
    },
    {
      header: "Total Projects",
      accessorKey: "total_projects",
      size: 120,
      cell: ({ row }) => (
        <span className="tabular-nums">{row.original.total_projects ?? 0}</span>
      ),
    },
    {
      header: "Total Amount (₹)",
      accessorKey: "total_amount",
      size: 150,
      cell: ({ row }) => (
        <span className="whitespace-nowrap font-medium tabular-nums">
          {formatInr(row.original.total_amount)}
        </span>
      ),
    },
    {
      header: "Total Received (₹)",
      accessorKey: "total_received",
      size: 150,
      cell: ({ row }) => (
        <span className="whitespace-nowrap font-medium text-emerald-600 tabular-nums">
          {formatInr(row.original.total_received)}
        </span>
      ),
    },
    {
      header: "Balance (₹)",
      accessorKey: "balance",
      size: 150,
      cell: ({ row }) => {
        const balance = Number(row.original.balance || 0);
        return (
          <span
            className={`whitespace-nowrap font-semibold tabular-nums ${
              balance > 0 ? "text-rose-600" : "text-emerald-600"
            }`}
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
      />

      <DataTable
        isLoading={isLoading || isFetching}
        fitWidth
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
