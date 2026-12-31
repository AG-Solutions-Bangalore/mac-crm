import React, { useMemo, useState } from "react";
import { Download, Wallet } from "lucide-react";
import DataTable from "@/components/common/data-table";
import PageHeader from "@/components/common/page-header";
import ApiErrorPage from "@/components/api-error/api-error";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  getProjectStatus,
  isCancelProjectStatus,
  normalizeProjectStatus,
} from "@/modules/project/api/projectApi";
import { useAllProjectsQuery } from "@/modules/project/hooks/useProject";
import { createStyledOutstandingWorkbook } from "../utils/outstanding-xlsx";
import { formatPaymentDate } from "../utils/payment-formatters";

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

const getProjectRef = (project) =>
  String(
    project?.quotation_ref || project?.quotation_no || project?.project_no || ""
  ).trim();

const getProjectAmount = (project) => {
  const raw =
    project?.project_amount !== undefined &&
    project?.project_amount !== null &&
    project?.project_amount !== ""
      ? project.project_amount
      : project?.quotation_amount;
  if (raw === undefined || raw === null || raw === "") return null;
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
};

const getProjectBuyerId = (project) =>
  project?.project_buyer_id ??
  project?.quotation_buyer_id ??
  project?.buyer_id ??
  null;

const buildProjectSummary = (buyer, projectRows) => {
  if (!buyer) return [];

  const buyerIdStr =
    buyer.buyer_id !== undefined && buyer.buyer_id !== null && buyer.buyer_id !== ""
      ? String(buyer.buyer_id)
      : null;

  const projectsByRef = new Map();
  const buyerProjects = [];

  projectRows.forEach((project) => {
    const ref = getProjectRef(project);
    if (!ref) return;
    const key = ref.toLowerCase();
    const projectBuyerId = getProjectBuyerId(project);
    const matchesBuyer =
      buyerIdStr !== null &&
      projectBuyerId !== null &&
      projectBuyerId !== "" &&
      String(projectBuyerId) === buyerIdStr;

    if (matchesBuyer) {
      buyerProjects.push({ ref, key, project });
      projectsByRef.set(key, project);
    } else if (!projectsByRef.has(key) && (projectBuyerId === null || projectBuyerId === "")) {
      projectsByRef.set(key, project);
    }
  });

  const summaryMap = new Map();
  const payments = Array.isArray(buyer.payments) ? buyer.payments : [];

  payments.forEach((payment) => {
    const rawRef = String(payment?.quotation_ref || "").trim();
    const key = rawRef ? rawRef.toLowerCase() : "__unassigned__";
    const amount = Number(payment?.payment_amount || 0);

    if (!summaryMap.has(key)) {
      const matchedProject = rawRef ? projectsByRef.get(key) : null;
      summaryMap.set(key, {
        key,
        quotationRef: rawRef || "—",
        paymentCount: 0,
        received: 0,
        totalAmount: matchedProject ? getProjectAmount(matchedProject) : null,
      });
    }

    const entry = summaryMap.get(key);
    entry.paymentCount += 1;
    entry.received += amount;
  });

  buyerProjects.forEach(({ ref, key, project }) => {
    if (summaryMap.has(key)) return;
    if (isCancelProjectStatus(normalizeProjectStatus(getProjectStatus(project)))) {
      return;
    }
    summaryMap.set(key, {
      key,
      quotationRef: ref,
      paymentCount: 0,
      received: 0,
      totalAmount: getProjectAmount(project),
    });
  });

  return Array.from(summaryMap.values()).map((entry) => ({
    ...entry,
    balance:
      entry.totalAmount !== null ? entry.totalAmount - entry.received : null,
  }));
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
  const [buyerFilter, setBuyerFilter] = useState("all");
  const [balanceFilter, setBalanceFilter] = useState("all");
  const [selectedBuyer, setSelectedBuyer] = useState(null);

  const {
    data: responseData,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = usePaymentOutstandingQuery();

  const {
    data: projectsResponse,
    isLoading: isProjectsLoading,
    isError: isProjectsError,
  } = useAllProjectsQuery("all", Boolean(selectedBuyer));

  const projectRows = useMemo(
    () => extractPaymentList(projectsResponse),
    [projectsResponse]
  );

  const projectSummary = useMemo(
    () => buildProjectSummary(selectedBuyer, projectRows),
    [selectedBuyer, projectRows]
  );

  const hasMissingProjectTotal =
    !isProjectsLoading &&
    !isProjectsError &&
    projectSummary.some((item) => item.totalAmount === null);

  const hasProjectTotalMismatch = useMemo(() => {
    if (
      !selectedBuyer ||
      isProjectsLoading ||
      isProjectsError ||
      projectSummary.length === 0 ||
      hasMissingProjectTotal
    ) {
      return false;
    }
    const sum = projectSummary.reduce(
      (acc, item) => acc + Number(item.totalAmount || 0),
      0
    );
    return Math.abs(sum - Number(selectedBuyer.total_amount || 0)) > 0.01;
  }, [
    selectedBuyer,
    isProjectsLoading,
    isProjectsError,
    projectSummary,
    hasMissingProjectTotal,
  ]);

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
              <button
                type="button"
                onClick={() => setSelectedBuyer(row)}
                className="truncate block max-w-full text-left text-sm font-semibold text-primary hover:underline cursor-pointer"
              >
                {row.buyer_name || "—"}
              </button>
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
          <button
            type="button"
            onClick={() => setSelectedBuyer(row.original)}
            className="font-medium text-primary hover:underline truncate text-left cursor-pointer"
          >
            {row.original.buyer_name || "-"}
          </button>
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

      <Dialog
        open={Boolean(selectedBuyer)}
        onOpenChange={(open) => {
          if (!open) setSelectedBuyer(null);
        }}
      >
        <DialogContent className="w-[95vw] sm:max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary border border-primary/20">
                {getInitials(selectedBuyer?.buyer_name)}
              </span>
              <span className="truncate">
                {selectedBuyer?.buyer_name || "Buyer"} — Payment Details
              </span>
            </DialogTitle>
            <DialogDescription className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900">
                {selectedBuyer?.total_projects ?? 0} Projects
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-muted text-foreground border border-border tabular-nums">
                Total: {formatInr(selectedBuyer?.total_amount)}
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900 tabular-nums">
                Received: {formatInr(selectedBuyer?.total_received)}
              </span>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-md border text-xs font-semibold tabular-nums ${getBalancePillClass(
                  Number(selectedBuyer?.balance || 0)
                )}`}
              >
                Balance: {formatInr(selectedBuyer?.balance)}
              </span>
            </DialogDescription>
          </DialogHeader>

          {projectSummary.length > 0 && (
            <div className="mt-2 shrink-0 space-y-1.5">
              <div
                tabIndex={0}
                role="region"
                aria-labelledby="project-summary-caption"
                className="max-h-44 overflow-auto rounded-lg border border-border"
              >
                <table className="w-full text-sm text-left border-collapse">
                  <caption
                    id="project-summary-caption"
                    className="sr-only"
                  >
                    Project-wise total amount, received amount, and balance
                  </caption>
                  <thead className="bg-muted text-xs uppercase text-muted-foreground sticky top-0 z-10">
                    <tr className="border-b border-border">
                      <th scope="col" className="px-3 py-2 font-semibold whitespace-nowrap">
                        Quotation Ref
                      </th>
                      <th scope="col" className="px-3 py-2 font-semibold text-center whitespace-nowrap">
                        Payments
                      </th>
                      <th scope="col" className="px-3 py-2 font-semibold text-right whitespace-nowrap">
                        Total Amount (₹)
                      </th>
                      <th scope="col" className="px-3 py-2 font-semibold text-right whitespace-nowrap">
                        Received (₹)
                      </th>
                      <th scope="col" className="px-3 py-2 font-semibold text-right whitespace-nowrap">
                        Balance (₹)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {projectSummary.map((proj) => (
                      <tr key={proj.key} className="hover:bg-muted/30">
                        <th
                          scope="row"
                          className="px-3 py-2 font-medium whitespace-nowrap text-foreground"
                        >
                          {proj.quotationRef}
                        </th>
                        <td className="px-3 py-2 text-center tabular-nums text-muted-foreground">
                          {proj.paymentCount}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums whitespace-nowrap text-foreground">
                          {isProjectsLoading && proj.totalAmount === null
                            ? "Loading..."
                            : proj.totalAmount !== null
                              ? formatInr(proj.totalAmount)
                              : "—"}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums whitespace-nowrap text-emerald-700 dark:text-emerald-300">
                          {formatInr(proj.received)}
                        </td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          {isProjectsLoading && proj.balance === null ? (
                            <span className="text-muted-foreground">Loading...</span>
                          ) : proj.balance !== null ? (
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md border text-xs font-semibold tabular-nums ${getBalancePillClass(
                                proj.balance
                              )}`}
                            >
                              {formatInr(proj.balance)}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {isProjectsError && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300">
                  Could not load project totals from Projects API; showing received totals per quotation ref only.
                </p>
              )}
              {!isProjectsError && hasMissingProjectTotal && (
                <p className="text-[11px] text-muted-foreground">
                  Total and balance are shown where the quotation ref matches a record in Projects.
                </p>
              )}
              {!isProjectsError && hasProjectTotalMismatch && (
                <p className="text-[11px] text-muted-foreground">
                  Per-project totals come from Projects and differ from the buyer total returned by the outstanding API.
                </p>
              )}
            </div>
          )}

          <div
            tabIndex={0}
            role="region"
            aria-label="Payment transactions"
            className="mt-2 flex-auto min-h-0 overflow-auto rounded-lg border border-border"
          >
            {Array.isArray(selectedBuyer?.payments) &&
            selectedBuyer.payments.length > 0 ? (
              <table className="w-full text-sm text-left border-collapse">
                <thead className="bg-muted text-xs uppercase text-muted-foreground sticky top-0 z-10">
                  <tr className="border-b border-border">
                    <th scope="col" className="px-3 py-2.5 font-semibold w-12">Sl</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold whitespace-nowrap">
                      Quotation Ref
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-semibold whitespace-nowrap">
                      Date
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-semibold whitespace-nowrap">
                      Type
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">
                      Amount (₹)
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">Reference</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {selectedBuyer.payments.map((payment, idx) => (
                    <tr
                      key={payment.payment_id ?? idx}
                      className="hover:bg-muted/30"
                    >
                      <td className="px-3 py-2.5 text-muted-foreground tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5 font-medium whitespace-nowrap">
                        {payment.quotation_ref || "—"}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap tabular-nums">
                        {formatPaymentDate(payment.payment_date)}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {payment.payment_type || "—"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap text-emerald-700 dark:text-emerald-300">
                        {formatInr(payment.payment_amount)}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {payment.payment_reference || "—"}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {payment.payment_remarks || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="py-10 text-center text-sm text-muted-foreground">
                No payment details available for this buyer.
              </div>
            )}
          </div>

          {Array.isArray(selectedBuyer?.payments) &&
            selectedBuyer.payments.length > 0 && (
              <div className="mt-2 shrink-0 flex items-center justify-between rounded-lg border border-border bg-muted/60 px-4 py-2.5 text-sm">
                <span className="font-medium text-muted-foreground">
                  Total Received ({selectedBuyer.payments.length}{" "}
                  {selectedBuyer.payments.length === 1 ? "payment" : "payments"})
                </span>
                <span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                  {formatInr(
                    selectedBuyer.payments.reduce(
                      (sum, p) => sum + Number(p?.payment_amount || 0),
                      0
                    )
                  )}
                </span>
              </div>
            )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PaymentOutstandingPage;
