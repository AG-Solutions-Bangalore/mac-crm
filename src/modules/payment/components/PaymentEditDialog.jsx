import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { IndianRupee } from "lucide-react";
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
  usePaymentQuery,
  useUpdatePaymentMutation,
} from "../hooks/usePayment";
import PaymentFields, {
  buildPaymentPayload,
  createInitialPaymentForm,
  validatePaymentForm,
} from "./PaymentFields";

const normalizePaymentDetail = (response) =>
  response?.data?.data || response?.data || response || null;

const buildPaymentForm = (payment) =>
  createInitialPaymentForm({
    payment_date: payment?.payment_date
      ? String(payment.payment_date).split("T")[0]
      : new Date().toISOString().split("T")[0],
    payment_type: payment?.payment_type || "",
    payment_amount:
      payment?.payment_amount !== undefined && payment?.payment_amount !== null
        ? String(payment.payment_amount)
        : "",
    payment_reference: payment?.payment_reference || "",
    payment_remarks: payment?.payment_remarks || "",
  });

const PaymentEditDialog = ({ open, onOpenChange, payment, onSaved }) => {
  const paymentId = payment?.id ?? null;
  const updateMutation = useUpdatePaymentMutation();
  const { data: detailResponse, isFetching } = usePaymentQuery(
    paymentId,
    open && Boolean(paymentId)
  );

  const [quotationRef, setQuotationRef] = useState("");
  const [form, setForm] = useState(() => createInitialPaymentForm());
  const [errors, setErrors] = useState({});
  const [hydratedPaymentId, setHydratedPaymentId] = useState(null);

  useEffect(() => {
    if (!open) return;
    if (!paymentId || hydratedPaymentId === paymentId) return;
    if (isFetching) return;

    const detail = normalizePaymentDetail(detailResponse) || payment;
    setQuotationRef(detail?.quotation_ref || "");
    setForm(buildPaymentForm(detail));
    setErrors({});
    setHydratedPaymentId(paymentId);
  }, [open, paymentId, payment, detailResponse, isFetching, hydratedPaymentId]);

  const isReady = Boolean(open && paymentId && hydratedPaymentId === paymentId);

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

  const handleQuotationRefChange = (value) => {
    setQuotationRef(value);
    if (errors.quotation_ref) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.quotation_ref;
        return next;
      });
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!paymentId) return;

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
      await updateMutation.mutateAsync({ id: paymentId, data: payload });
      toast.success("Payment updated successfully");
      onOpenChange(false);
      onSaved?.();
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
          error.message ||
          "Failed to update payment"
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <IndianRupee className="h-5 w-5 text-emerald-600" />
            Edit Payment
          </DialogTitle>
        </DialogHeader>

        {isReady ? (
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit_quotation_ref">
                Quotation Ref <span className="text-red-500">*</span>
              </Label>
              <Input
                id="edit_quotation_ref"
                type="text"
                value={quotationRef}
                onChange={(e) => handleQuotationRefChange(e.target.value)}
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
                onClick={() => onOpenChange(false)}
                disabled={updateMutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? "Saving..." : "Update Payment"}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <div className="py-10 text-center text-sm text-muted-foreground">
            Loading payment details...
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default PaymentEditDialog;
