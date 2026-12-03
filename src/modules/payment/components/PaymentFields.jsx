import React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const PAYMENT_TYPE_OPTIONS = [
  "Cash",
  "UPI",
  "NEFT / RTGS",
  "IMPS",
  "Bank Transfer",
  "Cheque",
  "Card",
];

export const createInitialPaymentForm = (overrides = {}) => ({
  payment_date: new Date().toISOString().split("T")[0],
  payment_type: "",
  payment_amount: "",
  payment_reference: "",
  payment_remarks: "",
  ...overrides,
});

export const buildPaymentPayload = (form, quotationRef) => ({
  quotation_ref: quotationRef,
  payment_date: form.payment_date,
  payment_type: form.payment_type,
  payment_amount: Number(form.payment_amount),
  payment_reference: String(form.payment_reference || "").trim(),
  payment_remarks: String(form.payment_remarks || "").trim(),
});

export const validatePaymentForm = (form) => {
  const errors = {};
  if (!String(form.payment_date || "").trim()) {
    errors.payment_date = "Payment date is required";
  }
  if (!String(form.payment_type || "").trim()) {
    errors.payment_type = "Payment type is required";
  }
  const amount = Number(form.payment_amount);
  const digitsOnly = String(form.payment_amount ?? "").replace(/\D/g, "");
  if (
    form.payment_amount === "" ||
    form.payment_amount === null ||
    form.payment_amount === undefined ||
    Number.isNaN(amount) ||
    amount <= 0
  ) {
    errors.payment_amount = "Valid payment amount is required";
  } else if (digitsOnly.length > 10 || amount > 9999999999) {
    errors.payment_amount = "Payment amount cannot exceed 10 digits";
  }
  return errors;
};

const sanitizeAmountInput = (rawValue) => {
  const raw = String(rawValue ?? "");
  if (raw === "") return "";
  const cleaned = raw.replace(/[^0-9.]/g, "");
  const dotIndex = cleaned.indexOf(".");
  if (dotIndex === -1) {
    return cleaned.slice(0, 10);
  }
  const intPart = cleaned.slice(0, dotIndex);
  const decPart = cleaned.slice(dotIndex + 1).replace(/\./g, "").slice(0, 2);
  const maxIntLen = Math.max(0, 10 - decPart.length);
  return `${intPart.slice(0, maxIntLen)}.${decPart}`;
};

const PaymentFields = ({ form, errors = {}, onChange, disabled = false }) => {
  const typeOptions =
    form.payment_type && !PAYMENT_TYPE_OPTIONS.includes(form.payment_type)
      ? [form.payment_type, ...PAYMENT_TYPE_OPTIONS]
      : PAYMENT_TYPE_OPTIONS;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div className="space-y-1.5">
        <Label htmlFor="payment_date">
          Payment Date <span className="text-red-500">*</span>
        </Label>
        <Input
          id="payment_date"
          type="date"
          value={form.payment_date}
          onChange={(e) => onChange("payment_date", e.target.value)}
          disabled={disabled}
          aria-invalid={Boolean(errors.payment_date)}
        />
        {errors.payment_date && (
          <p className="text-xs text-red-500">{errors.payment_date}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="payment_type">
          Payment Type <span className="text-red-500">*</span>
        </Label>
        <Select
          value={form.payment_type}
          onValueChange={(val) => onChange("payment_type", val)}
          disabled={disabled}
        >
          <SelectTrigger
            id="payment_type"
            className="w-full"
            aria-invalid={Boolean(errors.payment_type)}
          >
            <SelectValue placeholder="Select payment type" />
          </SelectTrigger>
          <SelectContent>
            {typeOptions.map((type) => (
              <SelectItem key={type} value={type}>
                {type}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.payment_type && (
          <p className="text-xs text-red-500">{errors.payment_type}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="payment_amount">
          Payment Amount <span className="text-red-500">*</span>
        </Label>
        <Input
          id="payment_amount"
          type="number"
          min="0"
          max="9999999999"
          maxLength={10}
          step="0.01"
          placeholder="Enter amount"
          value={form.payment_amount}
          onChange={(e) =>
            onChange("payment_amount", sanitizeAmountInput(e.target.value))
          }
          disabled={disabled}
          aria-invalid={Boolean(errors.payment_amount)}
        />
        {errors.payment_amount && (
          <p className="text-xs text-red-500">{errors.payment_amount}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="payment_reference">Payment Reference</Label>
        <Input
          id="payment_reference"
          type="text"
          placeholder="Optional (UTR / Cheque No. / Ref)"
          value={form.payment_reference}
          onChange={(e) => onChange("payment_reference", e.target.value)}
          disabled={disabled}
        />
      </div>

      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="payment_remarks">Payment Remarks</Label>
        <Textarea
          id="payment_remarks"
          rows={2}
          placeholder="Optional payment remarks or notes"
          value={form.payment_remarks || ""}
          onChange={(e) => onChange("payment_remarks", e.target.value)}
          disabled={disabled}
        />
      </div>
    </div>
  );
};

export default PaymentFields;
