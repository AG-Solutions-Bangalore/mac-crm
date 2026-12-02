import React, { useState } from "react";
import { BadgePercent } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  calculateDiscountAmount,
  calculateGrossPayable,
  calculateNetPayable,
  deriveDiscountPct,
  hardwareExGst,
  normalizeDiscountAmount,
} from "@/utils/discountUtils";

const DiscountHardwareCard = ({
  hardwareTotal = 0,
  consultancyAmount = 0,
  installationAmount = 0,
  discountAmount = 0,
  onDiscountAmountChange,
}) => {
  const [editingField, setEditingField] = useState(null);
  const [draftValue, setDraftValue] = useState("");

  const grossPayable = calculateGrossPayable({
    hardwareTotal,
    consultancyAmount,
    installationAmount,
  });
  const normalizedDiscount = normalizeDiscountAmount(discountAmount);
  const netPayable = calculateNetPayable({
    hardwareTotal,
    consultancyAmount,
    installationAmount,
    discountAmount: normalizedDiscount,
  });
  const derivedPct = deriveDiscountPct(hardwareTotal, normalizedDiscount);

  const handlePctFocus = () => {
    setEditingField("pct");
    setDraftValue(derivedPct > 0 ? String(derivedPct) : "");
  };

  const handlePctChange = (e) => {
    const val = e.target.value;
    setEditingField("pct");
    setDraftValue(val);
    if (val === "") {
      onDiscountAmountChange(0);
      return;
    }
    const nextAmount = calculateDiscountAmount(hardwareTotal, val);
    onDiscountAmountChange(nextAmount);
  };

  const handlePctBlur = () => {
    setEditingField(null);
  };

  const handleAmountFocus = () => {
    setEditingField("amount");
    setDraftValue(normalizedDiscount > 0 ? String(normalizedDiscount) : "");
  };

  const handleAmountChange = (e) => {
    const val = e.target.value;
    setEditingField("amount");
    setDraftValue(val);
    if (val === "") {
      onDiscountAmountChange(0);
      return;
    }
    const num = Number(val);
    if (Number.isFinite(num) && num >= 0) {
      onDiscountAmountChange(Math.round(num));
    }
  };

  const handleAmountBlur = () => {
    if (grossPayable > 0 && normalizedDiscount > grossPayable) {
      onDiscountAmountChange(grossPayable);
    }
    setEditingField(null);
  };

  const handleFinalFocus = () => {
    setEditingField("final");
    setDraftValue(grossPayable > 0 ? String(netPayable) : "");
  };

  const handleFinalChange = (e) => {
    const val = e.target.value;
    setEditingField("final");
    setDraftValue(val);
    if (val.trim() === "") return;
    const target = Number(val);
    if (Number.isFinite(target)) {
      const clampedTarget = Math.max(0, Math.round(target));
      const diff = Math.max(0, grossPayable - clampedTarget);
      onDiscountAmountChange(diff);
    }
  };

  const handleFinalBlur = () => {
    if (draftValue.trim() !== "") {
      const target = Number(draftValue);
      if (Number.isFinite(target)) {
        const clampedTarget = Math.min(
          grossPayable,
          Math.max(0, Math.round(target))
        );
        onDiscountAmountChange(Math.max(0, grossPayable - clampedTarget));
      }
    }
    setEditingField(null);
  };

  return (
    <Card className="mt-4">
      <CardContent className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b dark:border-slate-800 pb-3 mb-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <BadgePercent className="w-5 h-5 text-primary" />
              Discount on Hardware
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Enter a percentage, direct discount amount, or target final amount. All three fields stay synced.
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            GST-excluded base: ₹
            {Math.round(hardwareExGst(hardwareTotal)).toLocaleString("en-IN")}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
          {/* Interconnected Discount Boxes */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 flex flex-col justify-between gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* 1. Discount in Percentage (Helper) */}
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">
                  Discount in Percentage
                </Label>
                <span className="text-xs font-bold text-primary shrink-0">
                  {derivedPct}%
                </span>
              </div>
              <div className="relative">
                <Input
                  type="number"
                  name="quotation_discount_pct"
                  min="0"
                  max="100"
                  step="any"
                  value={
                    editingField === "pct"
                      ? draftValue
                      : derivedPct > 0
                        ? String(derivedPct)
                        : ""
                  }
                  onFocus={handlePctFocus}
                  onChange={handlePctChange}
                  onBlur={handlePctBlur}
                  className="pr-8 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                  placeholder="0"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">
                  %
                </span>
              </div>
            </div>

            {/* 2. Discount Amount (Main / Saved Column) */}
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">
                  Discount Amount (₹)
                </Label>
                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                  Main Value
                </span>
              </div>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">
                  ₹
                </span>
                <Input
                  type="number"
                  name="quotation_discount_amount"
                  data-error-field="quotation_discount_amount"
                  min="0"
                  step="1"
                  value={
                    editingField === "amount"
                      ? draftValue
                      : normalizedDiscount > 0
                        ? String(normalizedDiscount)
                        : ""
                  }
                  onFocus={handleAmountFocus}
                  onChange={handleAmountChange}
                  onBlur={handleAmountBlur}
                  className="pl-7 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 font-semibold"
                  placeholder="0"
                />
              </div>
            </div>

            {/* 3. Final Amount Should Be (Frontend Helper) */}
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">
                  Final Amount Should Be (₹)
                </Label>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                  Gross: ₹{grossPayable.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">
                  ₹
                </span>
                <Input
                  type="number"
                  name="final_amount_should_be"
                  min="0"
                  step="1"
                  value={
                    editingField === "final"
                      ? draftValue
                      : grossPayable > 0
                        ? String(netPayable)
                        : ""
                  }
                  onFocus={handleFinalFocus}
                  onChange={handleFinalChange}
                  onBlur={handleFinalBlur}
                  className="pl-7 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                  placeholder={grossPayable > 0 ? String(grossPayable) : "0"}
                />
              </div>
            </div>
            </div>

            <div className="flex flex-col gap-2 border-t border-slate-200/80 dark:border-slate-800 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Edit any field — the other two update automatically.
              </span>
         
            </div>
          </div>

          {/* Summary Box */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 flex h-full flex-col gap-2 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex justify-between gap-3">
              <span>Hardware (incl. GST)</span>
              <span className="font-semibold shrink-0">
                ₹{Number(hardwareTotal || 0).toLocaleString("en-IN")}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span>Hardware (ex-GST)</span>
              <span className="font-semibold shrink-0">
                ₹{Math.round(hardwareExGst(hardwareTotal)).toLocaleString("en-IN")}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span>Consultancy & Installation</span>
              <span className="font-semibold shrink-0">
                ₹
                {Math.round(
                  (Number(consultancyAmount) || 0) +
                    (Number(installationAmount) || 0)
                ).toLocaleString("en-IN")}
              </span>
            </div>
            <div className="flex justify-between gap-3 border-t dark:border-slate-800 pt-2">
              <span>Gross Payable (before discount)</span>
              <span className="font-semibold shrink-0">
                ₹{grossPayable.toLocaleString("en-IN")}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span>Discount amount ({derivedPct}%)</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                − ₹{normalizedDiscount.toLocaleString("en-IN")}
              </span>
            </div>
            <div className="mt-auto flex justify-between gap-3 border-t dark:border-slate-800 pt-2 text-sm">
              <span className="font-semibold">Net Payable</span>
              <span className="font-bold text-green-600 dark:text-green-400 shrink-0">
                ₹{netPayable.toLocaleString("en-IN")}
              </span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default DiscountHardwareCard;
