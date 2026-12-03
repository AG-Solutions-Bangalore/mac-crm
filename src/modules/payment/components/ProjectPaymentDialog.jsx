import React, { useState, useEffect } from "react";
import { IndianRupee, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useCreatePaymentMutation } from "../hooks/usePayment";
import PaymentFields, {
  buildPaymentPayload,
  createInitialPaymentForm,
  validatePaymentForm,
} from "./PaymentFields";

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

  const createMutation = useCreatePaymentMutation();

  useEffect(() => {
    if (open) {
      setForm(createInitialPaymentForm());
      setErrors({});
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validatePaymentForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const payload = buildPaymentPayload(form, quotationRef);

    try {
      await createMutation.mutateAsync(payload);
      toast.success("Payment added successfully");
      setForm(createInitialPaymentForm());
      setErrors({});
      onOpenChange(false);
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
          error.message ||
          "Failed to save payment"
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <IndianRupee className="h-5 w-5 text-emerald-600" />
            Add Project Payment
          </DialogTitle>
        </DialogHeader>

        {project && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-lg border border-border p-3 text-xs">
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
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <PaymentFields
            form={form}
            errors={errors}
            onChange={handleFieldChange}
            disabled={createMutation.isPending}
          />

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              <Plus className="h-4 w-4 mr-1" />
              {createMutation.isPending ? "Saving..." : "Add Payment"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ProjectPaymentDialog;
