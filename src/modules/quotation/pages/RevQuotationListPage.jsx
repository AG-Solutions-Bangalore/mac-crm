import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { usePersistedPage } from "@/hooks/usePersistedPage";
import { usePersistedSearch } from "@/hooks/usePersistedSearch";
import {
  Edit,
  ArrowLeft,
  CheckCircle2,
  Award,
  FileText,
  CalendarDays,
  Trash2,
  FilePlus2,
  History,
  FolderKanban,
} from "lucide-react";
import DataTable from "@/components/common/data-table";
import LoadingBar from "@/components/loader/loading-bar";
import ApiErrorPage from "@/components/api-error/api-error";
import ToggleStatus from "@/components/toogle/status-toogle";
import RevisionHistoryDialog, {
  useRevisionHistory,
} from "@/components/common/revision-history-dialog";
import { Button } from "@/components/ui/button";
import PageHeader from "@/components/common/page-header";
import ConfirmDialog from "@/components/common/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { quotationApi } from "../api/quotationApi";
import { projectApi } from "../../project/api/projectApi";
import PaymentFields, {
  createInitialPaymentForm,
  validatePaymentForm,
} from "@/modules/payment/components/PaymentFields";
import { useQueryClient } from "@tanstack/react-query";
import {
  useRevQuotationsQuery,
  useApproveRevQuotationMutation,
  useDeleteRevQuotationMutation,
  useUpdateQuotationStatusMutation,
  useQuotationQuery,
  useCyearQuery,
} from "../hooks/useQuotation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import moment from "moment";
import { toast } from "sonner";
import { isQuotationOwnedByUser } from "@/utils/permissions";

const RevQuotationListPage = () => {
  const { id: parentId } = useParams();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const isRestrictedUser = Number(user?.user_type) === 4;
  const [page, setPage] = usePersistedPage();
  const [searchTerm, setSearchTerm] = usePersistedSearch();
  const [yearFilter, setYearFilter] = useState("all");
  const { data: cyearData } = useCyearQuery();
  const cyearList = cyearData?.data || [];
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingApproveId, setPendingApproveId] = useState(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [convertDialogOpen, setConvertDialogOpen] = useState(false);
  const [convertingRev, setConvertingRev] = useState(null);
  const [convertPaymentForm, setConvertPaymentForm] = useState(
    createInitialPaymentForm
  );
  const [convertPaymentErrors, setConvertPaymentErrors] = useState({});
  const [isConverting, setIsConverting] = useState(false);
  const queryClient = useQueryClient();
  const { openHistory: handleOpenHistory, dialogProps: historyDialogProps } =
    useRevisionHistory(quotationApi.getRevQuotationHistory);

  const {
    data: responseData,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useRevQuotationsQuery(parentId, page, searchTerm, yearFilter);
  const {
    data: parentQuotationData,
    isLoading: isParentLoading,
    isError: isParentError,
  } = useQuotationQuery(parentId);
  const approveMutation = useApproveRevQuotationMutation();
  const deleteMutation = useDeleteRevQuotationMutation();
  const updateStatusMutation = useUpdateQuotationStatusMutation();

  const paginationData = responseData?.data;
  const rawRevQuotationList = paginationData?.data || [];
  const revQuotationList =
    yearFilter && yearFilter !== "all"
      ? rawRevQuotationList.filter(
          (item) =>
            String(item.year || "").trim() === String(yearFilter).trim(),
        )
      : rawRevQuotationList;
  const parentFinishWorkDate =
    parentQuotationData?.data?.quotation_finish_work_date;
  const parentStatus = parentQuotationData?.data?.quotation_status;

  useEffect(() => {
    if (!isRestrictedUser || !parentQuotationData?.data) return;
    if (!isQuotationOwnedByUser(parentQuotationData.data, user)) {
      toast.error("You can only view your own quotations");
      navigate("/quotation-list", { replace: true });
    }
  }, [isRestrictedUser, parentQuotationData, user, navigate]);
  // After parent is Approved/Project -> revised list becomes view-only.
  // User can check (view list + reports) but cannot add / edit / approve.
  const isParentApprovedLocked =
    parentStatus === "Approved" || parentStatus === "Project";
  const isLocked = Boolean(parentFinishWorkDate) || isParentApprovedLocked;
  // Only the newest revision (highest id) is editable / approvable. Older
  // revisions stay visible for reference and reports but cannot be changed.
  const latestRevId = revQuotationList.reduce((latestId, rev) => {
    const id = Number(rev.id);
    if (Number.isNaN(id)) return latestId;
    return latestId === null || id > latestId ? id : latestId;
  }, null);

  const handleApprove = (revId) => {
    setPendingApproveId(revId);
    setConfirmOpen(true);
  };

  const handleOpenConvertDialog = (rev) => {
    setConvertingRev(rev);
    setConvertPaymentForm(createInitialPaymentForm());
    setConvertPaymentErrors({});
    setConvertDialogOpen(true);
  };

  const handleConvertPaymentFieldChange = (field, value) => {
    setConvertPaymentForm((prev) => ({ ...prev, [field]: value }));
    if (convertPaymentErrors[field]) {
      setConvertPaymentErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleConfirmConvert = async () => {
    if (!convertingRev) return;
    const errors = validatePaymentForm(convertPaymentForm);
    if (Object.keys(errors).length > 0) {
      setConvertPaymentErrors(errors);
      return;
    }

    setIsConverting(true);
    try {
      let fullQuote = convertingRev;
      try {
        const fullRevRes = await quotationApi.getRevQuotationById(convertingRev.id);
        if (fullRevRes?.data) fullQuote = fullRevRes.data;
      } catch (err) {
        console.warn("Could not fetch full revised quotation details, using row data:", err);
      }

      const subs = (fullQuote.subs || []).map((item, idx) => ({
        project_sub_sort: item.quotation_sub_sort ?? idx + 1,
        project_sub_service_id: item.quotation_sub_service_id,
        project_sub_floor_id: item.quotation_sub_floor_id,
        project_sub_area_id: item.quotation_sub_area_id,
        project_sub_product_id: item.quotation_sub_product_id,
        project_sub_price: Number(item.quotation_sub_price) || 0,
        project_sub_quantity: Number(item.quotation_sub_quantity) || 1,
        project_sub_amount: Number(item.quotation_sub_amount) || 0,
        project_sub_status: item.quotation_sub_status || "Pending",
        project_sub_notes: item.quotation_sub_notes || "",
        quotation_sub_sort: item.quotation_sub_sort ?? idx + 1,
        quotation_sub_service_id: item.quotation_sub_service_id,
        quotation_sub_floor_id: item.quotation_sub_floor_id,
        quotation_sub_area_id: item.quotation_sub_area_id,
        quotation_sub_product_id: item.quotation_sub_product_id,
        quotation_sub_price: Number(item.quotation_sub_price) || 0,
        quotation_sub_quantity: Number(item.quotation_sub_quantity) || 1,
        quotation_sub_amount: Number(item.quotation_sub_amount) || 0,
        quotation_sub_status: item.quotation_sub_status || "Pending",
        quotation_sub_notes: item.quotation_sub_notes || "",
      }));

      const projectPayload = {
        project_date: fullQuote.quotation_date || new Date().toISOString().split("T")[0],
        price_validity_date: fullQuote.quotation_validity_date || "",
        project_buyer_id: Number(fullQuote.quotation_buyer_id),
        project_property_id: Number(fullQuote.quotation_property_id),
        project_category_id: fullQuote.quotation_category_id || "",
        project_service_id: fullQuote.quotation_service_id || "",
        project_remarks: fullQuote.quotation_remarks || "",
        project_status: "Project",
        quotation_prepared_id: fullQuote.quotation_prepared_id ? Number(fullQuote.quotation_prepared_id) : null,
        quotation_booing_confirmation: fullQuote.quotation_booing_confirmation ?? fullQuote.quotation_booking_confirmation ?? 30,
        quotation_hardware: fullQuote.quotation_hardware ?? 60,
        quotation_installation: fullQuote.quotation_installation ?? 10,
        project_booing_confirmation: fullQuote.quotation_booing_confirmation ?? fullQuote.quotation_booking_confirmation ?? 30,
        project_hardware: fullQuote.quotation_hardware ?? 60,
        project_installation: fullQuote.quotation_installation ?? 10,
        quotation_consultancy_design: Number(fullQuote.quotation_consultancy_design) || 0,
        quotation_installation_amount: Number(fullQuote.quotation_installation_amount) || 0,
        quotation_discount_amount: Number(fullQuote.quotation_discount_amount) || 0,
        project_consultancy_design: Number(fullQuote.quotation_consultancy_design) || 0,
        project_installation_amount: Number(fullQuote.quotation_installation_amount) || 0,
        project_discount_amount: Number(fullQuote.quotation_discount_amount) || 0,
        quotation_date: fullQuote.quotation_date || new Date().toISOString().split("T")[0],
        quotation_validity_date: fullQuote.quotation_validity_date || "",
        quotation_buyer_id: Number(fullQuote.quotation_buyer_id),
        quotation_property_id: Number(fullQuote.quotation_property_id),
        quotation_category_id: fullQuote.quotation_category_id || "",
        quotation_service_id: fullQuote.quotation_service_id || "",
        quotation_remarks: fullQuote.quotation_remarks || "",
        quotation_status: "Project",
        buyer_id: Number(fullQuote.quotation_buyer_id),
        property_id: Number(fullQuote.quotation_property_id),
        category_id: fullQuote.quotation_category_id || "",
        service_id: fullQuote.quotation_service_id || "",
        status: "Project",
        subs,
        payment_date: convertPaymentForm.payment_date,
        payment_type: convertPaymentForm.payment_type,
        payment_amount: Number(convertPaymentForm.payment_amount),
        payment_reference: String(convertPaymentForm.payment_reference || "").trim(),
        payment_remarks: String(convertPaymentForm.payment_remarks || "").trim(),
      };

      await projectApi.createProject(projectPayload);

      await updateStatusMutation.mutateAsync({
        id: parentId,
        status: "Project",
      });

      queryClient.invalidateQueries({ queryKey: ["projects"] });
      queryClient.invalidateQueries({ queryKey: ["quotations"] });
      queryClient.invalidateQueries({ queryKey: ["payments"] });

      setConvertDialogOpen(false);
      setConvertingRev(null);
      setConvertPaymentForm(createInitialPaymentForm());
      setConvertPaymentErrors({});
      toast.success("Revised quotation converted to Project successfully");
      refetch();
    } catch (error) {
      toast.error(error?.response?.data?.message || error.message || "Failed to convert to Project");
    } finally {
      setIsConverting(false);
    }
  };

  const handleConfirmApprove = async () => {
    if (!pendingApproveId) return;
    const approvedRow = revQuotationList.find(
      (r) => Number(r.id) === Number(pendingApproveId)
    );
    try {
      await approveMutation.mutateAsync(pendingApproveId);
      toast.success("Revised quotation approved successfully!");
      refetch();
      if (approvedRow) {
        handleOpenConvertDialog(approvedRow);
      }
    } catch (error) {
      toast.error(error.message || "Failed to approve revised quotation");
    } finally {
      setPendingApproveId(null);
    }
  };

  const handleDelete = (revId) => {
    setPendingDeleteId(revId);
    setDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteId) return;
    try {
      await deleteMutation.mutateAsync(pendingDeleteId);
      toast.success("Revised quotation deleted successfully!");
      refetch();
    } catch (error) {
      toast.error(error.message || "Failed to delete revised quotation");
    } finally {
      setPendingDeleteId(null);
    }
  };

  const columns = [
    {
      header: "Sl No",
      id: "sl_no",
      cell: ({ row }) => row.index + 1,
    },
    {
      header: "Rev Date",
      accessorKey: "quotation_date_rev",
      cell: ({ row }) => {
        const d = row.original.quotation_date_rev;
        const refRev = row.original.quotation_ref_rev;
        return (
          <div className="flex flex-col whitespace-nowrap">
            <span>{d ? moment(d).format("DD-MM-YYYY") : "-"}</span>
            {refRev && (
              <span className="text-[11px] text-muted-foreground font-medium">
                {refRev}
              </span>
            )}
          </div>
        );
      },
    },
    {
      header: "Lead",
      accessorKey: "buyer_name",
    },
    {
      header: "Services",
      accessorKey: "quotation_service_name",
      cell: ({ row }) => {
        const val =
          row.original.quotation_service_name ||
          row.original.quotation_category_name;
        if (!val) return <span className="text-slate-400">-</span>;
        return (
          <span className="block max-w-[220px] whitespace-normal break-words text-[11px] leading-tight">
            {val}
          </span>
        );
      },
    },
    {
      header: "Amount (₹)",
      accessorKey: "quotation_amount",
      cell: ({ row }) => {
        const val = row.original.quotation_amount;
        return val ? `₹${Number(val).toLocaleString("en-IN")}` : "-";
      },
    },

    {
      header: "Status",
      accessorKey: "quotation_status",
      cell: ({ row }) => {
        const status = row.original.quotation_status;
        if (status === "Approved") {
          return <span className="pill pill-approved">Approved</span>;
        }
        if (status === "Project") {
          return <span className="pill pill-in_progress">Project</span>;
        }
        if (parentFinishWorkDate) {
          return (
            <span
              className={`text-xs font-bold ${status === "Pending" ? "text-amber-500" : "text-red-500"}`}
            >
              {status}
            </span>
          );
        }
        if (isLocked) {
          if (status === "Pending") {
            return (
              <span className="text-xs font-bold text-amber-500">{status}</span>
            );
          }
          if (status === "Cancel" || status === "Cancelled") {
            return (
              <span className="text-xs font-bold text-red-500">{status}</span>
            );
          }
          return (
            <span className="text-xs font-bold text-slate-500">{status}</span>
          );
        }
        return (
          <ToggleStatus
            initialStatus={status}
            apiUrl={`/rev-quotations/${row.original.id}/status`}
            payloadKey="quotation_status"
            activeValue="Pending"
            inactiveValue="Cancel"
            onSuccess={refetch}
            method="patch"
          />
        );
      },
    },
    {
      header: "Actions",
      accessorKey: "actions",
      enableSorting: false,
      cell: ({ row }) => {
        const isLatestRevision = Number(row.original.id) === latestRevId;
        return (
          <div className="flex gap-2">
            {!isLocked && (
              <Button
                size="icon"
                variant="outline"
                className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                onClick={() =>
                  navigate(
                    `/quotation-list/revised/${parentId}/create?fromRev=${row.original.id}`,
                  )
                }
                title="Add Revised Quotation"
                aria-label="Add Revised Quotation"
              >
                <FilePlus2 className="h-4 w-4" />
              </Button>
            )}

            {!isLocked && (
              <Button
                size="icon"
                variant="outline"
                onClick={() =>
                  navigate(
                    `/quotation-list/revised/${parentId}/edit/${row.original.id}`,
                  )
                }
                title="Edit Revised Quotation"
                aria-label="Edit Revised Quotation"
              >
                <Edit className="h-4 w-4" />
              </Button>
            )}

            <Button
              size="icon"
              variant="outline"
              className="text-slate-600 hover:text-slate-800"
              onClick={() =>
                navigate(`/quotation-report/${row.original.id}?type=rev`)
              }
              title="View Report"
              aria-label="View Report"
            >
              <FileText className="h-4 w-4" />
            </Button>

            <Button
              size="icon"
              variant="outline"
              className="text-amber-600 hover:text-amber-700 hover:bg-amber-50"
              onClick={() => handleOpenHistory(row.original)}
              title="View History"
              aria-label="View History"
            >
              <History className="h-4 w-4" />
            </Button>

            {!isLocked && !isLatestRevision && (
              <Button
                size="icon"
                variant="outline"
                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                onClick={() => handleDelete(row.original.id)}
                disabled={deleteMutation.isPending}
                title="Delete Revised Quotation"
                aria-label="Delete Revised Quotation"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}

            {!isLocked &&
              !revQuotationList.some(
                (q) => q.quotation_status === "Approved",
              ) &&
              row.original.quotation_status !== "Approved" && (
                <Button
                  size="icon"
                  variant="outline"
                  className="text-green-600 hover:text-green-700 hover:bg-green-50"
                  onClick={() => handleApprove(row.original.id)}
                  disabled={approveMutation.isPending}
                  title="Approve & Finalize"
                  aria-label="Approve & Finalize"
                >
                  <Award className="h-4 w-4" />
                </Button>
              )}

            {parentStatus !== "Project" &&
              row.original.quotation_status === "Approved" && (
                <Button
                  size="icon"
                  variant="outline"
                  className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                  onClick={() => handleOpenConvertDialog(row.original)}
                  title="Convert to Project"
                  aria-label="Convert to Project"
                >
                  <FolderKanban className="h-4 w-4" />
                </Button>
              )}
          </div>
        );
      },
    },
  ];

  if ((isLoading && !responseData) || (isParentLoading && !parentQuotationData))
    return <LoadingBar />;
  if ((isError && !responseData) || (isParentError && !parentQuotationData))
    return <ApiErrorPage onRetry={refetch} />;

  return (
    <div className="px-5">
      <PageHeader
        icon={CheckCircle2}
        title="Revised Quotations"
        description={`Manage revisions for Parent Quotation #${parentId}`}
        rightContent={
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => navigate("/quotation-list")}
            >
              <ArrowLeft className="w-4 h-4 mr-2" /> Parent Quotations
            </Button>
          </div>
        }
      />

      {parentFinishWorkDate && (
        <div className="mb-4 bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 p-4 rounded-xl flex items-center gap-3">
          <CalendarDays className="h-5 w-5 text-amber-600 dark:text-amber-500" />
          <div>
            <p className="font-semibold text-sm">Parent Quotation Finalized</p>
            <p className="text-xs opacity-90">
              The parent quotation has a finish work date. Revisions cannot be
              added, edited, or approved.
            </p>
          </div>
        </div>
      )}

      {!parentFinishWorkDate && isParentApprovedLocked && (
        <div className="mb-4 bg-slate-500/10 border border-slate-500/20 text-slate-700 dark:text-slate-300 p-4 rounded-xl flex items-center gap-3">
          <CheckCircle2 className="h-5 w-5 text-slate-500" />
          <div>
            <p className="font-semibold text-sm">
              Parent Quotation Approved — View Only
            </p>
            <p className="text-xs opacity-90">
              This quotation is approved. You can check revised quotations and
              reports, but cannot add, edit, or approve revisions.
            </p>
          </div>
        </div>
      )}

      <DataTable
        isLoading={isLoading || isFetching}
        extraButton={
          <div className="flex flex-wrap items-center gap-2">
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
        data={revQuotationList}
        columns={columns}
        searchPlaceholder="Search Revisions..."
        pageSize={50}
        searchValue={searchTerm}
        onSearchChange={(val) => {
          setSearchTerm(val);
          setPage(1);
        }}
        addButton={
          !isLocked && revQuotationList.length === 0
            ? {
                onClick: () =>
                  navigate(`/quotation-list/revised/${parentId}/create`),
                label: "Add Revised Quotation",
              }
            : undefined
        }
        backendPagination={true}
        page={paginationData?.current_page || 1}
        totalPages={paginationData?.last_page || 1}
        totalRecords={paginationData?.total || 0}
        onPageChange={setPage}
      />
      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmApprove}
        title="Approve Revised Quotation"
        description="Are you sure you want to approve this revised quotation? This will finalize the revised terms."
        confirmText="Approve"
      />
      <ConfirmDialog
        isOpen={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Revised Quotation"
        description="Are you sure you want to delete this revised quotation? This action cannot be undone."
        confirmText="Delete"
      />
      <Dialog
        open={convertDialogOpen}
        onOpenChange={(open) => {
          if (!open && !isConverting) {
            setConvertDialogOpen(false);
            setConvertingRev(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>Convert to Project</DialogTitle>
          </DialogHeader>
          <div className="py-2">
            <PaymentFields
              form={convertPaymentForm}
              errors={convertPaymentErrors}
              onChange={handleConvertPaymentFieldChange}
              disabled={isConverting}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setConvertDialogOpen(false);
                setConvertingRev(null);
              }}
              disabled={isConverting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleConfirmConvert}
              disabled={isConverting}
            >
              {isConverting ? "Converting..." : "Convert to Project"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <RevisionHistoryDialog
        {...historyDialogProps}
        title="Revised Quotation History"
      />
    </div>
  );
};

export default RevQuotationListPage;
