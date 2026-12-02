import React, { useMemo, useState } from "react";
import moment from "moment";
import { toast } from "sonner";
import { Edit, IndianRupee, Trash2 } from "lucide-react";
import DataTable from "@/components/common/data-table";
import PageHeader from "@/components/common/page-header";
import ApiErrorPage from "@/components/api-error/api-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { usePersistedPage } from "@/hooks/usePersistedPage";
import { usePersistedSearch } from "@/hooks/usePersistedSearch";
import { extractPaymentList, paymentApi } from "../api/paymentApi";
import {
  useDeletePaymentMutation,
  usePaymentsQuery,
  useUpdatePaymentMutation,
} from "../hooks/usePayment";
import PaymentFields, {
  PAYMENT_TYPE_OPTIONS,
  buildPaymentPayload,
  createInitialPaymentForm,
  validatePaymentForm,
} from "../components/PaymentFields";

const PAGE_SIZE = 50;

const matchesSearch = (item, term) => {
  const q = String(term || "").trim().toLowerCase();
  if (!q) return true;
  return [
    item.quotation_ref,
    item.buyer_name,
    item.payment_type,
    item.payment_reference,
    item.payment_amount,
    item.payment_date,
    item.payment_remarks,
    item.id,
  ].some((value) => String(value ?? "").toLowerCase().includes(q));
};

const formatDate = (value) =>
  value ? moment(value).format("DD-MM-YYYY") : "—";

const PaymentListPage = () => {
  const [page, setPage] = usePersistedPage();
  const [searchTerm, setSearchTerm] = usePersistedSearch();
  const [typeFilter, setTypeFilter] = useState("all");

  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingPaymentId, setEditingPaymentId] = useState(null);
  const [loadingEditId, setLoadingEditId] = useState(null);
  const [quotationRef, setQuotationRef] = useState("");
  const [form, setForm] = useState(() => createInitialPaymentForm());
  const [errors, setErrors] = useState({});

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [pendingDeletePayment, setPendingDeletePayment] = useState(null);

  const {
    data: responseData,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = usePaymentsQuery({});

  const updateMutation = useUpdatePaymentMutation();
  const deleteMutation = useDeletePaymentMutation();

  const rawPayments = useMemo(
    () => extractPaymentList(responseData),
    [responseData]
  );

  const filteredPayments = useMemo(() => {
    const normalizedType = String(typeFilter || "").trim().toLowerCase();
    return rawPayments.filter((item) => {
      if (normalizedType && normalizedType !== "all") {
        if (String(item.payment_type || "").trim().toLowerCase() !== normalizedType) {
          return false;
        }
      }
      return matchesSearch(item, searchTerm);
    });
  }, [rawPayments, typeFilter, searchTerm]);

  const total = filteredPayments.length;
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(Math.max(1, page), lastPage);
  const paginatedPayments = useMemo(
    () =>
      filteredPayments.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE
      ),
    [filteredPayments, currentPage]
  );

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleOpenEdit = async (payment) => {
    setLoadingEditId(payment.id);
    try {
      let detail = payment;
      try {
        const res = await paymentApi.getPaymentById(payment.id);
        detail = res?.data?.data || res?.data || res || payment;
      } catch {
        // Fallback to row data if getPaymentById fails
      }
      setEditingPaymentId(payment.id);
      setQuotationRef(detail.quotation_ref || "");
      setForm(
        createInitialPaymentForm({
          payment_date: detail.payment_date
            ? String(detail.payment_date).split("T")[0]
            : new Date().toISOString().split("T")[0],
          payment_type: detail.payment_type || "",
          payment_amount:
            detail.payment_amount !== undefined && detail.payment_amount !== null
              ? String(detail.payment_amount)
              : "",
          payment_reference: detail.payment_reference || "",
          payment_remarks: detail.payment_remarks || "",
        })
      );
      setErrors({});
      setEditDialogOpen(true);
    } finally {
      setLoadingEditId(null);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingPaymentId) return;

    const validationErrors = validatePaymentForm(form);
    if (!String(quotationRef || "").trim()) {
      validationErrors.quotation_ref = "Quotation ref is required";
    }
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const payload = buildPaymentPayload(form, quotationRef.trim());
    try {
      await updateMutation.mutateAsync({
        id: editingPaymentId,
        data: payload,
      });
      toast.success("Payment updated successfully");
      setEditDialogOpen(false);
      setEditingPaymentId(null);
      refetch();
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
          error.message ||
          "Failed to update payment"
      );
    }
  };

  const handleRequestDelete = (payment) => {
    setPendingDeletePayment(payment);
    setDeleteDialogOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeletePayment) return;
    try {
      await deleteMutation.mutateAsync(pendingDeletePayment.id);
      toast.success("Payment deleted successfully");
      setDeleteDialogOpen(false);
      setPendingDeletePayment(null);
      refetch();
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
          error.message ||
          "Failed to delete payment"
      );
    }
  };

  const renderActions = (p) => (
    <div className="flex flex-nowrap items-center gap-1">
      <Button
        size="icon"
        variant="outline"
        className="h-8 w-8 text-blue-600 hover:text-blue-700"
        onClick={() => handleOpenEdit(p)}
        disabled={loadingEditId === p.id}
        title="Edit Payment"
        aria-label="Edit Payment"
      >
        <Edit className="h-4 w-4 shrink-0" />
      </Button>
      <Button
        size="icon"
        variant="outline"
        className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30"
        onClick={() => handleRequestDelete(p)}
        disabled={deleteMutation.isPending}
        title="Delete Payment"
        aria-label="Delete Payment"
      >
        <Trash2 className="h-4 w-4 shrink-0" />
      </Button>
    </div>
  );

  const renderMobileCard = (p, index) => (
    <div className="rounded-xl border border-border bg-card p-3 shadow-sm space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">
            {p.quotation_ref || "—"}
          </p>
          {p.buyer_name && (
            <p className="truncate text-xs text-muted-foreground">
              {p.buyer_name}
            </p>
          )}
        </div>
        <span className="shrink-0 font-semibold text-sm text-emerald-600">
          ₹{Number(p.payment_amount || 0).toLocaleString("en-IN")}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
        <div>
          <p className="text-muted-foreground">Payment Date</p>
          <p className="font-medium">{formatDate(p.payment_date)}</p>
        </div>
        <div>
          <p className="text-muted-foreground">Payment Type</p>
          <p className="font-medium">{p.payment_type || "—"}</p>
        </div>
        <div className="col-span-2">
          <p className="text-muted-foreground">Reference</p>
          <p className="font-medium break-words">
            {p.payment_reference || "—"}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
        <span className="text-[11px] text-muted-foreground">
          #{(currentPage - 1) * PAGE_SIZE + index + 1}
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
      cell: ({ row }) => (currentPage - 1) * PAGE_SIZE + row.index + 1,
    },
    {
      header: "Payment Date",
      accessorKey: "payment_date",
      size: 120,
      cell: ({ row }) => (
        <span className="whitespace-nowrap">
          {formatDate(row.original.payment_date)}
        </span>
      ),
    },
    {
      header: "Quotation Ref",
      accessorKey: "quotation_ref",
      size: 160,
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-medium">{row.original.quotation_ref || "-"}</span>
          {row.original.buyer_name && (
            <span className="text-[11px] text-muted-foreground">
              {row.original.buyer_name}
            </span>
          )}
        </div>
      ),
    },
    {
      header: "Payment Type",
      accessorKey: "payment_type",
      size: 130,
      cell: ({ row }) => (
        <span className="whitespace-nowrap">
          {row.original.payment_type || "-"}
        </span>
      ),
    },
    {
      header: "Amount (₹)",
      accessorKey: "payment_amount",
      size: 120,
      cell: ({ row }) => (
        <span className="whitespace-nowrap font-semibold text-emerald-600">
          ₹{Number(row.original.payment_amount || 0).toLocaleString("en-IN")}
        </span>
      ),
    },
    {
      header: "Reference",
      accessorKey: "payment_reference",
      size: 180,
      cell: ({ row }) =>
        row.original.payment_reference ? (
          <span className="break-words [overflow-wrap:anywhere]">
            {row.original.payment_reference}
          </span>
        ) : (
          <span className="text-slate-400">-</span>
        ),
    },
    {
      header: "Actions",
      accessorKey: "actions",
      size: 100,
      enableSorting: false,
      cell: ({ row }) => renderActions(row.original),
    },
  ];

  if (isError && !responseData) return <ApiErrorPage onRetry={refetch} />;

  return (
    <div className="px-1">
      <PageHeader
        icon={IndianRupee}
        title="Payments"
        description="View and manage all project payments"
      />

      <DataTable
        isLoading={isLoading || isFetching}
        mobileCard={renderMobileCard}
        extraButton={
          <Select
            value={typeFilter}
            onValueChange={(val) => {
              setTypeFilter(val);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-full sm:w-[155px]">
              <SelectValue placeholder="All Types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {PAYMENT_TYPE_OPTIONS.map((type) => (
                <SelectItem key={type} value={type}>
                  {type}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
        data={paginatedPayments}
        columns={columns}
        searchPlaceholder="Search Payments..."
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

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <IndianRupee className="h-5 w-5 text-emerald-600" />
              Edit Payment
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit_quotation_ref">
                Quotation Ref <span className="text-red-500">*</span>
              </Label>
              <Input
                id="edit_quotation_ref"
                type="text"
                value={quotationRef}
                onChange={(e) => {
                  setQuotationRef(e.target.value);
                  if (errors.quotation_ref) {
                    setErrors((prev) => {
                      const next = { ...prev };
                      delete next.quotation_ref;
                      return next;
                    });
                  }
                }}
                disabled={updateMutation.isPending}
                aria-invalid={Boolean(errors.quotation_ref)}
              />
              {errors.quotation_ref && (
                <p className="text-xs text-red-500">{errors.quotation_ref}</p>
              )}
            </div>

            <PaymentFields
              form={form}
              errors={errors}
              onChange={handleFieldChange}
              disabled={updateMutation.isPending}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? "Saving..." : "Update Payment"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Payment?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this payment
              {pendingDeletePayment?.quotation_ref
                ? ` for ${pendingDeletePayment.quotation_ref}`
                : ""}
              ? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={deleteMutation.isPending}
              className="bg-red-600 hover:bg-red-700"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default PaymentListPage;
