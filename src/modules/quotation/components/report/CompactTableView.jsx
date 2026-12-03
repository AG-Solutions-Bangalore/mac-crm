import React from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import ProductThumbnail from "@/components/common/product-thumbnail";
import { deriveFeePercentage } from "@/utils/milestoneUtils";
import logoImg from "@/assets/logo.png";

const formatWarranty = (val) => {
  if (!val || val === "-" || val === "null" || val === "undefined") return "-";
  const str = String(val).trim();
  const num = parseFloat(str);
  if (!isNaN(num) && /^\d+(\.\d+)?$/.test(str)) {
    const intOrFloat = num % 1 === 0 ? num.toFixed(0) : num;
    return `${intOrFloat} ${intOrFloat === 1 ? "Yr" : "Yrs"}`;
  }
  return str;
};

// Light-only PDF export theme — ignores the app's global dark/light mode
// via explicit inline styles + colorScheme so print output is always light.
// Shared font — ui-sans-serif on every text in this view
const FONT = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

const LIGHT = {
  pageBg: "#ffffff",
  pageText: "#0f172a",
  cardBg: "#ffffff",
  cardBorder: "#e2e8f0",
  mutedText: "#64748b",
  headingText: "#0f172a",
  bodyText: "#475569",
  headerBg: "#f8fafc",
  headerBorder: "#e2e8f0",
  rowBorder: "#f1f5f9",
  rowHover: "#f8fafc",
  summaryBg: "#f8fafc",
  accent: "#0284c7",
  accentStrong: "#0369a1",
  gold: "#b45309",
  green: "#059669",
};

export default function CompactTableView({
  headers,
  tableRows,
  items,
  hidePricing = false,
  grandTotal,
  consultancyFee = 0,
  installationFee,
  discountAmount = 0,
  discountPct = 0,
  netTotal,
  formatMoney,
}) {
  const consultancyPct = deriveFeePercentage(consultancyFee, grandTotal, 5);
  const installationPct = deriveFeePercentage(installationFee, grandTotal, 10);
  return (
    <div
      className="makc-page makc-page-dynamic makc-compact-view space-y-6 w-full py-4 px-4 md:px-6"
      style={{
        background: LIGHT.pageBg,
        color: LIGHT.pageText,
        colorScheme: "light",
        fontFamily: FONT,
      }}
    >
      {/* Enforce ui-sans-serif on every text in this view */}
      <style>{`.makc-compact-view, .makc-compact-view * { font-family: ${FONT} !important; }`}</style>
      {/* Metric Cards (screen only — hidden in print) */}
      <div
        className={`makc-compact-metrics grid gap-4 md:grid-cols-3 quotation-no-print ${
          discountAmount > 0 ? "xl:grid-cols-6" : "xl:grid-cols-5"
        }`}
      >
        <Card
          className="border shadow-sm"
          style={{ background: LIGHT.cardBg, borderColor: LIGHT.cardBorder, color: LIGHT.pageText }}
        >
          <CardHeader className="pb-2">
            <CardDescription style={{ color: LIGHT.mutedText }}>Grand Total</CardDescription>
            <CardTitle className="text-2xl font-bold" style={{ color: LIGHT.accent }}>{formatMoney(grandTotal)}</CardTitle>
          </CardHeader>
        </Card>
        <Card
          className="border shadow-sm"
          style={{ background: LIGHT.cardBg, borderColor: LIGHT.cardBorder, color: LIGHT.pageText }}
        >
          <CardHeader className="pb-2">
            <CardDescription style={{ color: LIGHT.mutedText }}>Total Products / Items</CardDescription>
            <CardTitle className="text-2xl font-bold" style={{ color: LIGHT.headingText }}>{items.length} Items</CardTitle>
          </CardHeader>
        </Card>
        <Card
          className="border shadow-sm"
          style={{ background: LIGHT.cardBg, borderColor: LIGHT.cardBorder, color: LIGHT.pageText }}
        >
          <CardHeader className="pb-2">
            <CardDescription style={{ color: LIGHT.mutedText }}>Consultancy & Design ({consultancyPct}%)</CardDescription>
            <CardTitle className="text-2xl font-bold" style={{ color: LIGHT.gold }}>{formatMoney(consultancyFee)}</CardTitle>
          </CardHeader>
        </Card>
        <Card
          className="border shadow-sm"
          style={{ background: LIGHT.cardBg, borderColor: LIGHT.cardBorder, color: LIGHT.pageText }}
        >
          <CardHeader className="pb-2">
            <CardDescription style={{ color: LIGHT.mutedText }}>Installation ({installationPct}%)</CardDescription>
            <CardTitle className="text-2xl font-bold" style={{ color: LIGHT.gold }}>{formatMoney(installationFee)}</CardTitle>
          </CardHeader>
        </Card>
        {discountAmount > 0 && (
          <Card
            className="border shadow-sm"
            style={{ background: LIGHT.cardBg, borderColor: LIGHT.cardBorder, color: LIGHT.pageText }}
          >
            <CardHeader className="pb-2">
              <CardDescription style={{ color: LIGHT.mutedText }}>
                Discount ({discountPct}%)
              </CardDescription>
              <CardTitle className="text-2xl font-bold" style={{ color: LIGHT.green }}>
                − {formatMoney(discountAmount)}
              </CardTitle>
            </CardHeader>
          </Card>
        )}
        <Card
          className="border shadow-sm"
          style={{ background: LIGHT.cardBg, borderColor: LIGHT.cardBorder, color: LIGHT.pageText }}
        >
          <CardHeader className="pb-2">
            <CardDescription style={{ color: LIGHT.mutedText }}>Net Estimated Payable</CardDescription>
            <CardTitle className="text-2xl font-bold" style={{ color: LIGHT.green }}>{formatMoney(netTotal)}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card
        className="border shadow-sm break-inside-avoid"
        style={{ background: LIGHT.cardBg, borderColor: LIGHT.cardBorder, color: LIGHT.pageText }}
      >
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3">
              {/* Logo only — transparent asset, no box/background/border/shadow anywhere */}
              <img src={logoImg} alt="MAKc Logo" style={{ height: "48px", width: "auto", objectFit: "contain", display: "block", background: "transparent", backgroundColor: "transparent", border: "none", boxShadow: "none", outline: "none" }} />
              <div>
                <CardTitle className="text-2xl" style={{ color: LIGHT.headingText }}>Experience The Smart Living</CardTitle>
                <CardDescription style={{ color: LIGHT.mutedText }}>Home automation project quotation breakdown</CardDescription>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div
            className="rounded-lg border"
            style={{ borderColor: LIGHT.cardBorder, background: LIGHT.cardBg }}
          >
            <Table className="w-full table-auto makc-compact-table" style={{ background: LIGHT.cardBg, color: LIGHT.pageText }}>
              <TableHeader style={{ background: LIGHT.headerBg }}>
                <TableRow style={{ borderColor: LIGHT.headerBorder }}>
                  {headers.map((header) => (
                    <TableHead
                      key={header}
                      className={`text-xs font-semibold ${header === "Remarks" ? "makc-remarks-th" : ""}`}
                      style={{
                        color: LIGHT.mutedText,
                        ...(header === "Brand"
                          ? { width: "1%", whiteSpace: "nowrap" }
                          : {}),
                        ...(header === "S.No"
                          ? { width: "1%", whiteSpace: "nowrap", textAlign: "center" }
                          : {}),
                        ...(header === "Image"
                          ? { width: "60px", textAlign: "center" }
                          : {}),
                      }}
                    >
                      {header}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {tableRows.map((row, index) =>
                  row.type === "item" ? (
                    <TableRow
                      key={`${row.product}-${index}`}
                      className="break-inside-avoid"
                      style={{ borderColor: LIGHT.rowBorder, background: LIGHT.cardBg }}
                    >
                      <TableCell className="font-bold text-center" style={{ color: LIGHT.notesText }}>{row.serial || "-"}</TableCell>
                      <TableCell className="font-medium" style={{ color: LIGHT.bodyText }}>{row.application || "-"}</TableCell>
                      <TableCell style={{ color: LIGHT.bodyText }}>{row.floor || "-"}</TableCell>
                      <TableCell style={{ color: LIGHT.bodyText }}>{row.area || "-"}</TableCell>
                      <TableCell className="font-bold" style={{ color: LIGHT.headingText }}>
                        <span>{row.product}</span>
                      </TableCell>
                      <TableCell className="font-medium text-center" style={{ color: LIGHT.bodyText }}>{row.module || "-"}</TableCell>
                      <TableCell className="font-bold text-center" style={{ color: LIGHT.accent }}>{row.quantity || "-"}</TableCell>
                      {!hidePricing && (
                        <TableCell className="font-bold" style={{ color: LIGHT.accent }}>{formatMoney(row.totalPrice)}</TableCell>
                      )}
                      <TableCell className="font-medium text-center" style={{ color: LIGHT.bodyText }}>
                        {row.finish || "-"}
                      </TableCell>
                      <TableCell className="font-bold whitespace-nowrap" style={{ color: LIGHT.headingText, width: "1%" }}>{row.brand || "-"}</TableCell>
                      <TableCell className="font-bold" style={{ color: LIGHT.green }}>{formatWarranty(row.warranty)}</TableCell>
                      <TableCell className="makc-remarks" style={{ color: LIGHT.bodyText }}>{row.remarks || "-"}</TableCell>
                      <TableCell className="text-center" style={{ width: "60px" }}>
                        {row.productImage ? (
                          <div className="flex items-center justify-center">
                            <ProductThumbnail src={row.productImage} size={32} />
                          </div>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                    </TableRow>
                  ) : (
                    <TableRow
                      key={`${row.label}-${index}`}
                      className="font-bold break-inside-avoid"
                      style={{ background: LIGHT.summaryBg, borderColor: LIGHT.headerBorder }}
                    >
                      <TableCell
                        colSpan={hidePricing ? headers.length : 7}
                        className="uppercase text-xs tracking-wider"
                        style={{ color: LIGHT.accentStrong }}
                      >
                        {row.label}
                      </TableCell>
                      {!hidePricing && (
                        <>
                          <TableCell style={{ color: LIGHT.accent }}>{formatMoney(row.totalPrice)}</TableCell>
                          <TableCell />
                          <TableCell colSpan={4} />
                        </>
                      )}
                    </TableRow>
                  )
                )}
              </TableBody>
            </Table>
          </div>
          {/* Printed totals — per-service totals are in the table above;
              grand + consultancy + installation + net shown here without any %.
              Fully hidden when printing the scope-only (no-price) PDF. */}
          {!hidePricing && (
            <>
              <div
                className={`mt-4 grid gap-2 break-inside-avoid ${
                  discountAmount > 0 ? "md:grid-cols-5" : "md:grid-cols-4"
                }`}
              >
                {[
                  { label: "Grand Total", value: formatMoney(grandTotal), color: LIGHT.headingText },
                  { label: `Consultancy & Design (${consultancyPct}%)`, value: formatMoney(consultancyFee), color: LIGHT.bodyText },
                  { label: `Installation (${installationPct}%)`, value: formatMoney(installationFee), color: LIGHT.bodyText },
                  ...(discountAmount > 0
                    ? [{ label: `Discount (${discountPct}%)`, value: `− ${formatMoney(discountAmount)}`, color: LIGHT.green }]
                    : []),
                  { label: "Net Project Value", value: formatMoney(netTotal), color: LIGHT.accent },
                ].map((s) => (
                  <div
                    key={s.label}
                    className="rounded-lg border px-3 py-2"
                    style={{ borderColor: LIGHT.cardBorder, background: LIGHT.summaryBg }}
                  >
                    <div className="text-[11px] font-semibold" style={{ color: LIGHT.mutedText }}>{s.label}</div>
                    <div className="text-base font-bold" style={{ color: s.color }}>{s.value}</div>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-right text-xs" style={{ color: LIGHT.mutedText }}>
                All prices inclusive of applicable taxes, product, delivery and installation.
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
