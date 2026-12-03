import React from "react";
import { toast } from "sonner";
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
import { useDeletePaymentMutation } from "../hooks/usePayment";

const PaymentDeleteDialog = ({ open, onOpenChange, payment, onDeleted }) => {
  const deleteMutation = useDeletePaymentMutation();

  const handleConfirmDelete = async () => {
    if (!payment?.id) return;
    try {
      await deleteMutation.mutateAsync(payment.id);
      toast.success("Payment deleted successfully");
      onOpenChange(false);
      onDeleted?.();
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
          error.message ||
          "Failed to delete payment"
      );
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Payment?</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to delete this payment
            {payment?.quotation_ref ? ` for ${payment.quotation_ref}` : ""}?
            This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteMutation.isPending}>
            Cancel
          </AlertDialogCancel>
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
  );
};

export default PaymentDeleteDialog;
