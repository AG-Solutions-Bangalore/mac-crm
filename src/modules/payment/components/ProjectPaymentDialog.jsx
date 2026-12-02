import React, { useState, useEffect, useMemo } from "react";
import { Edit, Trash2, IndianRupee, Plus } from "lucide-react";
import moment from "moment";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { paymentApi } from "../api/paymentApi";
import {
  usePaymentsQuery,
  useCreatePaymentMutation,
  useUpdatePaymentMutation,
  useDeletePaymentMutation,
} from "../hooks/usePayment";
import PaymentFields, {
  buildPaymentPayload,
  createInitialPaymentForm,
  validatePaymentForm,
} from "./PaymentFields";

const extractPaymentList = (payload) => {
  const root = payload?.data ?? payload;
  if (Array.isArray(root)) return root;
  if (Array.isArray(root?.data)) return root.data;
  if (Array.isArray(root?.payments)) return root.payments;
  return [];
};

const getProjectQuotationRef = (project) => {
  if (!project) return "";
  return (
    project.quotation_ref ||
    project.quotation_no ||
    project.project_no ||
    String(project.id || "")
  );
};

const ProjectPaymentDialog = ({ open, onOpenChange, project }) => {
  const quotationRef = getProjectQuotationRef(project);
  const [form, setForm] = useState(() => createInitialPaymentForm());
  const [errors, setErrors] = useState({});
  const [editingPaymentId, setEditingPaymentId] = useState(null);
  const [loadingEditId, setLoadingEditId] = useState(null);

  const {
    data: paymentsResponse,
    isLoading,
    refetch,
  } = usePaymentsQuery(
    { quotation_ref: quotationRef },
    open && Boolean(quotationRef)
  );

  const createMutation = useCreatePaymentMutation();
  const updateMutation = useUpdatePaymentMutation();
  const deleteMutation = useDeletePaymentMutation();

  const payments = useMemo(() => {
    const list = extractPaymentList(paymentsResponse);
    if (!quotationRef) return list;
    const hasRefField = list.some((item) => item?.quotation_ref !== undefined);
    if (!hasRefField) return list;
    return list.filter(
      (item) => String(item.quotation_ref ?? "") === String(quotationRef)
    );
  }, [paymentsResponse, quotationRef]);

  const totalPaid = useMemo(
    () =>
      payments.reduce(
        (sum, item) => sum + (Number(item.payment_amount) || 0),
        0
      ),
    [payments]
  );

  const resetForm = () => {
    setForm(createInitialPaymentForm());
    setErrors({});
    setEditingPaymentId(null);
  };

  useEffect(() => {
    if (open) {
      resetForm();
    }
  }, [open, quotationRef]);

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

  const handleStartEdit = async (payment) => {
    setLoadingEditId(payment.id);
    try {
      let detail = payment;
      try {
        const res = await paymentApi.getPaymentById(payment.id);
        detail = res?.data?.data || res?.data || res || payment;
      } catch {
        // Fallback to list row data if getById fails
      }
      setEditingPaymentId(payment.id);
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
    } finally {
      setLoadingEditId(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validatePaymentForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const payload = buildPaymentPayload(form, quotationRef);

    try {
      if (editingPaymentId) {
        await updateMutation.mutateAsync({
          id: editingPaymentId,
          data: payload,
        });
        toast.success("Payment updated successfully");
      } else {
        await createMutation.mutateAsync(payload);
        toast.success("Payment added successfully");
      }
      resetForm();
      refetch();
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
          error.message ||
          "Failed to save payment"
      );
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteMutation.mutateAsync(id);
      if (editingPaymentId === id) {
        resetForm();
      }
      toast.success("Payment deleted successfully");
      refetch();
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
          error.message ||
          "Failed to delete payment"
      );
    }
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <IndianRupee className="h-5 w-5 text-emerald-600" />
            Project Payments
          </DialogTitle>
        </DialogHeader>

        {project && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-lg border border-border p-3 text-xs">
            <div>
              <span className="text-muted-foreground block">Customer</span>
              <span className="font-medium truncate block">
                {project.buyer_name || "-"}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block">Quotation Ref</span>
              <span className="font-medium truncate block">
                {quotationRef || "-"}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block">Project Amount</span>
              <span className="font-medium">
                ₹
                {Number(
                  project.project_amount || project.quotation_amount || 0
                ).toLocaleString("en-IN")}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block">Total Paid</span>
              <span className="font-semibold text-emerald-600">
                ₹{totalPaid.toLocaleString("en-IN")}
              </span>
            </div>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-lg border border-border p-3"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {editingPaymentId ? "Edit Payment" : "Add Payment"}
            </p>
            {editingPaymentId && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={resetForm}
              >
                Cancel Edit
              </Button>
            )}
          </div>
          <PaymentFields
            form={form}
            errors={errors}
            onChange={handleFieldChange}
            disabled={isSaving}
          />
          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={isSaving}>
              <Plus className="h-4 w-4 mr-1" />
              {isSaving
                ? "Saving..."
                : editingPaymentId
                  ? "Update Payment"
                  : "Add Payment"}
            </Button>
          </div>
        </form>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Payment History
          </p>
          {isLoading ? (
            <p className="text-xs text-muted-foreground py-3 text-center">
              Loading payments...
            </p>
          ) : payments.length === 0 ? (
            <p className="text-xs text-muted-foreground py-3 text-center border border-dashed rounded-lg">
              No payments recorded yet.
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div>
                        <span className="text-muted-foreground block">Date</span>
                        <span className="font-medium">
                          {p.payment_date
                            ? moment(p.payment_date).format("DD-MM-YYYY")
                            : "-"}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block">Type</span>
                        <span className="font-medium">{p.payment_type || "-"}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block">Amount</span>
                        <span className="font-semibold text-emerald-600">
                          ₹{Number(p.payment_amount || 0).toLocaleString("en-IN")}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block">
                          Reference
                        </span>
                        <span className="font-medium truncate block">
                          {p.payment_reference || "-"}
                        </span>
                      </div>
                    </div>
                    {p.payment_remarks && (
                      <div>
                        <span className="text-muted-foreground">Remarks: </span>
                        <span className="font-medium break-words">
                          {p.payment_remarks}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      className="h-7 w-7 text-blue-600 hover:text-blue-700"
                      onClick={() => handleStartEdit(p)}
                      disabled={loadingEditId === p.id}
                      title="Edit Payment"
                      aria-label="Edit Payment"
                    >
                      <Edit className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      className="h-7 w-7 text-red-600 hover:text-red-700"
                      onClick={() => handleDelete(p.id)}
                      disabled={deleteMutation.isPending}
                      title="Delete Payment"
                      aria-label="Delete Payment"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ProjectPaymentDialog;
