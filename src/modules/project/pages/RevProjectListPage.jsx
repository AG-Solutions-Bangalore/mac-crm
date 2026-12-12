import React, { useState, useMemo, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  Award,
  CalendarDays,
  Edit,
  FilePlus2,
  FileText,
  FolderKanban,
  History,
  Package,
} from "lucide-react";
import moment from "moment";
import { toast } from "sonner";
import DataTable from "@/components/common/data-table";
import ApiErrorPage from "@/components/api-error/api-error";
import ConfirmDialog from "@/components/common/confirm-dialog";
import PageHeader from "@/components/common/page-header";
import ToggleStatus from "@/components/toogle/status-toogle";
import RevisionHistoryDialog, {
  useRevisionHistory,
} from "@/components/common/revision-history-dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useProjectQuery,
  useRevProjectQuery,
  useRevProjectsQuery,
  useApproveRevProjectMutation,
} from "../hooks/useProject";
import { projectApi } from "../api/projectApi";
import { calculateInstallationProgress } from "../utils/installationProgress";
import { useCyearQuery } from "@/modules/quotation/hooks/useQuotation";

const formatDate = (value) => {
  if (!value) return "-";
  const parsed = moment(value);
  return parsed.isValid() ? parsed.format("DD-MM-YYYY") : value;
};

const formatAmount = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return "₹0.00";
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const STATUS_BADGE_STYLES = {
  ongoing:
    "bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/60",
  complete:
    "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60",
  approved:
    "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60",
  project:
    "bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/60",
};

const RevProjectListPage = () => {
  const { id: parentId } = useParams();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [yearFilter, setYearFilter] = useState("all");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingApproveId, setPendingApproveId] = useState(null);

  const approveMutation = useApproveRevProjectMutation();

  const { data: parentData, refetch: refetchParent } = useProjectQuery(
    parentId,
    Boolean(parentId)
  );
  const parentProject = parentData?.data;
  const parentFinishWorkDate =
    parentProject?.quotation_finish_work_date ??
    parentProject?.project_finish_work_date;
  const parentStatus = String(parentProject?.quotation_status || "").trim();
  const isParentComplete = parentStatus === "Complete";
  const isParentOngoing = parentStatus === "Ongoing";
  const isLocked = Boolean(parentFinishWorkDate) || isParentComplete;

  const { data: cyearData } = useCyearQuery();
  const cyearList = cyearData?.data || [];

  const {
    data: revData,
    isLoading,
    isError,
    refetch,
  } = useRevProjectsQuery(parentId, page, searchTerm, yearFilter, Boolean(parentId));

  // Unfiltered first page query to accurately identify the overall top 1 (newest/latest) revision
  const { data: latestRevData, refetch: refetchLatest } = useRevProjectsQuery(
    parentId,
    1,
    "",
    "all",
    Boolean(parentId)
  );

  const paginated = revData?.data;
  const items = useMemo(() => paginated?.data || [], [paginated]);
  const totalPages = paginated?.last_page || 1;
  const totalRecords = paginated?.total || items.length;
  const pageSize = paginated?.per_page || 10;

  const latestRevId = useMemo(() => {
    const baseItems = latestRevData?.data?.data || items;
    if (!baseItems.length) return null;
    let maxId = -Infinity;
    for (const row of baseItems) {
      const numId = Number(row?.id);
      if (Number.isFinite(numId) && numId > maxId) {
        maxId = numId;
      }
    }
    return Number.isFinite(maxId) ? maxId : null;
  }, [latestRevData, items]);

  const latestRevisionRow = useMemo(() => {
    const revisions = latestRevData?.data?.data || items;
    return (
      revisions.find((item) => Number(item?.id) === latestRevId) ||
      items.find((item) => Number(item?.id) === latestRevId) ||
      null
    );
  }, [latestRevData, items, latestRevId]);
  const shouldFetchLatestRevisionDetails = Boolean(
    latestRevId && !Array.isArray(latestRevisionRow?.subs)
  );
  const {
    data: latestRevisionDetail,
    isError: isLatestRevisionDetailError,
  } = useRevProjectQuery(latestRevId, shouldFetchLatestRevisionDetails);
  const latestRevisionSubs =
    latestRevisionRow?.subs ??
    latestRevisionDetail?.data?.subs ??
    latestRevisionDetail?.subs;
  const latestRevisionProgress = useMemo(
    () => calculateInstallationProgress(latestRevisionSubs),
    [latestRevisionSubs]
  );

  const fetchHistory = useCallback(
    (quotationRefRev) => projectApi.getRevProjectHistory(quotationRefRev),
    []
  );
  const { openHistory, dialogProps } = useRevisionHistory(fetchHistory);

  const handleSearchChange = useCallback((value) => {
    setSearchTerm(value);
    setPage(1);
  }, []);

  const handleYearChange = useCallback((value) => {
    setYearFilter(value);
    setPage(1);
  }, []);

  const handleApprove = useCallback((revId) => {
    setPendingApproveId(revId);
    setConfirmOpen(true);
  }, []);

  const handleConfirmApprove = async () => {
    if (!pendingApproveId) return;
    try {
      const targetItem = items.find(
        (r) => Number(r.id) === Number(pendingApproveId)
      );
      const currentStatus =
        targetItem?.quotation_status === "Pending" && isParentOngoing
          ? "Ongoing"
          : targetItem?.quotation_status || (isParentOngoing ? "Ongoing" : "Pending");

      const nextLatestStatus =
        currentStatus === "Ongoing" ? "Complete" : "Ongoing";

      let res = null;
      if (nextLatestStatus !== "Complete") {
        res = await approveMutation.mutateAsync(pendingApproveId);
        if (res?.code && res.code !== 200 && res.code !== 201) {
          toast.error(res?.message || "Failed to approve revised project");
          return;
        }
      }

      const oldRevisionsToCancel = items.filter(
        (r) =>
          Number(r.id) !== Number(pendingApproveId) &&
          r.quotation_status !== "Cancel"
      );

      await Promise.all([
        projectApi.updateRevProjectStatus(pendingApproveId, nextLatestStatus),
        ...(parentId
          ? [projectApi.updateProjectStatus(parentId, nextLatestStatus)]
          : []),
        ...oldRevisionsToCancel.map((oldRev) =>
          projectApi.updateRevProjectStatus(oldRev.id, "Cancel")
        ),
      ]);

      toast.success(
        res?.message || `Revised project approved (${nextLatestStatus})!`
      );
      await Promise.all([refetch(), refetchParent(), refetchLatest()]);
    } catch (error) {
      toast.error(error?.response?.data?.message || error.message || "Failed to approve revised project");
    } finally {
      setPendingApproveId(null);
    }
  };

  const columns = useMemo(
    () => [
      {
        id: "sl_no",
        header: "Sl No",
        cell: ({ row }) => (
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {row.index + 1 + (page - 1) * pageSize}
          </span>
        ),
      },
      {
        accessorKey: "quotation_ref_rev",
        header: "Rev Ref",
        cell: ({ row }) => {
          const isTopLatest =
            latestRevId !== null && Number(row.original.id) === latestRevId;
          return (
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-xs text-foreground">
                  {row.original.quotation_ref_rev || "-"}
                </span>
                {isTopLatest && (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-primary/10 text-primary">
                    Latest
                  </span>
                )}
              </div>
              {row.original.quotation_ref && (
                <span className="text-[11px] text-muted-foreground">
                  Base: {row.original.quotation_ref}
                </span>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "quotation_date_rev",
        header: "Rev Date",
        cell: ({ row }) => (
          <div className="flex flex-col text-xs">
            <span className="font-medium text-foreground">
              {formatDate(row.original.quotation_date_rev || row.original.quotation_date)}
            </span>
            {row.original.project_start_date && (
              <span className="text-[11px] text-muted-foreground">
                Start: {formatDate(row.original.project_start_date)}
              </span>
            )}
          </div>
        ),
      },
      {
        accessorKey: "buyer_name",
        header: "Buyer / Property",
        cell: ({ row }) => (
          <div className="flex flex-col max-w-[200px]">
            <span className="font-medium text-xs text-foreground truncate">
              {row.original.buyer_name || "-"}
            </span>
            {row.original.property_name && (
              <span className="text-[11px] text-muted-foreground truncate">
                {row.original.property_name}
              </span>
            )}
          </div>
        ),
      },
      {
        accessorKey: "quotation_service_name",
        header: "Service",
        cell: ({ row }) => (
          <div className="flex flex-col max-w-[180px]">
            <span className="text-xs text-foreground truncate">
              {row.original.quotation_service_name || "-"}
            </span>
            {row.original.quotation_category_name && (
              <span className="text-[11px] text-muted-foreground truncate">
                {row.original.quotation_category_name}
              </span>
            )}
          </div>
        ),
      },
      {
        accessorKey: "quotation_amount",
        header: "Amount",
        cell: ({ row }) => (
          <span className="font-semibold text-xs text-foreground tabular-nums">
            {formatAmount(row.original.quotation_amount)}
          </span>
        ),
      },
      {
        accessorKey: "quotation_status",
        header: "Status",
        cell: ({ row }) => {
          const rawStatus = row.original.quotation_status || "Pending";
          const status =
            rawStatus === "Pending" && isParentComplete
              ? "Complete"
              : rawStatus === "Pending" && isParentOngoing
                ? "Ongoing"
                : rawStatus;

          if (status === "Complete" || isLocked) {
            return (
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-xs font-semibold ${
                  status === "Complete"
                    ? STATUS_BADGE_STYLES.complete
                    : "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
                }`}
              >
                {status}
              </span>
            );
          }

          const isTopLatest =
            latestRevId !== null && Number(row.original.id) === latestRevId;
          const activeStatus = isParentOngoing ? "Ongoing" : "Pending";

          return (
            <ToggleStatus
              initialStatus={status}
              apiUrl={`/rev-projects/${row.original.id}/status`}
              payloadKey="quotation_status"
              activeValue={activeStatus}
              inactiveValue="Cancel"
              method="PATCH"
              onSuccess={async (nextStatus) => {
                if (isTopLatest && parentId) {
                  const targetParentStatus =
                    nextStatus ||
                    (status === "Cancel" ? activeStatus : "Cancel");
                  await projectApi.updateProjectStatus(
                    parentId,
                    targetParentStatus
                  );
                }
                await Promise.all([refetch(), refetchParent(), refetchLatest()]);
              }}
            />
          );
        },
      },
      {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => {
          const item = row.original;
          const isTopLatest =
            latestRevId !== null && Number(item.id) === latestRevId;
          const isRowComplete = item.quotation_status === "Complete";
          const canModifyRevision =
            !isLocked && isTopLatest && !isRowComplete;

          return (
            <div className="flex flex-nowrap items-center gap-1">
              {canModifyRevision && (
                <>
                  <Button
                    size="icon"
                    variant="outline"
                    className="h-8 w-8 text-primary hover:text-primary"
                    onClick={() =>
                      navigate(
                        `/project-list/revised/${parentId}/create?fromRev=${item.id}`
                      )
                    }
                    title="Add Revised Project"
                    aria-label="Add Revised Project"
                  >
                    <FilePlus2 className="h-4 w-4 shrink-0" />
                  </Button>
                  <Button
                    size="icon"
                    variant="outline"
                    className="h-8 w-8"
                    onClick={() =>
                      navigate(
                        `/project-list/revised/${parentId}/edit/${item.id}`
                      )
                    }
                    title="Edit Revised Project"
                    aria-label="Edit Revised Project"
                  >
                    <Edit className="h-4 w-4 shrink-0" />
                  </Button>
                </>
              )}

              <Button
                size="sm"
                variant="outline"
                className="h-8 gap-1.5 px-2.5 text-xs"
                onClick={() =>
                  navigate(
                    `/project-list/revised/${parentId}/product-summary/${item.id}`
                  )
                }
                title="Product Summary"
              >
                <Package className="h-3.5 w-3.5 shrink-0" />

              </Button>

              <Button
                size="icon"
                variant="outline"
                className="h-8 w-8"
                onClick={() =>
                  navigate(`/quotation-report/${item.id}?type=rev-project`)
                }
                title="View Report"
                aria-label="View Report"
              >
                <FileText className="h-4 w-4 shrink-0" />
              </Button>

              <Button
                size="icon"
                variant="outline"
                className="h-8 w-8"
                onClick={() => openHistory(item)}
                title="Revision History"
                aria-label="Revision History"
              >
                <History className="h-4 w-4 shrink-0" />
              </Button>

              {canModifyRevision &&
                item.quotation_status !== "Approved" &&
                item.quotation_status !== "Cancel" &&
                item.quotation_status !== "Cancelled" && (
                <Button
                  size="icon"
                  variant="outline"
                  className="h-8 w-8 text-green-600 hover:text-green-700 hover:bg-green-50"
                  onClick={() => handleApprove(item.id)}
                  disabled={approveMutation.isPending}
                  title={
                    (item.quotation_status === "Pending" && isParentOngoing) ||
                    item.quotation_status === "Ongoing"
                      ? "Complete"
                      : "Ongoing"
                  }
                  aria-label={
                    (item.quotation_status === "Pending" && isParentOngoing) ||
                    item.quotation_status === "Ongoing"
                      ? "Complete"
                      : "Ongoing"
                  }
                >
                  <Award className="h-4 w-4 shrink-0" />
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [
      approveMutation.isPending,
      handleApprove,
      isLocked,
      isParentComplete,
      isParentOngoing,
      latestRevId,
      navigate,
      openHistory,
      page,
      pageSize,
      parentId,
      refetch,
    ]
  );

  if (isError) {
    return (
      <ApiErrorPage
        onRetry={refetch}
        message="Unable to load revised projects."
      />
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        icon={FolderKanban}
        title="Revised Projects"
        description={
          parentProject
            ? `${parentProject.quotation_ref || ""} ${parentProject.buyer_name ? `• ${parentProject.buyer_name}` : ""
              }`.trim()
            : "Manage project revisions (only latest revision can be edited or revised)"
        }
        rightContent={
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate("/project-list")}
            className="gap-1.5"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Projects
          </Button>
        }
      />

      {isLocked && (
        <div className="bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 p-4 rounded-xl flex items-center gap-3">
          <CalendarDays className="h-5 w-5 text-amber-600 dark:text-amber-500 shrink-0" />
          <div>
            <p className="font-semibold text-sm">
              {isParentComplete
                ? "Parent Project Completed — View Only"
                : "Parent Project Finalized — View Only"}
            </p>
            <p className="text-xs opacity-90">
              {isParentComplete
                ? "This project is marked as Complete. Revisions cannot be added, edited, or toggled."
                : "The parent project has a finish work date. Revisions cannot be added, edited, or toggled."}
            </p>
          </div>
        </div>
      )}

      {latestRevisionProgress && (
        <section
          aria-label="Latest revision installation progress"
          className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-2 motion-safe:duration-300 rounded-xl border border-border bg-card px-4 py-3"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-foreground">
                Latest revision installation
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Installed items contribute up to 30% of total project progress.
              </p>
            </div>
            <div className="w-full sm:max-w-sm">
              <div className="mb-1.5 flex items-center justify-between gap-4 text-xs">
                <span className="text-muted-foreground">
                  {latestRevisionProgress.installed} of {latestRevisionProgress.total} installed
                </span>
                <span className="font-semibold tabular-nums text-foreground">
                  {latestRevisionProgress.percentage}%
                </span>
              </div>
              <div
                aria-label="Installation progress"
                aria-valuemax={100}
                aria-valuemin={0}
                aria-valuenow={latestRevisionProgress.percentage}
                aria-valuetext={`${latestRevisionProgress.percentage}%; ${latestRevisionProgress.installed} of ${latestRevisionProgress.total} items installed`}
                className="h-2 w-full overflow-hidden rounded-full bg-primary/20"
                role="progressbar"
              >
                <motion.div
                  animate={{
                    scaleX: latestRevisionProgress.percentage / 100,
                  }}
                  className="h-full w-full origin-left rounded-full bg-primary"
                  initial={prefersReducedMotion ? false : { scaleX: 0 }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : {
                          duration: 0.8,
                          ease: [0.16, 1, 0.3, 1],
                          delay: 0.1,
                        }
                  }
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {latestRevId && isLatestRevisionDetailError && (
        <p className="text-sm text-destructive" role="status">
          Could not load installation progress for the latest revision.
        </p>
      )}

      <DataTable
        data={items}
        columns={columns}
        pageSize={pageSize}
        searchPlaceholder="Search revised projects..."
        backendPagination
        page={page}
        totalPages={totalPages}
        totalRecords={totalRecords}
        onPageChange={setPage}
        searchValue={searchTerm}
        onSearchChange={handleSearchChange}
        isLoading={isLoading}
        addButton={
          !isLocked && !isLoading && items.length === 0
            ? {
              label: "Add Revised Project",
              to: `/project-list/revised/${parentId}/create`,
            }
            : undefined
        }
        extraButton={
          <Select value={yearFilter} onValueChange={handleYearChange}>
            <SelectTrigger className="h-9 w-[130px] text-xs">
              <SelectValue placeholder="All Years" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Years</SelectItem>
              {cyearList.map((yr) => {
                const val = typeof yr === "object" ? (yr.cyear ?? yr.year) : yr;
                return (
                  <SelectItem key={val} value={String(val)}>
                    {val}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        }
      />

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmApprove}
        {...(() => {
          const pendingApproveItem = items.find(
            (r) => Number(r.id) === Number(pendingApproveId)
          );
          const isConfirmComplete =
            (pendingApproveItem?.quotation_status === "Pending" &&
              isParentOngoing) ||
            pendingApproveItem?.quotation_status === "Ongoing";
          return {
            title: isConfirmComplete ? "Mark as Complete" : "Mark as Ongoing",
            description: isConfirmComplete
              ? "Are you sure you want to mark this revised project as Complete?"
              : "Are you sure you want to mark this revised project as Ongoing?",
            confirmText: isConfirmComplete ? "Complete" : "Ongoing",
          };
        })()}
      />

      <RevisionHistoryDialog {...dialogProps} />
    </div>
  );
};

export default RevProjectListPage;
