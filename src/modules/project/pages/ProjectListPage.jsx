import React, { useState, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { usePersistedPage } from "@/hooks/usePersistedPage";
import { usePersistedSearch } from "@/hooks/usePersistedSearch";
import { Edit, FileText, CalendarDays, CalendarCheck, FolderKanban, X, IndianRupee } from "lucide-react";
import ProjectPaymentDialog from "@/modules/payment/components/ProjectPaymentDialog";
import DataTable from "@/components/common/data-table";
import LoadingBar from "@/components/loader/loading-bar";
import ApiErrorPage from "@/components/api-error/api-error";
import { Button } from "@/components/ui/button";
import PageHeader from "@/components/common/page-header";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useAllProjectsQuery,
  useProjectsQuery,
  useOngoingProjectsQuery,
  useCompleteProjectsQuery,
  useUpdateProjectStartDateMutation,
  useUpdateProjectFinishDateMutation,
} from "../hooks/useProject";
import { useCyearQuery } from "../../quotation/hooks/useQuotation";
import { useActiveBuyersQuery } from "@/modules/buyer/hooks/useBuyer";
import moment from "moment";

const STATUS_TABS = [
  { value: "All", label: "All", dotClass: "bg-slate-400" },
  { value: "Pending", label: "Pending", dotClass: "bg-amber-500" },
  { value: "Ongoing", label: "Ongoing", dotClass: "bg-sky-500" },
  { value: "Completed", label: "Completed", dotClass: "bg-emerald-500" },
];

const normalizeProjectStatus = (value) =>
  String(value ?? "").trim().toLowerCase();

const getProjectStatus = (item) =>
  item.project_status || item.status || item.quotation_status || "Project";

const matchesStatusFilter = (item, filter) => {
  const current = normalizeProjectStatus(getProjectStatus(item));
  const target = normalizeProjectStatus(filter);
  if (target === "cancel") {
    return current === "cancel" || current === "cancelled";
  }
  return current === target;
};

const normalizeQueryResult = (payload) => {
  const root = payload?.data ?? payload;
  if (Array.isArray(root)) {
    return {
      list: root,
      isPaginated: false,
      currentPage: 1,
      lastPage: 1,
      total: root.length,
    };
  }
  const list = Array.isArray(root?.data)
    ? root.data
    : Array.isArray(root?.projects)
      ? root.projects
      : [];
  return {
    list,
    isPaginated: Boolean(
      root && (root.current_page !== undefined || root.last_page !== undefined)
    ),
    currentPage: root?.current_page || 1,
    lastPage: root?.last_page || 1,
    total: root?.total ?? list.length,
  };
};

const matchesSearch = (item, term) => {
  const q = String(term || "").trim().toLowerCase();
  if (!q) return true;
  return [
    item.buyer_name,
    item.project_name,
    item.property_name,
    item.quotation_no,
    item.project_no,
    item.id,
  ].some((value) => String(value ?? "").toLowerCase().includes(q));
};

const ProjectListPage = () => {
  const navigate = useNavigate();
  const [page, setPage] = usePersistedPage();
  const [searchTerm, setSearchTerm] = usePersistedSearch();
  const [statusFilter, setStatusFilter] = useState("All");
  const [yearFilter, setYearFilter] = useState("all");
  const [completedStatusFilter, setCompletedStatusFilterState] = useState(() => {
    try {
      return sessionStorage.getItem("project-completed-status-filter") || "complete";
    } catch {
      return "complete";
    }
  });
  const setCompletedStatusFilter = useCallback((value) => {
    setCompletedStatusFilterState(value);
    try {
      sessionStorage.setItem("project-completed-status-filter", value);
    } catch {
      // Ignore unavailable storage
    }
  }, []);
  const { data: cyearData } = useCyearQuery();
  const cyearList = cyearData?.data || [];
  const [selectedBuyer, setSelectedBuyer] = useState(() => {
    try {
      return (
        localStorage.getItem("SelectedProjectBuyer") ||
        localStorage.getItem("SeletedBuyer") ||
        ""
      );
    } catch {
      return "";
    }
  });

  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [paymentProject, setPaymentProject] = useState(null);

  const handleOpenPaymentDialog = (project) => {
    setPaymentProject(project);
    setPaymentDialogOpen(true);
  };

  const handleSelectBuyer = (buyerName) => {
    if (!buyerName) {
      handleClearBuyer();
      return;
    }
    setSelectedBuyer(buyerName);
    try {
      localStorage.setItem("SelectedProjectBuyer", buyerName);
    } catch {}
    setPage(1);
  };

  const handleClearBuyer = () => {
    setSelectedBuyer("");
    try {
      localStorage.removeItem("SelectedProjectBuyer");
      localStorage.removeItem("SeletedBuyer");
    } catch {}
    setPage(1);
  };

  const { data: buyersData, isLoading: buyersLoading } = useActiveBuyersQuery();
  const buyers = Array.isArray(buyersData?.data)
    ? buyersData.data
    : Array.isArray(buyersData)
      ? buyersData
      : [];

  const uniqueBuyers = useMemo(() => {
    const seen = new Set();
    const list = [];
    buyers.forEach((b) => {
      if (!b || !b.buyer_name) return;
      const trimmed = b.buyer_name.trim();
      if (!trimmed || seen.has(trimmed)) return;
      seen.add(trimmed);
      list.push(b);
    });
    if (selectedBuyer && !seen.has(selectedBuyer.trim())) {
      list.unshift({ id: "saved_buyer", buyer_name: selectedBuyer });
    }
    return list;
  }, [buyers, selectedBuyer]);
  const [dateDialogOpen, setDateDialogOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState(null);
  const [dateField, setDateField] = useState("start");
  const [dateValue, setDateValue] = useState("");

  const updateStartDateMutation = useUpdateProjectStartDateMutation();
  const updateFinishDateMutation = useUpdateProjectFinishDateMutation();

  const pendingQuery = useProjectsQuery(
    page,
    selectedBuyer || searchTerm,
    "Pending",
    yearFilter,
    statusFilter === "Pending"
  );
  const allQuery = useAllProjectsQuery(
    page,
    selectedBuyer || searchTerm,
    yearFilter,
    statusFilter === "All"
  );
  const ongoingQuery = useOngoingProjectsQuery(
    page,
    selectedBuyer || searchTerm,
    yearFilter,
    statusFilter === "Ongoing"
  );
  const completedQuery = useCompleteProjectsQuery(
    page,
    selectedBuyer || searchTerm,
    yearFilter,
    statusFilter === "Completed"
  );

  const activeQuery =
    statusFilter === "All"
      ? allQuery
      : statusFilter === "Ongoing"
        ? ongoingQuery
        : statusFilter === "Completed"
          ? completedQuery
          : pendingQuery;

  const {
    data: responseData,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = activeQuery;

  const {
    list: rawProjectList,
    isPaginated,
    currentPage,
    lastPage,
    total,
  } = normalizeQueryResult(responseData);

  const yearScopedList = yearFilter && yearFilter !== "all"
    ? rawProjectList.filter((item) => String(item.year || "").trim() === String(yearFilter).trim())
    : rawProjectList;
  const searchedList =
    statusFilter === "Pending"
      ? yearScopedList
      : yearScopedList.filter((item) => matchesSearch(item, searchTerm));
  const projectList =
    statusFilter === "Pending"
      ? searchedList.filter((item) => matchesStatusFilter(item, "Pending"))
      : statusFilter === "Completed"
        ? searchedList.filter((item) => {
            const normalized = normalizeProjectStatus(getProjectStatus(item));
            if (completedStatusFilter === "cancel") {
              return normalized === "cancel" || normalized === "cancelled";
            }
            return (
              normalized === "completed" ||
              normalized === "complete" ||
              normalized === "finished"
            );
          })
        : searchedList;

  const isOngoingTab = normalizeProjectStatus(statusFilter) === "ongoing";
  const isCompletedTab = normalizeProjectStatus(statusFilter) === "completed";

  const handleOpenDateDialog = (project, field) => {
    setSelectedProject(project);
    setDateField(field);
    setDateValue(
      field === "start"
        ? project.project_start_date || ""
        : project.quotation_finish_work_date ||
            project.project_finish_work_date ||
            ""
    );
    setDateDialogOpen(true);
  };

  const handleSaveDate = async () => {
    if (!selectedProject) return;
    try {
      if (dateField === "start") {
        await updateStartDateMutation.mutateAsync({
          id: selectedProject.id,
          startDate: dateValue,
        });
        toast.success("Start date updated successfully");
      } else {
        await updateFinishDateMutation.mutateAsync({
          id: selectedProject.id,
          finishDate: dateValue,
        });
        toast.success("Finish work date updated successfully");
      }
    } catch (error) {
      toast.error(
        error?.response?.data?.message || error.message || "Failed to update date"
      );
    } finally {
      setDateDialogOpen(false);
      setSelectedProject(null);
      refetch();
    }
  };

  const formatDate = (value) =>
    value ? moment(value).format("DD-MM-YYYY") : "—";

  const truncateCell = (value) => {
    if (!value) return <span className="text-slate-400">-</span>;
    return (
      <span
        className="line-clamp-2 break-words [overflow-wrap:anywhere]"
        title={value}
      >
        {value}
      </span>
    );
  };

  const renderStatus = (p) => {
    const status = getProjectStatus(p);
    const normalized = normalizeProjectStatus(status);

    if (normalized === "project") {
      return <span className="pill pill-in_progress">Project</span>;
    }
    if (
      normalized === "ongoing" ||
      normalized === "in progress" ||
      normalized === "in_progress" ||
      normalized === "running"
    ) {
      return <span className="pill pill-in_progress">Ongoing</span>;
    }
    if (
      normalized === "completed" ||
      normalized === "complete" ||
      normalized === "finished"
    ) {
      return <span className="pill pill-approved">Completed</span>;
    }
    if (normalized === "approved") {
      return <span className="pill pill-approved">Approved</span>;
    }
    if (normalized === "closed") {
      return <span className="pill pill-rejected">Closed</span>;
    }
    if (normalized === "pending") {
      return <span className="pill pill-pending">Pending</span>;
    }
    if (normalized === "cancel" || normalized === "cancelled") {
      return <span className="pill pill-rejected">Cancel</span>;
    }

    return <span className="pill pill-draft">{status}</span>;
  };

  const isOngoingStatus = (normalized) =>
    normalized === "ongoing" ||
    normalized === "in progress" ||
    normalized === "in_progress" ||
    normalized === "running";

  const renderActions = (p) => {
    const normalizedTab = normalizeProjectStatus(statusFilter);
    const isAllTab = normalizedTab === "all";
    const rowStatus = normalizeProjectStatus(getProjectStatus(p));
    const isPending = isAllTab
      ? rowStatus === "pending"
      : normalizedTab === "pending";
    const isOngoing = isAllTab
      ? isOngoingStatus(rowStatus)
      : isOngoingStatus(normalizedTab);

    return (
      <div className="flex flex-nowrap items-center gap-1">
        <Button
          size="icon"
          variant="outline"
          className="h-8 w-8"
          onClick={() => navigate(`/project-list/edit/${p.id}`)}
          title="Edit Project"
          aria-label="Edit Project"
        >
          <Edit className="h-4 w-4 shrink-0" />
        </Button>
        <Button
          size="icon"
          variant="outline"
          className="h-8 w-8 text-slate-600 hover:text-slate-800"
          onClick={() => navigate(`/quotation-report/${p.id}?type=project`)}
          title="View Report"
          aria-label="View Report"
        >
          <FileText className="h-4 w-4 shrink-0" />
        </Button>
        <Button
          size="icon"
          variant="outline"
          className="h-8 w-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
          onClick={() => handleOpenPaymentDialog(p)}
          title="Payments"
          aria-label="Payments"
        >
          <IndianRupee className="h-4 w-4 shrink-0" />
        </Button>
        {isPending && (
          <Button
            size="icon"
            variant="outline"
            className="h-8 w-8 text-sky-600 hover:text-sky-700 hover:bg-sky-50 dark:hover:bg-sky-950/30"
            onClick={() => handleOpenDateDialog(p, "start")}
            title="Update Start Date"
            aria-label="Update Start Date"
          >
            <CalendarDays className="h-4 w-4 shrink-0" />
          </Button>
        )}
        {isOngoing && (
          <Button
            size="icon"
            variant="outline"
            className="h-8 w-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
            onClick={() => handleOpenDateDialog(p, "finish")}
            title="Update Finish Date"
            aria-label="Update Finish Date"
          >
            <CalendarCheck className="h-4 w-4 shrink-0" />
          </Button>
        )}
      </div>
    );
  };

  const renderMobileCard = (p, index) => (
    <div className="rounded-xl border border-border bg-card p-3 shadow-sm space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">
            {p.buyer_name || "—"}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {p.property_name || "—"}
          </p>
        </div>
        <div className="shrink-0">{renderStatus(p)}</div>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
        <div>
          <p className="text-muted-foreground">Date</p>
          <p className="font-medium">
            {formatDate(p.project_date || p.quotation_date)}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">Price Validity</p>
          <p className="font-medium">
            {formatDate(p.price_validity_date || p.quotation_validity_date)}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">Amount</p>
          <p className="font-medium">
            {p.project_amount || p.quotation_amount
              ? `₹${Number(p.project_amount || p.quotation_amount).toLocaleString("en-IN")}`
              : "—"}
          </p>
        </div>
        {isOngoingTab && (
          <div>
            <p className="text-muted-foreground">Project Start Date</p>
            <p className="font-medium">{formatDate(p.project_start_date)}</p>
          </div>
        )}
        {isCompletedTab && (
          <div>
            <p className="text-muted-foreground">Project Start Date</p>
            <p className="font-medium">{formatDate(p.project_start_date)}</p>
          </div>
        )}
        {isCompletedTab && (
          <div>
            <p className="text-muted-foreground">Finish Date</p>
            <p className="font-medium">
              {formatDate(
                p.project_finish_work_date || p.quotation_finish_work_date
              )}
            </p>
          </div>
        )}
      </div>

      {(p.project_category_name ||
        p.quotation_category_name ||
        p.category_name ||
        p.project_service_name ||
        p.quotation_service_name ||
        p.service_name) && (
        <div className="space-y-1 text-xs">
          {(p.project_category_name ||
            p.quotation_category_name ||
            p.category_name) && (
            <p className="line-clamp-2 break-words [overflow-wrap:anywhere]">
              <span className="font-medium text-muted-foreground">
                Categories:{" "}
              </span>
              {p.project_category_name ||
                p.quotation_category_name ||
                p.category_name}
            </p>
          )}
          {(p.project_service_name ||
            p.quotation_service_name ||
            p.service_name) && (
            <p className="line-clamp-2 break-words [overflow-wrap:anywhere]">
              <span className="font-medium text-muted-foreground">
                Services:{" "}
              </span>
              {p.project_service_name ||
                p.quotation_service_name ||
                p.service_name}
            </p>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
        <span className="text-[11px] text-muted-foreground">
          #{(page - 1) * 50 + index + 1}
        </span>
        {renderActions(p)}
      </div>
    </div>
  );

  const columns = [
    {
      header: "Sl No",
      id: "sl_no",
      size: 48,
      meta: { className: "hidden 2xl:table-cell" },
      cell: ({ row }) => (page - 1) * 50 + row.index + 1,
    },
    {
      header: "Date",
      accessorKey: "project_date",
      size: 104,
      cell: ({ row }) => {
        const d = row.original.project_date || row.original.quotation_date;
        return (
          <span className="whitespace-nowrap">
            {d ? moment(d).format("DD-MM-YYYY") : "-"}
          </span>
        );
      },
    },
    {
      header: "Price Validity Date",
      accessorKey: "price_validity_date",
      size: 120,
      cell: ({ row }) => {
        const val = row.original.price_validity_date || row.original.quotation_validity_date;
        if (!val) {
          return <span className="text-slate-400">-</span>;
        }

        const validMoment = moment(val).startOf("day");
        const todayMoment = moment().startOf("day");
        const diffDays = validMoment.diff(todayMoment, "days");

        return (
          <div className="flex flex-col gap-1 items-start whitespace-nowrap">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {validMoment.format("DD-MM-YYYY")}
            </span>
            {diffDays < 0 ? (
              isCompletedTab ? null : (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
                  Expired
                </span>
              )
            ) : diffDays <= 7 ? (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-900">
                Expiring {diffDays === 0 ? "today" : `in ${diffDays}d`}
              </span>
            ) : (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-900">
                Valid
              </span>
            )}
          </div>
        );
      },
    },
    {
      header: "Lead",
      accessorKey: "buyer_name",
      size: 160,
      cell: ({ row }) => {
        const name = row.original.buyer_name;
        const mobile = row.original.buyer_mobile;
        if (!name) return <span className="text-slate-400">-</span>;
        return (
          <button
            type="button"
            className="text-left group flex flex-col hover:opacity-80 transition-opacity"
            onClick={() => {
              setSearchTerm(name);
              setPage(1);
            }}
            title={`Filter by ${name}`}
          >
            <span className="font-medium text-primary hover:underline line-clamp-1">
              {name}
            </span>
            {mobile && (
              <span className="text-[11px] text-muted-foreground">
                {mobile}
              </span>
            )}
          </button>
        );
      },
    },
    {
      header: "Property",
      accessorKey: "property_name",
      size: 130,
      cell: ({ row }) => truncateCell(row.original.property_name),
    },
    {
      header: "Categories",
      accessorKey: "category_name",
      size: 150,
      cell: ({ row }) =>
        truncateCell(
          row.original.project_category_name ||
            row.original.quotation_category_name ||
            row.original.category_name
        ),
    },
    {
      header: "Amount (₹)",
      accessorKey: "project_amount",
      size: 100,
      cell: ({ row }) => {
        const val = row.original.project_amount || row.original.quotation_amount;
        return (
          <span className="whitespace-nowrap">
            {val ? `₹${Number(val).toLocaleString("en-IN")}` : "-"}
          </span>
        );
      },
    },
    ...(isOngoingTab || isCompletedTab
      ? [
          {
            header: "Project Start Date",
            accessorKey: "project_start_date",
            size: 110,
            cell: ({ row }) => {
              const val = row.original.project_start_date;
              return val
                ? moment(val).format("DD-MM-YYYY")
                : <span className="text-slate-400">-</span>;
            },
          },
        ]
      : []),
    ...(isCompletedTab
      ? [
          {
            header: "Finish Date",
            accessorKey: "project_finish_work_date",
            size: 110,
            cell: ({ row }) => {
              const val =
                row.original.project_finish_work_date ||
                row.original.quotation_finish_work_date;
              return val
                ? moment(val).format("DD-MM-YYYY")
                : <span className="text-slate-400">-</span>;
            },
          },
        ]
      : []),
    {
      header: "Status",
      accessorKey: "status",
      size: 110,
      cell: ({ row }) => renderStatus(row.original),
    },
    {
      header: "Actions",
      accessorKey: "actions",
      size: 130,
      enableSorting: false,
      cell: ({ row }) => renderActions(row.original),
    },
  ];

  if (isError && !responseData) return <ApiErrorPage onRetry={refetch} />;

  return (
    <div className="px-1">
      <PageHeader
        icon={FolderKanban}
        title="Projects"
        description="Manage active projects and scope of execution"
      />

      <div className="mb-2 overflow-x-auto">
        <Tabs
          value={statusFilter}
          onValueChange={(val) => {
            setStatusFilter(val);
            setPage(1);
          }}
        >
          <TabsList className="h-10 w-max min-w-full justify-start gap-1 bg-muted/60 p-1">
            {STATUS_TABS.map((tab) => (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                className="gap-1.5 px-3 text-xs font-semibold sm:text-sm"
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${tab.dotClass}`}
                />
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      <DataTable
        isLoading={isLoading || isFetching}
        mobileCard={renderMobileCard}
        extraButtonFullWidthOnMobile
        beforeColumns={
          <div className="relative w-full sm:w-[180px]">
            <Select
              key={selectedBuyer || "empty"}
              value={selectedBuyer || undefined}
              onValueChange={handleSelectBuyer}
            >
              <SelectTrigger className="h-9 w-full sm:w-[180px] pr-8 text-xs sm:text-sm">
                <SelectValue
                  placeholder={buyersLoading ? "Loading..." : "Select Buyer"}
                />
              </SelectTrigger>
              <SelectContent className="max-h-60 overflow-y-auto">
                {uniqueBuyers.map((b) => (
                  <SelectItem key={b.id || b.buyer_name} value={b.buyer_name}>
                    {b.buyer_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedBuyer && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleClearBuyer();
                }}
                className="absolute right-7 top-1/2 -translate-y-1/2 p-0.5 text-muted-foreground hover:text-foreground z-10"
                title="Clear selection"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        }
        extraButton={
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {statusFilter === "Completed" && (
              <Select
                value={completedStatusFilter}
                onValueChange={(val) => {
                  setCompletedStatusFilter(val);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-full sm:w-[125px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="complete">Complete</SelectItem>
                  <SelectItem value="cancel">Cancel</SelectItem>
                </SelectContent>
              </Select>
            )}
            <Select
              value={yearFilter}
              onValueChange={(val) => {
                setYearFilter(val);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-full sm:w-[125px]">
                <SelectValue placeholder="All Years" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Years</SelectItem>
                {cyearList.map((c) => (
                  <SelectItem key={c.cyear} value={c.cyear}>
                    {c.cyear}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
        data={projectList}
        columns={columns}
        searchPlaceholder="Search Projects..."
        pageSize={50}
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

      <Dialog open={dateDialogOpen} onOpenChange={setDateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dateField === "start"
                ? "Update Start Date"
                : "Update Finish Work Date"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>
                {dateField === "start" ? "Start Date" : "Finish Work Date"}
              </Label>
              <Input
                type="date"
                value={dateValue}
                onChange={(e) => setDateValue(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDateDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveDate}
              disabled={
                updateStartDateMutation.isPending ||
                updateFinishDateMutation.isPending
              }
            >
              Save Date
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ProjectPaymentDialog
        open={paymentDialogOpen}
        onOpenChange={setPaymentDialogOpen}
        project={paymentProject}
      />
    </div>
  );
};

export default ProjectListPage;
