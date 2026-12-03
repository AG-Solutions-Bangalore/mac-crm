import React from "react";
import {
  formatPaymentAmount,
  formatPaymentDate,
} from "../utils/payment-formatters";
import PaymentRowActions from "./PaymentRowActions";

const PaymentMobileCard = ({
  payment,
  index,
  serialStart,
  onEdit,
  onDelete,
  isDeleteDisabled,
}) => (
  <div className="rounded-xl border border-border bg-card p-3 shadow-sm space-y-3">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">
          {payment.quotation_ref || "—"}
        </p>
        {payment.buyer_name && (
          <p className="truncate text-xs text-muted-foreground">
            {payment.buyer_name}
          </p>
        )}
      </div>
      <span className="shrink-0 font-semibold text-sm text-emerald-600">
        {formatPaymentAmount(payment.payment_amount)}
      </span>
    </div>

    <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
      <div>
        <p className="text-muted-foreground">Payment Date</p>
        <p className="font-medium">{formatPaymentDate(payment.payment_date)}</p>
      </div>
      <div>
        <p className="text-muted-foreground">Payment Type</p>
        <p className="font-medium">{payment.payment_type || "—"}</p>
      </div>
      <div className="col-span-2">
        <p className="text-muted-foreground">Reference</p>
        <p className="font-medium break-words">
          {payment.payment_reference || "—"}
        </p>
      </div>
    </div>

    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
      <span className="text-[11px] text-muted-foreground">
        #{serialStart + index + 1}
      </span>
      <PaymentRowActions
        payment={payment}
        onEdit={onEdit}
        onDelete={onDelete}
        isDeleteDisabled={isDeleteDisabled}
      />
    </div>
  </div>
);

export default PaymentMobileCard;
