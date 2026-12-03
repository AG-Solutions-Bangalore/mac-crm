import React from "react";
import { Edit, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

const PaymentRowActions = ({
  payment,
  onEdit,
  onDelete,
  isDeleteDisabled = false,
}) => (
  <div className="flex flex-nowrap items-center gap-1">
    <Button
      size="icon"
      variant="outline"
      className="h-8 w-8 text-blue-600 hover:text-blue-700"
      onClick={() => onEdit(payment)}
      title="Edit Payment"
      aria-label="Edit Payment"
    >
      <Edit className="h-4 w-4 shrink-0" />
    </Button>
    <Button
      size="icon"
      variant="outline"
      className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30"
      onClick={() => onDelete(payment)}
      disabled={isDeleteDisabled}
      title="Delete Payment"
      aria-label="Delete Payment"
    >
      <Trash2 className="h-4 w-4 shrink-0" />
    </Button>
  </div>
);

export default PaymentRowActions;
