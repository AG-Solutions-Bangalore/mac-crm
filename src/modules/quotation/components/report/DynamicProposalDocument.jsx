import React from "react";
import { MapPin, Phone, Mail, Home, Layers ,Building2, Smartphone  } from "lucide-react";
import ProductThumbnail from "@/components/common/product-thumbnail";
import { deriveFeePercentage } from "@/utils/milestoneUtils";
import logoImg from "@/assets/logo.png";

// ─── Shared font — ui-sans-serif on every text in this document ─────────────
const FONT = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

// ─── Section Heading Component ─────────────────────────────────────────────
function SectionHeading({ number, title, subtitle, isLight }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px", pageBreakAfter: "avoid", breakAfter: "avoid", fontFamily: FONT }}>
      <div
        style={{
          minWidth: "24px", height: "24px", borderRadius: "7px",
          background: "linear-gradient(135deg, #0ea5e9 0%, #2563eb 100%)",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: "11px", fontWeight: 900, color: "#ffffff",
          fontFamily: FONT,
          boxShadow: "0 3px 10px rgba(14,165,233,0.4)",
          flexShrink: 0,
        }}
      >
        {number}
      </div>
      <div style={{ fontFamily: FONT }}>
        <h3 style={{ fontSize: "12px", fontWeight: 800, color: isLight ? "#0f172a" : "#f8fafc", margin: 0, letterSpacing: "0.06em", textTransform: "uppercase", fontFamily: FONT }}>
          {title}
        </h3>
        {subtitle && (
          <p style={{ fontSize: "9px", color: isLight ? "#64748b" : "#94a3b8", margin: "1px 0 0", letterSpacing: "0.02em", fontFamily: FONT }}>{subtitle}</p>
        )}
      </div>
    </div>
  );
}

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

// ─── Table Head Cell (category tables) ─────────────────────────────────────
// Light header row + dark navy text, matching the reference layout.
// Solid background set on each cell (not transparent) so it survives print.
function TH({ children, align = "left", width, isLight, nowrap = false, className = "" }) {
  return (
    <th
      className={className}
      style={{
        textAlign: align, padding: "9px 10px",
        fontSize: "10.5px", fontWeight: 800, letterSpacing: "0.02em",
        fontFamily: FONT,
        color: "#1e4a7a",
        borderBottom: "1px solid #475569",
        borderRight: "1px solid #475569",
        borderLeft: "1px solid #475569",
        background: "#eaf0f7",
        width: width,
        overflowWrap: "break-word",
        whiteSpace: nowrap ? "nowrap" : "normal",
      }}
    >
      {children}
    </th>
  );
}

// ─── Table Data Cell ──────────────────────────────────────────────────────
function TD({ children, align = "left", style: s, isLight, rowSpan, className = "" }) {
  return (
    <td
      className={className}
      rowSpan={rowSpan}
      style={{
        textAlign: align, padding: "8px 10px",
        fontSize: "10.5px", color: isLight ? "#1e293b" : "#e2e8f0",
        fontFamily: FONT,
        borderBottom: isLight ? "1px solid #475569" : "1px solid rgba(255,255,255,0.05)",
        borderRight: isLight ? "1px solid #475569" : undefined,
        borderLeft: isLight ? "1px solid #475569" : undefined,
        overflowWrap: "break-word",
        ...s,
      }}
    >
      {children}
    </td>
  );
}

// ─── Main category header (ONE per application, e.g. "Smart Switches") ────
// Compact dark banner — minimal height per layout feedback.
function QuotationCategoryHeader({ title }) {
  return (
    <div
      style={{
        background: "#1e4a7a",
        color: "#ffffff",
        padding: "4px 18px",
        fontSize: "13px",
        fontWeight: 800,
        fontFamily: FONT,
        letterSpacing: "0.01em",
        lineHeight: 1.25,
        pageBreakAfter: "avoid",
        breakAfter: "avoid",
      }}
    >
      {title}
    </div>
  );
}

// ─── Floor-level subheader (ONE per floor, e.g. "Ground Floor") ────────────
// Compact floor strip — minimal height per layout feedback.
function FloorSectionHeader({ floorName, colSpan = 8 }) {
  const isGround = /ground/i.test(floorName || "");
  const Icon = isGround ? Home : Layers;
  return (
    <td
      colSpan={colSpan}
      style={{
        padding: "2px 14px",
        fontSize: "11px",
        fontWeight: 800,
        fontFamily: FONT,
        color: "#1e4a7a",
        background: "#d7e9f7",
        borderBottom: "1px solid #475569",
        borderLeft: "1px solid #475569",
        borderRight: "1px solid #475569",
        letterSpacing: "0.01em",
        lineHeight: 1.3,
      }}
    >
      <span style={{ display: "inline-flex", alignItems: "center", gap: "7px", fontFamily: FONT }}>
        <Icon style={{ width: 13, height: 13, color: "#1e6fb5" }} />
        {floorName}
      </span>
    </td>
  );
}



export default function DynamicProposalDocument({
  items,
  quotationNo,
  clientName,
  formatMoney,
  grandTotal,
  consultancyFee,
  installationFee,
  discountAmount = 0,
  discountPct = 0,
  netTotal,
  paymentRows,
  hidePricing = false,
}) {
  // Group items data-driven: application -> floor -> area -> products.
  // Insertion order is preserved so floors/rooms render in quotation order.
  // Nothing is hardcoded — new rooms, floors, products or price/qty/warranty
  // changes flow through automatically.
  const appGroups = [];
  const appIndex = new Map();
  items.forEach((item, globalIdx) => {
    const appName = (item.application && item.application !== "-")
      ? item.application
      : "General";
    const floorName = (item.floor && item.floor !== "-") ? item.floor : "";
    const areaName = (item.area && item.area !== "-") ? item.area : "-";

    // Preserve original row index so Finish selections map correctly.
    const itemWithIdx = item.__idx !== undefined ? item : { ...item, __idx: globalIdx };

    let app = appIndex.get(appName);
    if (!app) {
      app = { title: appName, floors: [], floorIndex: new Map() };
      appIndex.set(appName, app);
      appGroups.push(app);
    }
    let floor = app.floorIndex.get(floorName);
    if (!floor) {
      floor = { name: floorName, areas: [], areaIndex: new Map() };
      app.floorIndex.set(floorName, floor);
      app.floors.push(floor);
    }
    let area = floor.areaIndex.get(areaName);
    if (!area) {
      area = { name: areaName, items: [] };
      floor.areaIndex.set(areaName, area);
      floor.areas.push(area);
    }
    area.items.push(itemWithIdx);
  });

  const groupEntries = appGroups;

  const isLight = true; // Light-only theme (theme switcher removed)

  const t = {
    docBg: isLight ? "#ffffff" : "#080c14",
    docText: isLight ? "#0f172a" : "#f8fafc",
    headerBg: isLight
      ? "linear-gradient(180deg, #f1f5f9 0%, #ffffff 100%)"
      : "linear-gradient(180deg, rgba(15,23,42,0.6) 0%, rgba(8,12,20,0) 100%)",
    headerBorder: isLight ? "1px solid #e2e8f0" : "1px solid rgba(255,255,255,0.08)",
    titleText: isLight ? "#0f172a" : "#ffffff",
    badgeText: isLight ? "#b45309" : "#fbbf24",
    subtitleText: isLight ? "#0284c7" : "#38bdf8",
    refLabel: isLight ? "#64748b" : "#94a3b8",
    refNo: isLight ? "#0284c7" : "#38bdf8",
    cardBg: isLight ? "#ffffff" : "rgba(15,23,42,0.85)",
    cardBorder: isLight ? "1px solid #475569" : "1px solid rgba(255,255,255,0.08)",
    cardShadow: isLight ? "0 4px 16px rgba(0,0,0,0.04)" : "0 4px 20px rgba(0,0,0,0.3)",
    tableHeadBg: isLight ? "#f8fafc" : "rgba(10,16,28,0.95)",
    groupRowBg: isLight ? "rgba(2,132,199,0.03)" : "rgba(14,165,233,0.07)",
    groupRowText: isLight ? "#1d64a6" : "#38bdf8",
    groupRowBorder: isLight ? "1.5px solid #b9d5ec" : "1.5px solid rgba(14,165,233,0.35)",
    rowZebraBg: isLight ? "#f8fafc" : "rgba(15,23,42,0.45)",
    productText: isLight ? "#0f172a" : "#f8fafc",
    notesText: isLight ? "#64748b" : "#94a3b8",
    qtyText: isLight ? "#0284c7" : "#38bdf8",
    unitPriceText: isLight ? "#334155" : "#cbd5e1",
    totalAmountText: isLight ? "#0284c7" : "#38bdf8",
    brandText: isLight ? "#0f172a" : "#f8fafc",
    warrantyText: isLight ? "#16a34a" : "#34d399",
    summaryCardBg: isLight
      ? "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)"
      : "linear-gradient(180deg, rgba(15,23,42,0.95) 0%, rgba(10,16,28,0.95) 100%)",
    summaryCardBorder: isLight ? "1px solid #bae6fd" : "1px solid rgba(56,189,248,0.25)",
    summaryRowLabel: isLight ? "#64748b" : "#94a3b8",
    summaryRowVal: isLight ? "#0f172a" : "#f8fafc",
    summaryRowSubVal: isLight ? "#334155" : "#cbd5e1",
    summaryRowTaxVal: isLight ? "#b45309" : "#fbbf24",
    summaryRowBorder: isLight ? "1px solid #e2e8f0" : "1px solid rgba(255,255,255,0.06)",
    netValLabel: isLight ? "#0f172a" : "#ffffff",
    netValText: isLight ? "#0284c7" : "#38bdf8",
    milestoneCardBg: isLight
      ? "linear-gradient(145deg, #ffffff 0%, #f8fafc 100%)"
      : "linear-gradient(145deg, rgba(15,23,42,0.9) 0%, rgba(10,16,28,0.9) 100%)",
    milestoneBorder: isLight ? "1px solid #e2e8f0" : "1px solid rgba(255,255,255,0.08)",
    milestonePctText: isLight ? "#0284c7" : "#38bdf8",
    milestoneLabelText: isLight ? "#0f172a" : "#f8fafc",
    milestoneAmtText: isLight ? "#475569" : "#cbd5e1",
    warrantyBoxBg: isLight ? "#f8fafc" : "rgba(15,23,42,0.85)",
    warrantyBoxBorder: isLight ? "1px solid #a7f3d0" : "1px solid rgba(16,185,129,0.25)",
    warrantyBoxText: isLight ? "#334155" : "#cbd5e1",
    civilBoxBg: isLight ? "#f8fafc" : "rgba(15,23,42,0.85)",
    civilBoxBorder: isLight ? "1px solid #fde68a" : "1px solid rgba(245,158,11,0.25)",
    civilBoxText: isLight ? "#334155" : "#cbd5e1",
    bankCardBg: isLight
      ? "linear-gradient(135deg, #ffffff 0%, #e0f2fe 100%)"
      : "linear-gradient(135deg, rgba(15,23,42,0.95) 0%, rgba(10,30,70,0.85) 100%)",
    bankCardBorder: isLight ? "1px solid #7dd3fc" : "1px solid rgba(56,189,248,0.35)",
    bankLabelText: isLight ? "#64748b" : "#94a3b8",
    bankValText: isLight ? "#0f172a" : "#f8fafc",
    bankMonoText: isLight ? "#0284c7" : "#38bdf8",
    bankSubCardBg: isLight ? "rgba(255,255,255,0.85)" : "rgba(10,16,28,0.7)",
    bankSubCardBorder: isLight ? "1px solid #bae6fd" : "1px solid rgba(56,189,248,0.25)",
    bankDivider: isLight ? "1px solid #bae6fd" : "1px solid rgba(56,189,248,0.25)",
    signLabelText: isLight ? "#64748b" : "#94a3b8",
    signNameText: isLight ? "#0f172a" : "#f8fafc",
    signLineBorder: isLight ? "2px solid #0284c7" : "2px solid rgba(56,189,248,0.4)",
    signClientLine: isLight ? "2px solid #cbd5e1" : "2px solid rgba(148,163,184,0.35)",
    signTitleText: isLight ? "#0284c7" : "#38bdf8",
    footerBg: isLight ? "#f8fafc" : "rgba(10,16,28,0.95)",
    footerBorder: isLight ? "1px solid #e2e8f0" : "1px solid rgba(255,255,255,0.08)",
    footerText: isLight ? "#64748b" : "#64748b",
  };

  return (
    <div
      className="makc-page makc-page-dynamic"
      style={{
        background: t.docBg,
        color: t.docText,
        fontFamily: FONT,
        padding: 0,
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Enforce ui-sans-serif on every text in this page */}
      <style>{`.makc-page-dynamic, .makc-page-dynamic * { font-family: ${FONT} !important; }`}</style>
      {/* ─── HEADER ─── */}
      <div
        className="makc-doc-header"
        style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          padding: "20px 36px 14px",
          borderBottom: t.headerBorder,
          // background: t.headerBg,
        }}
      >
        <div>
          <p style={{ fontSize: "9px", fontWeight: 800, letterSpacing: "0.22em", color: t.badgeText, textTransform: "uppercase", margin: 0, marginBottom: "3px" }}>
            ✦ Commercial Proposal &amp; Schedule
          </p>
          <h2 style={{ fontSize: "22px", fontWeight: 900, margin: 0, letterSpacing: "-0.02em", color: t.titleText }}>
            Scope of Work
          </h2>
          <p style={{ fontSize: "10px", color: t.subtitleText, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", margin: "3px 0 0" }}>
            {hidePricing ? "Itemized Scope · Milestones" : "Itemized Scope · Pricing · Milestones"}
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div style={{ textAlign: "right" }}>
            <span style={{ fontSize: "8px", color: t.refLabel, display: "block", textTransform: "uppercase", letterSpacing: "0.09em", fontWeight: 600 }}>Proposal Ref</span>
            <span style={{ fontSize: "13px", fontWeight: 800, color: t.refNo, fontFamily: FONT }}>#{quotationNo}</span>
          </div>
          {/* Logo only — transparent asset, no box/background/border/shadow anywhere */}
          <img src={logoImg} alt="MAKc" style={{ height: "52px", objectFit: "contain", display: "block", background: "transparent", backgroundColor: "transparent", border: "none", boxShadow: "none", outline: "none" }} />
        </div>
      </div>

      {/* ─── MAIN CONTENT ─── */}
      <div className="makc-doc-content" style={{ padding: "20px 36px", display: "flex", flexDirection: "column", gap: "18px" }}>

        {/* ── SECTION 1: Itemized Scope Schedule ── */}
        <div>
          <SectionHeading
            number="01"
            title="Itemized Scope Schedule"
            subtitle={`${items.length} products configured across property zones with specifications${hidePricing ? "" : ", pricing"} & warranty`}
            isLight={isLight}
          />

          {/* ── One category card per application (e.g. Smart Switches, Door Automation).
              Each card: ONE dark category header → column headers → ONE floor
              subheader per floor → continuous rows with Area/Room as a column.
              Rooms with multiple products use rowspan so the room name
              appears once per group. ── */}
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {groupEntries.map((group, gi) => {
              const isSwitchGroup = /switch/i.test(group.title || "");
              const hasFinish =
                isSwitchGroup ||
                group.floors.some((f) =>
                  f.areas.some((a) =>
                    a.items.some((it) => it.finish && it.finish !== "-")
                  )
                );
              const appTotal = group.floors
                .flatMap((f) => f.areas)
                .flatMap((a) => a.items)
                .reduce((sum, it) => sum + (Number(it.totalPrice) || 0), 0);
              return (
                <div
                  key={gi}
                  style={{
                    border: t.cardBorder,
                    borderBottom: t.cardBorder,
                    borderRadius: "10px",
                    overflow: "hidden",
                    background: t.cardBg,
                    boxShadow: t.cardShadow,
                  }}
                >
                  {/* MAIN category header — rendered once per application */}
                  <QuotationCategoryHeader title={group.title} />

                  {/* Fluid table — fills the section width with wrapping text,
                    so no per-section scrollbar is needed on any screen size */}
                  <div className="makc-doc-table-wrap">
                    <table className="makc-proposal-table" style={{ width: "100%", borderCollapse: "collapse", borderStyle: "hidden", tableLayout: "auto" }}>
                      <thead style={{ background: "#eaf0f7" }}>
                        <tr>
                          <TH align="center" width="4%" isLight={isLight} nowrap>S.No</TH>
                          <TH align="center" width={hasFinish ? "11%" : "12%"} isLight={isLight}>Area / Room</TH>
                          <TH width={hasFinish ? "20%" : "23%"} isLight={isLight}>Product / System Specification</TH>
                          <TH align="center" width="6%" isLight={isLight}>Qty</TH>
                          {!hidePricing && (
                            <>
                              <TH align="right" width={hasFinish ? "10%" : "11%"} isLight={isLight}>Unit Price</TH>
                              <TH align="right" width={hasFinish ? "10%" : "11%"} isLight={isLight}>Total Price</TH>
                            </>
                          )}
                          {/* Finish column — shows category finish data directly as text */}
                          {hasFinish && (
                            <TH align="center" width="10%" isLight={isLight}>Finish</TH>
                          )}
                          <TH align="left" width="1%" isLight={isLight} nowrap>Brand</TH>
                          <TH align="center" width={hasFinish ? "10%" : "11%"} isLight={isLight}>Warranty</TH>
                          <TH align="left" width={hasFinish ? "10%" : "7%"} isLight={isLight}>Remarks</TH>
                          <TH align="center" width="60px" isLight={isLight} nowrap>Image</TH>
                        </tr>
                      </thead>
                      <tbody>
                        {group.floors.map((floor, fi) => (
                          <React.Fragment key={fi}>
                            {/* FLOOR subheader — rendered once per floor */}
                            {floor.name !== "" && (
                              <tr style={{ background: "#d7e9f7" }} className="break-inside-avoid">
                                <FloorSectionHeader
                                  floorName={floor.name}
                                  colSpan={(hasFinish ? 11 : 10) - (hidePricing ? 2 : 0)}
                                />
                              </tr>
                            )}
                            {floor.areas.map((area, ai) => (
                              <React.Fragment key={ai}>
                                {area.items.map((item, idx) => (
                                  <tr
                                    key={idx}
                                    className="break-inside-avoid"
                                    style={{
                                      background: idx % 2 === 0 ? "transparent" : t.rowZebraBg,
                                    }}
                                  >
                                    <TD isLight={isLight} align="center" style={{ fontWeight: 700, color: t.notesText, fontSize: "10.5px" }}>
                                      {item.serial ?? "-"}
                                    </TD>
                                    {/* AREA/ROOM column — room name rendered once per
                                      area group via rowspan; subsequent product
                                      rows of the same room omit this cell */}
                                    {idx === 0 && (
                                      <TD
                                        isLight={isLight}
                                        align="center"
                                        rowSpan={area.items.length > 1 ? area.items.length : undefined}
                                        style={{
                                          fontWeight: 700,
                                          color: t.productText,
                                          fontSize: "11px",
                                          verticalAlign: "middle",
                                          textAlign: "center",
                                          background: "#ffffff",
                                        }}
                                      >
                                        {area.name}
                                      </TD>
                                    )}
                                    <TD isLight={isLight} style={{ fontWeight: 500, color: t.productText, fontSize: "11px" }}>
                                      <span>{item.product}</span>
                                    </TD>
                                    <TD isLight={isLight} align="center" style={{ fontWeight: 800, color: t.qtyText, fontSize: "11.5px" }}>
                                      {item.quantity}
                                    </TD>
                                    {!hidePricing && (
                                      <>
                                        <TD isLight={isLight} align="right" style={{ color: t.unitPriceText, fontSize: "11px", fontWeight: 500 }}>
                                          {formatMoney(item.price)}
                                        </TD>
                                        <TD isLight={isLight} align="right" style={{ fontWeight: 800, color: t.totalAmountText, fontSize: "11.5px" }}>
                                          {formatMoney(item.totalPrice)}
                                        </TD>
                                      </>
                                    )}
                                    {/* Finish cell — category finish as text (set via Categories selection) */}
                                    {hasFinish && (
                                      <TD isLight={isLight} align="center" style={{ fontWeight: 600, color: t.brandText, fontSize: "10.5px" }}>
                                        {item.finish && item.finish !== "-" ? item.finish : "-"}
                                      </TD>
                                    )}
                                    <TD isLight={isLight} align="left" style={{ fontWeight: 700, color: t.brandText, fontSize: "11px", whiteSpace: "nowrap" }}>
                                      {item.brand || "-"}
                                    </TD>
                                    <TD isLight={isLight} align="center" style={{ fontWeight: 700, color: t.warrantyText, fontSize: "11px" }}>
                                      {formatWarranty(item.warranty)}
                                    </TD>
                                    <TD isLight={isLight} align="left" style={{ color: t.notesText, fontSize: "10px", fontWeight: 500 }}>
                                      {item.remarks || "-"}
                                    </TD>
                                    <TD isLight={isLight} align="center" style={{ width: "60px" }}>
                                      {item.productImage ? (
                                        <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
                                          <ProductThumbnail src={item.productImage} size={32} />
                                        </div>
                                      ) : (
                                        "-"
                                      )}
                                    </TD>
                                  </tr>
                                ))}
                              </React.Fragment>
                            ))}
                          </React.Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {/* Per-service total — shown for every application (hidden in no-price PDF) */}
                  {!hidePricing && (
                    <div
                      className="break-inside-avoid"
                      style={{
                        display: "flex", justifyContent: "space-between", alignItems: "center",
                        padding: "8px 18px",
                        background: "#f1f5f9",
                        borderTop: "1px solid #475569",
                      }}
                    >
                      <span style={{ fontSize: "11px", fontWeight: 800, color: "#1e4a7a", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                        Total {group.title}
                      </span>
                      <span style={{ fontSize: "13px", fontWeight: 900, color: "#0284c7" }}>
                        {formatMoney(appTotal)}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Totals Summary Card (full width) — omitted entirely in no-price PDF */}
          {!hidePricing && (
          <div style={{ marginTop: "14px" }}>
            <div
              className="break-inside-avoid"
              style={{
                width: "100%",
                background: t.summaryCardBg,
                border: t.summaryCardBorder,
                borderRadius: "12px",
                padding: "14px 18px",
                boxShadow: t.summaryCardShadow,
              }}
            >
              <div
                className="makc-summary-grid"
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr 1fr",
                  gap: "10px",
                }}
              >
                {[
                  { label: "Grand Total", value: formatMoney(grandTotal), color: t.summaryRowVal },
                  {
                    label: `Consultancy & Design (${deriveFeePercentage(consultancyFee, grandTotal, 5)}%)`,
                    value: formatMoney(consultancyFee),
                    color: t.summaryRowSubVal,
                  },
                  {
                    label: `Installation (${deriveFeePercentage(installationFee, grandTotal, 10)}%)`,
                    value: formatMoney(installationFee),
                    color: t.summaryRowSubVal,
                  },
                ].map((row, i) => (
                  <div
                    key={i}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "4px",
                      fontSize: "10px",
                      padding: "10px 12px",
                      border: t.summaryRowBorder,
                      borderRadius: "8px",
                    }}
                  >
                    <span style={{ color: t.summaryRowLabel }}>{row.label}</span>
                    <span style={{ fontWeight: 800, fontSize: "13px", color: row.color }}>{row.value}</span>
                  </div>
                ))}
              </div>
              {discountAmount > 0 && (
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    paddingTop: "10px",
                    marginTop: "10px",
                    borderTop: t.summaryRowBorder,
                    fontSize: "10px",
                  }}
                >
                  <span style={{ color: t.summaryRowLabel, fontWeight: 700 }}>
                    Discount ({discountPct}%)
                  </span>
                  <span style={{ color: t.warrantyText, fontWeight: 800, fontSize: "13px" }}>
                    − {formatMoney(discountAmount)}
                  </span>
                </div>
              )}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingTop: "12px",
                  marginTop: "12px",
                  borderTop: t.summaryRowBorder,
                }}
              >
                <span
                  style={{
                    fontSize: "10.5px",
                    fontWeight: 800,
                    color: t.netValLabel,
                    textTransform: "uppercase",
                    letterSpacing: "0.04em",
                  }}
                >
                  Net Project Value
                </span>
                <span
                  style={{
                    fontSize: "18px",
                    fontWeight: 900,
                    color: t.netValText,
                    letterSpacing: "-0.01em",
                    textShadow: isLight ? "none" : "0 0 12px rgba(56,189,248,0.3)",
                  }}
                >
                  {formatMoney(netTotal)}
                </span>
              </div>
              <p style={{ fontSize: "8px", color: t.notesText, margin: "6px 0 0", textAlign: "right" }}>
                All prices inclusive of applicable taxes, product, delivery and installation.
              </p>
            </div>
          </div>
          )}
        </div>

        {/* ── SECTION 2: Payment Milestones ── */}
        <div>
          <SectionHeading number="02" title="Payment Milestones" subtitle="Structured payment schedule for seamless project execution" isLight={isLight} />

          <div
            className="makc-milestones-grid"
            style={{
              display: "grid",
              gridTemplateColumns: `repeat(${Math.max(paymentRows.length, 1)}, minmax(0, 1fr))`,
              gap: "10px",
            }}
          >
            {paymentRows.map((pay, i) => (
              <div
                key={i}
                className="break-inside-avoid"
                style={{
                  background: t.milestoneCardBg,
                  border: t.milestoneBorder,
                  borderRadius: "12px", padding: "12px 10px",
                  textAlign: "center",
                  boxShadow: t.cardShadow,
                }}
              >
                <div style={{ fontSize: "22px", fontWeight: 900, color: t.milestonePctText, lineHeight: 1 }}>{pay.percentage}</div>
                <div style={{ fontSize: "9.5px", fontWeight: 800, color: t.milestoneLabelText, margin: "5px 0 3px" }}>{pay.label}</div>
                {!hidePricing && (
                  <div style={{ fontSize: "11.5px", fontWeight: 700, color: t.milestoneAmtText }}>{formatMoney(pay.amount)}</div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* ── SECTION 3: Bank Details ── */}
        <div>
          <SectionHeading number="03" title="Bank Transfer Details" subtitle="NEFT / RTGS / IMPS & UPI payment information" isLight={isLight} />

          <div
            className="break-inside-avoid makc-bank-card"
            style={{
              background: t.bankCardBg,
              border: t.bankCardBorder,
              borderRadius: "12px",
              padding: "16px 20px",
              display: "grid",
              gridTemplateColumns: "1.15fr 0.85fr",
              gap: "24px",
              boxShadow: t.cardShadow,
            }}
          >
            {/* Left Column: Direct Bank Transfer */}
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <Building2 style={{ width: "14px", height: "14px", color: t.bankMonoText }} />
                <span
                  style={{
                    fontSize: "10px",
                    fontWeight: 800,
                    textTransform: "uppercase",
                    letterSpacing: "0.07em",
                    color: t.bankValText,
                  }}
                >
                  Direct Bank Transfer (NEFT / RTGS / IMPS)
                </span>
              </div>

              <div
                className="makc-bank-grid"
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "10px 18px",
                }}
              >
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: "8px", color: t.bankLabelText, textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 600, marginBottom: "2px" }}>
                    Account Name
                  </span>
                  <span style={{ fontSize: "11px", fontWeight: 800, color: t.bankValText }}>
                    MAKc Automation and Solutions LLP
                  </span>
                </div>

                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: "8px", color: t.bankLabelText, textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 600, marginBottom: "2px" }}>
                    Bank Name
                  </span>
                  <span style={{ fontSize: "11px", fontWeight: 800, color: t.bankValText }}>
                    ICICI Bank
                  </span>
                </div>

                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: "8px", color: t.bankLabelText, textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 600, marginBottom: "2px" }}>
                    Account Number
                  </span>
                  <span style={{ fontSize: "13px", fontWeight: 800, fontFamily: FONT, color: t.bankMonoText, letterSpacing: "0.04em" }}>
                    736505000019
                  </span>
                </div>

                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: "8px", color: t.bankLabelText, textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 600, marginBottom: "2px" }}>
                    IFSC Code
                  </span>
                  <span style={{ fontSize: "13px", fontWeight: 800, fontFamily: FONT, color: t.bankMonoText, letterSpacing: "0.04em" }}>
                    ICIC0007365
                  </span>
                </div>
              </div>
            </div>

            {/* Right Column: UPI & Payment Note */}
            <div
              className="makc-bank-upi-pane"
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                paddingLeft: "20px",
                borderLeft: t.bankDivider,
                gap: "10px",
              }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "6px" }}>
                  <Smartphone style={{ width: "14px", height: "14px", color: t.bankMonoText }} />
                  <span
                    style={{
                      fontSize: "10px",
                      fontWeight: 800,
                      textTransform: "uppercase",
                      letterSpacing: "0.07em",
                      color: t.bankValText,
                    }}
                  >
                    UPI &amp; Instant Payment
                  </span>
                </div>

                {/* Highlighted UPI Box */}
                <div
                  style={{
                    background: t.bankSubCardBg,
                    border: t.bankSubCardBorder,
                    borderRadius: "8px",
                    padding: "8px 12px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "2px",
                  }}
                >
                  <span style={{ fontSize: "7.5px", color: t.bankLabelText, textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 700 }}>
                    UPI VPA ID
                  </span>
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: 800,
                      fontFamily: FONT,
                      color: t.bankMonoText,
                      letterSpacing: "0.02em",
                      wordBreak: "break-all",
                    }}
                  >
                    makcautomationandsolutionsllp.9324226077.ibz@icici
                  </span>
                </div>
              </div>

              {/* Supported apps & verification tip */}
              <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                <span style={{ fontSize: "8px", color: t.bankLabelText, fontWeight: 600, letterSpacing: "0.02em" }}>
                  Accepted on all UPI apps: <strong style={{ color: t.bankValText }}>GPay · PhonePe · Paytm · BHIM</strong>
                </span>
                <span style={{ fontSize: "8px", color: t.notesText, fontStyle: "italic", lineHeight: 1.3 }}>
                  Please share transaction reference / UTR upon transfer for swift booking confirmation.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ── Signature Block ── */}
        <div
          className="break-inside-avoid makc-sign-grid"
          style={{
            paddingTop: "28px",
            paddingBottom: "12px",
            display: "grid", gridTemplateColumns: "1fr 1fr", gap: "32px",
          }}
        >
          {/* Company Authorised */}
          <div>
            <p style={{ fontSize: "8.5px", color: t.signLabelText, textTransform: "uppercase", letterSpacing: "0.08em", margin: "0 0 4px", fontWeight: 600 }}>
              Prepared &amp; Authorised By
            </p>
            <p style={{ fontSize: "11.5px", fontWeight: 800, color: t.signNameText, margin: "0 0 32px" }}>
              MAKc Automation and Solutions LLP
            </p>
            <div style={{ borderBottom: t.signLineBorder, width: "170px" }} />
            <p style={{ fontSize: "8.5px", color: t.signTitleText, marginTop: "4px", fontWeight: 600 }}>
              Authorized Signatory
            </p>
          </div>

          {/* Client Acceptance */}
          <div className="makc-sign-client" style={{ textAlign: "right" }}>
            <p style={{ fontSize: "8.5px", color: t.signLabelText, textTransform: "uppercase", letterSpacing: "0.08em", margin: "0 0 4px", fontWeight: 600 }}>
              Client Acceptance Signature
            </p>
            <p style={{ fontSize: "11.5px", fontWeight: 800, color: t.signNameText, margin: "0 0 32px" }}>{clientName}</p>
            <div style={{ borderBottom: t.signClientLine, width: "170px", marginLeft: "auto" }} />
            <p style={{ fontSize: "8.5px", color: t.signLabelText, marginTop: "4px", fontWeight: 500 }}>
              Signature &amp; Date
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}

