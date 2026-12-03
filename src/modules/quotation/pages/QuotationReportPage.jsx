import React, { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import LoadingBar from "@/components/loader/loading-bar";
import {
  useQuotationQuery,
  useRevQuotationQuery,
  useGetProductsForQuotationQuery,
} from "../hooks/useQuotation";
import { useProjectQuery, useRevProjectQuery } from "../../project/hooks/useProject";
import { useActiveFloorsQuery } from "../../floor/hooks/useFloor";
import { useActiveAreasQuery } from "../../area/hooks/useArea";
import { useActiveServicesQuery } from "../../service/hooks/useService";
import { useActiveBrandsQuery } from "../../brand/hooks/useBrand";
import { useBuyerQuery } from "../../buyer/hooks/useBuyer";
import { useActivePropertiesQuery } from "../../property/hooks/useProperty";
import { useActiveCategoriesQuery } from "../../category/hooks/useCategory";
import {
  useActiveSalesTeamQuery,
  useSalesTeamMemberQuery,
} from "../../sales-team/hooks/useSalesTeam";
import { getSalesTeamMemberId } from "../../sales-team/api/salesTeamApi";

import ReportHeaderActions from "../components/report/ReportHeaderActions";
import CoverPage, { HERO_BG_URL } from "../components/report/CoverPage";
import AboutWhyPage from "../components/report/AboutWhyPage";
import DynamicProposalDocument from "../components/report/DynamicProposalDocument";
import CompactTableView from "../components/report/CompactTableView";
import {
  buildClientFilenamePart,
  createStyledQuotationWorkbook,
  downloadBlob,
} from "@/app/reports/quotation-xlsx";
import { calculateMilestoneAmounts } from "@/utils/milestoneUtils";
import { deriveDiscountPct } from "@/utils/discountUtils";
import { resolveProductImageUrl } from "@/utils/productImageUtils";
import { isQuotationOwnedByUser, isSalesUser } from "@/utils/permissions";


const headers = [
  "S.No",
  "Application",
  "Floor",
  "Area",
  "Product",
  "Module",
  "Quantity",
  "Total Price",
  "Finish",
  "Brand",
  "Warranty",
  "Remarks",
  "Image",
];

const formatMoney = (value) => {
  if (value === "" || value === null || value === undefined) return "-";
  const number = Number(value);
  if (Number.isNaN(number)) return value;
  const hasDecimals = Math.abs(number % 1) > 0.001;
  // Non-breaking space keeps the ₹ symbol and amount on one line, so totals
  // align consistently even in narrow price columns.
  return `₹\u00A0${number.toLocaleString("en-IN", {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
};

const toOptionalAmount = (value) => {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const toPercentage = (value, fallback) => {
  if (value === "" || value === null || value === undefined) return fallback;
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

// Bright white villa hero (covers ~72% of the cover page background)
const MOCK_IMAGES = {
  coverBg: HERO_BG_URL,
  page2Hero:
    "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?q=80&w=1600&auto=format&fit=crop",
};

export default function QuotationReportPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isRevised = searchParams.get("type") === "rev";
  // Project mode: Projects list "View Report" bhejta hai (?type=project) taaki
  // PROJECT id se project record khule — warna same numeric id wala QUOTATION
  // khul jata hai (ids alag sequences hai, e.g. project 5 = XYZ, quotation 5 = Manjunath).
  const isProject = searchParams.get("type") === "project";
  const isRevProject = searchParams.get("type") === "rev-project";
  const docLabel = isProject || isRevProject ? "Project" : "Quotation";
  const [viewMode, setViewMode] = useState("presentation"); // 'presentation' | 'table'
  // Transient mode for the "PDF (No Price)" action — hides every monetary value
  // (rates, totals, net project cost, milestone amounts) only while printing.
  const [hidePricing, setHidePricing] = useState(false);
  // Cover photo white veil strength (0–100 %) — preview and PDF/print are
  // independent so the exported document can differ from the on-screen view.
  const [coverPreviewOverlay, setCoverPreviewOverlay] = useState(95);
  const [coverPdfOverlay, setCoverPdfOverlay] = useState(80);
  // Prepared-by selection (defaults to the logged-in member, else first active member)
  const [preparedById, setPreparedById] = useState("");
  // Logged-in user (fallback for "Prepared By")
  const authUser = useSelector((state) => state.auth?.user);

  // Sales team members for the Prepared By dropdown — GET /panel-fetch-sales-team
  // (endpoint already returns active members, so no extra status filter).
  const { data: salesTeamData } = useActiveSalesTeamQuery();
  const activeMembers = (() => {
    const payload = salesTeamData?.data ?? salesTeamData;
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    const keys = ["members", "sales_team", "salesTeam", "list", "records"];
    for (const key of keys) {
      if (Array.isArray(payload?.[key])) return payload[key];
    }
    return [];
  })();
  const preparedByOptions = activeMembers.map((m) => {
    const apiId = getSalesTeamMemberId(m);
    const fallbackId = m.mobile || m.phone || m.email || m.name || "";
    return {
      id: String(apiId || fallbackId),
      name: m.name || "Sales Team Member",
      phone: m.mobile || m.phone || "",
      email: m.email || "",
      mobile: m.mobile || m.phone || "",
      status: m.status || "Active",
      isApiMember: Boolean(apiId),
    };
  });
  const selectedPreparer = preparedByOptions.find(
    (p) => String(p.id) === String(preparedById)
  );
  const selectedPreparerApiId = selectedPreparer?.isApiMember
    ? selectedPreparer.id
    : "";

  // Keep the dropdown valid once members load. Default to the logged-in member
  // when they exist in the sales team, else the first active member.
  useEffect(() => {
    if (!preparedByOptions.length) return;
    setPreparedById((prev) => {
      if (preparedByOptions.some((p) => String(p.id) === String(prev))) {
        return prev;
      }
      const authEmail = (authUser?.email || "").toLowerCase();
      const authPhone = String(
        authUser?.mobile || authUser?.phone || ""
      ).replace(/\D/g, "");
      const loggedInMember = preparedByOptions.find((p) => {
        const memberEmail = (p.email || "").toLowerCase();
        const memberPhone = (p.phone || "").replace(/\D/g, "");
        return (
          (authEmail && memberEmail === authEmail) ||
          (authPhone &&
            memberPhone &&
            memberPhone.slice(-10) === authPhone.slice(-10))
        );
      });
      return loggedInMember?.id || preparedByOptions[0].id;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [salesTeamData, authUser]);

  // Queries
  const { data: parentData, isLoading: parentLoading } = useQuotationQuery(
    id,
    !isRevised && !isProject && !isRevProject
  );
  const { data: revData, isLoading: revLoading } = useRevQuotationQuery(
    id,
    isRevised
  );
  const { data: projectData, isLoading: projectLoading } = useProjectQuery(
    id,
    isProject
  );
  const { data: revProjectData, isLoading: revProjectLoading } = useRevProjectQuery(
    id,
    isRevProject
  );
  const { data: floorsData, isLoading: floorsLoading } = useActiveFloorsQuery();
  const { data: areasData, isLoading: areasLoading } = useActiveAreasQuery();
  const { data: servicesData, isLoading: servicesLoading } =
    useActiveServicesQuery();
  const { data: brandsData, isLoading: brandsLoading } = useActiveBrandsQuery();
  const { data: propertiesData, isLoading: propertiesLoading } =
    useActivePropertiesQuery();
  const { data: categoriesData, isLoading: categoriesLoading } =
    useActiveCategoriesQuery();
  const { data: selectedPreparerData } = useSalesTeamMemberQuery(
    selectedPreparerApiId,
    Boolean(selectedPreparerApiId)
  );

  const quotationDetail = isRevProject
    ? revProjectData?.data
    : isProject
      ? projectData?.data
      : isRevised
        ? revData?.data
        : parentData?.data;

  useEffect(() => {
    if (isProject || isRevProject || !isSalesUser(authUser) || !quotationDetail) return;
    if (!isQuotationOwnedByUser(quotationDetail, authUser)) {
      navigate("/quotation-list", { replace: true });
    }
  }, [isProject, authUser, quotationDetail, navigate]);

  useEffect(() => {
    if (!quotationDetail) return;

    // Auto-select Prepared By from the quotation record.
    // Prefer quotation_prepared_id; else fall back to matching prepared_name /
    // prepared_email / prepared_mobile against the sales team options.
    const preparedId = quotationDetail.quotation_prepared_id?.toString();
    const preparedName = quotationDetail.prepared_name || "";
    const preparedEmail = quotationDetail.prepared_email || "";
    const preparedMobile = quotationDetail.prepared_mobile || "";

    let matchId = null;
    if (preparedId) {
      matchId = preparedByOptions.find((p) => String(p.id) === String(preparedId))?.id;
    }
    if (!matchId && (preparedName || preparedEmail || preparedMobile)) {
      matchId =
        preparedByOptions.find((p) => {
          const pEmail = (p.email || "").toLowerCase();
          const pPhone = (p.phone || "").replace(/\D/g, "");
          const pName = (p.name || "").toLowerCase();
          return (
            (preparedEmail && pEmail === preparedEmail.toLowerCase()) ||
            (preparedMobile &&
              pPhone &&
              pPhone.slice(-10) === preparedMobile.replace(/\D/g, "").slice(-10)) ||
            (preparedName && pName === preparedName.toLowerCase())
          );
        })?.id;
    }

    if (matchId && String(preparedById) !== String(matchId)) {
      setPreparedById(matchId);
    }
  }, [quotationDetail, preparedByOptions, preparedById]);

  // Buyer lookup — fetch the buyer record so name / mobile / address are available
  const buyerId = quotationDetail?.quotation_buyer_id;
  const needsBuyerFetch = Boolean(buyerId);
  const { data: buyerData, isLoading: buyerLoading } = useBuyerQuery(
    buyerId,
    needsBuyerFetch
  );
  const buyer = buyerData?.data || {};

  // Client name — the API exposes `buyer_name` (see QuotationListPage),
  // not `client_name`, which is why the old lookup always hit the fallback.
  const resolvedClientName =
    quotationDetail?.buyer_name ||
    buyer?.buyer_name ||
    quotationDetail?.buyer?.buyer_name ||
    quotationDetail?.client_name ||
    quotationDetail?.lead_name ||
    quotationDetail?.customer_name ||
    "";
  const clientName = resolvedClientName || "Valued Client";

  // Set document title to client name so browser Save-as-PDF uses it as filename
  useEffect(() => {
    return () => {
      document.title = "MAKc";
    };
  }, []);

  useEffect(() => {
    const cleanName = resolvedClientName
      .replace(/[\\/:*?"<>|]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    document.title = cleanName || "MAKc";
  }, [resolvedClientName]);

  const { data: productsData, isLoading: productsLoading } =
    useGetProductsForQuotationQuery(
      quotationDetail?.quotation_category_id,
      quotationDetail?.quotation_service_id,
      Boolean(
        quotationDetail?.quotation_category_id &&
        quotationDetail?.quotation_service_id
      )
    );

  const isLoading =
    (!isRevised && !isProject && !isRevProject && parentLoading) ||
    (isRevised && revLoading) ||
    (isProject && projectLoading) ||
    (isRevProject && revProjectLoading) ||
    floorsLoading ||
    areasLoading ||
    servicesLoading ||
    brandsLoading ||
    productsLoading ||
    propertiesLoading ||
    categoriesLoading ||
    (needsBuyerFetch && buyerLoading);

  if (isLoading) return <LoadingBar />;

  if (!quotationDetail) {
    return (
      <div className="p-8 text-center space-y-4">
        <p className="text-red-500 font-semibold">{docLabel} not found.</p>
        <Button variant="outline" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Back
        </Button>
      </div>
    );
  }

  const rawSubs = quotationDetail.subs || [];
  const subs = [...rawSubs].sort((a, b) => {
    const sA =
      a.quotation_sub_sort !== null &&
        a.quotation_sub_sort !== undefined &&
        a.quotation_sub_sort !== ""
        ? Number(a.quotation_sub_sort)
        : a.project_sub_sort !== null &&
          a.project_sub_sort !== undefined &&
          a.project_sub_sort !== ""
          ? Number(a.project_sub_sort)
          : null;
    const sB =
      b.quotation_sub_sort !== null &&
        b.quotation_sub_sort !== undefined &&
        b.quotation_sub_sort !== ""
        ? Number(b.quotation_sub_sort)
        : b.project_sub_sort !== null &&
          b.project_sub_sort !== undefined &&
          b.project_sub_sort !== ""
          ? Number(b.project_sub_sort)
          : null;

    if (sA !== null && sB !== null) return sA - sB;
    if (sA !== null) return -1;
    if (sB !== null) return 1;
    return (Number(a.id) || 0) - (Number(b.id) || 0);
  });
  const floors = floorsData?.data || [];
  const areas = areasData?.data || [];
  const services = servicesData?.data || [];
  const products = productsData?.data || [];
  const brands = brandsData?.data || [];
  const categories = categoriesData?.data || [];

  // Helper mappings
  const getFloorName = (fid) =>
    floors.find((f) => f.id?.toString() === fid?.toString())?.property_floor ||
    "-";
  const getAreaName = (aid) =>
    areas.find((a) => a.id?.toString() === aid?.toString())?.property_area ||
    "-";
  const getServiceName = (sid) =>
    services.find((s) => s.id?.toString() === sid?.toString())?.service_name ||
    "-";
  const getProductDetails = (pid) =>
    products.find((p) => p.id?.toString() === pid?.toString());

  // Build items array
  // Sub key normalization: project subs me project_sub_* keys hoti hai
  // (converted me dono sets hoti hai) — quotation_sub_* par fallback.
  const subVal = (sub, base) =>
    sub[`project_sub_${base}`] ?? sub[`quotation_sub_${base}`];
  const items = subs.map((sub, idx) => {
    const prodDetails = getProductDetails(subVal(sub, "product_id"));
    const productImage = resolveProductImageUrl(
      prodDetails,
      productsData?.image_url
    );
    const brandName =
      brands.find((b) => b.id?.toString() === prodDetails?.brand_id?.toString())
        ?.brand_name || "-";
    const warranty = prodDetails?.product_warranty || "-";
    const appName = getServiceName(subVal(sub, "service_id"));
    const floorName = getFloorName(subVal(sub, "floor_id"));
    const areaName = getAreaName(subVal(sub, "area_id"));
    const moduleName =
      subVal(sub, "product_module") ||
      sub.product_module ||
      prodDetails?.product_module ||
      "";
    const baseProductName =
      prodDetails?.product_name || sub.product_name || "Product ID: " + subVal(sub, "product_id");
    const productName =
      moduleName && !baseProductName.startsWith(`${moduleName} - `)
        ? `${moduleName} - ${baseProductName}`
        : baseProductName;

    // Resolve category/finish selected under categories
    const categoryObj = categories.find(
      (c) =>
        c.id?.toString() === prodDetails?.category_id?.toString() ||
        c.id?.toString() === sub.quotation_category_id?.toString() ||
        c.id?.toString() === sub.project_category_id?.toString()
    );
    const finishName =
      categoryObj?.category_name ||
      prodDetails?.category_name ||
      sub.category_name ||
      quotationDetail.quotation_category_name ||
      "-";

    return {
      __idx: idx,
      serial: Number(subVal(sub, "sort")) || idx + 1,
      type: "item",
      application: appName,
      floor: floorName,
      area: areaName,
      product: productName,
      productImage,
      module: sub.product_module || subVal(sub, "product_module") || "-",
      quantity: Number(subVal(sub, "quantity")) || 0,
      price: Number(subVal(sub, "price")) || 0,
      totalPrice: Number(subVal(sub, "amount")) || 0,
      finish: finishName,
      brand: brandName,
      warranty: warranty,
      remarks:
        subVal(sub, "notes") ||
        quotationDetail?.quotation_remarks ||
        quotationDetail?.project_remarks ||
        "",
      notes: subVal(sub, "notes") || `${floorName} - ${areaName}`,
    };
  });

  // Table rows with section summaries
  const tableRows = [];
  const groupedByApp = {};
  items.forEach((item) => {
    if (!groupedByApp[item.application]) {
      groupedByApp[item.application] = [];
    }
    groupedByApp[item.application].push(item);
  });

  let grandTotal = 0;
  Object.keys(groupedByApp).forEach((appName) => {
    const appItems = groupedByApp[appName];
    appItems.forEach((item) => {
      tableRows.push(item);
    });

    const appTotal = appItems.reduce((sum, item) => sum + item.totalPrice, 0);
    grandTotal += appTotal;

    tableRows.push({
      type: "summary",
      label: `Total ${appName}`,
      totalPrice: appTotal,
    });
  });

  // Totals — taxes are inclusive, so Net = Grand + Consultancy + Installation.
  // Display only the values saved by the backend; never apply client-side
  // defaults when the API explicitly returns 0.
  const legacyConsultancyDesign =
    (Number(quotationDetail.quotation_design_amount) || 0) +
    (Number(quotationDetail.quotation_consultation_amount) || 0);
  const storedConsultancyDesign =
    toOptionalAmount(quotationDetail.quotation_consultancy_design) ??
    toOptionalAmount(quotationDetail.project_consultancy_design);
  const storedInstallationAmount =
    toOptionalAmount(quotationDetail.quotation_installation_amount) ??
    toOptionalAmount(quotationDetail.project_installation_amount);

  const consultancyFee =
    storedConsultancyDesign ??
    (legacyConsultancyDesign > 0 ? legacyConsultancyDesign : 0);
  const installationFee = storedInstallationAmount ?? 0;
  const discountAmount = Math.max(
    0,
    toOptionalAmount(
      quotationDetail.quotation_discount_amount ??
      quotationDetail.project_discount_amount
    ) ?? 0
  );
  const discountPct = deriveDiscountPct(grandTotal, discountAmount);

  const netTotal =
    grandTotal + consultancyFee + installationFee - discountAmount;

  // Location — prefer the property, then the buyer's address.
  const projectAddress =
    quotationDetail.property_address ||
    quotationDetail.property_name ||
    quotationDetail.property?.property_address ||
    buyer.buyer_address ||
    quotationDetail.buyer?.buyer_address ||
    quotationDetail.address ||
    "Bangalore, India";

  // Property Type
  const properties = propertiesData?.data || [];
  const propertyObj = properties.find(
    (p) => p.id?.toString() === quotationDetail.quotation_property_id?.toString()
  );
  const propertyType =
    propertyObj?.property ||
    quotationDetail.property_name ||
    quotationDetail.property?.property ||
    quotationDetail.property ||
    quotationDetail.property_type ||
    "-";

  // Client contact number
  const clientPhone =
    quotationDetail.buyer_mobile ||
    quotationDetail.client_phone ||
    quotationDetail.client_mobile ||
    quotationDetail.customer_mobile ||
    quotationDetail.buyer?.buyer_mobile ||
    buyer.buyer_mobile ||
    "-";
  const quotationNo = quotationDetail.quotation_no || quotationDetail.id || "2894";
  const quotationDateRaw =
    quotationDetail.quotation_date_rev ||
    quotationDetail.quotation_date ||
    quotationDetail.created_at;
  const quotationDate = quotationDateRaw
    ? new Date(quotationDateRaw).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    })
    : "August 7, 2026";
  // Prepared-by — follows the header selection, falling back to quotation /
  // logged-in user when no sales-team member matches.
  const selectedPreparerDetail =
    selectedPreparerData?.data?.data || selectedPreparerData?.data || {};
  const contactPerson =
    selectedPreparer?.name ||
    quotationDetail.sales_person ||
    quotationDetail.prepared_by ||
    quotationDetail.created_by_name ||
    quotationDetail.user_name ||
    quotationDetail.employee_name ||
    authUser?.name ||
    "MAKc Automation and Solutions LLP";
  const fallbackPhone =
    quotationDetail.contact_no ||
    quotationDetail.mobile ||
    quotationDetail.phone ||
    authUser?.mobile ||
    authUser?.phone ||
    "";
  const fallbackEmail =
    quotationDetail.contact_email ||
    quotationDetail.email ||
    quotationDetail.created_by_email ||
    quotationDetail.user_email ||
    authUser?.email ||
    "";
  const contactPhone =
    selectedPreparerDetail?.mobile ||
    selectedPreparerDetail?.phone ||
    selectedPreparer?.phone ||
    (!selectedPreparer ? fallbackPhone : "");
  const contactEmail =
    selectedPreparerDetail?.email ||
    selectedPreparer?.email ||
    (!selectedPreparer ? fallbackEmail : "");

  // Milestones sum to the Net Project Value (inclusive of installation).
  // Respect explicit 0% values from the quotation instead of falling back.
  const bookingPct = toPercentage(
    quotationDetail.quotation_booing_confirmation ??
    quotationDetail.quotation_booking_confirmation ??
    quotationDetail.project_booing_confirmation ??
    quotationDetail.project_booking_confirmation,
    30
  );
  const hardwarePct = toPercentage(
    quotationDetail.quotation_hardware ?? quotationDetail.project_hardware,
    60
  );
  const installationPct = toPercentage(
    quotationDetail.quotation_installation ??
    quotationDetail.project_installation,
    10
  );

  const milestoneAmounts = calculateMilestoneAmounts(netTotal, [
    bookingPct,
    hardwarePct,
    installationPct,
  ]);

  const paymentRows = [
    { section: "Payment Cycle", label: "Booking Advance", amount: milestoneAmounts[0], percentage: `${bookingPct}%` },
    { section: "Payment Cycle", label: "Hardware Ordering & Dispatch", amount: milestoneAmounts[1], percentage: `${hardwarePct}%` },
    { section: "Payment Cycle", label: "Installation & Pre-Commissioning", amount: milestoneAmounts[2], percentage: `${installationPct}%` },
  ].filter((row) => parseFloat(row.percentage) > 0);

  // Hero PNG bada hai — print/PDF se pehle ensure karo ki cover image load/decode ho chuki hai
  // (4s timeout, taaki slow network par print block na ho).
  const waitForHeroImage = async () => {
    try {
      const img = new Image();
      img.src = HERO_BG_URL;
      const load = img.decode
        ? img.decode()
        : new Promise((resolve) => {
          img.onload = resolve;
          img.onerror = resolve;
        });
      await Promise.race([
        load.catch(() => { }),
        new Promise((resolve) => setTimeout(resolve, 4000)),
      ]);
    } catch {
      // image load fail ho to bhi print chale
    }
  };

  const handlePrint = async () => {
    await waitForHeroImage();
    window.print();
  };

  // Print/save a scope-only PDF: rates, totals, net project cost and payment
  // amounts are hidden just for this print job, then restored.
  const handlePrintNoPrice = async () => {
    await waitForHeroImage();
    flushSync(() => setHidePricing(true));

    let restored = false;
    const restore = () => {
      if (restored) return;
      restored = true;
      window.removeEventListener("afterprint", restore);
      flushSync(() => setHidePricing(false));
    };
    window.addEventListener("afterprint", restore);

    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    );

    try {
      window.print();
    } finally {
      setTimeout(restore, 1000);
    }
  };

  const handleExportExcel = () => {
    const workbook = createStyledQuotationWorkbook({
      items,
      totals: {
        grandTotal,
        consultancyFee,
        installationFee,
        discountAmount,
        netTotal,
      },
    });
    const safeClientName = buildClientFilenamePart([resolvedClientName]);
    const fileName = safeClientName
      ? `MAKc_${docLabel}_${safeClientName}_${quotationNo}.xlsx`
      : `MAKc_${docLabel}_${quotationNo}.xlsx`;
    downloadBlob(workbook, fileName);
  };

  // No-price PDF drops the total price column from the compact table.
  const reportHeaders = hidePricing
    ? headers.filter((header) => header !== "Total Price")
    : headers;

  // Light-only theme (theme switcher removed)
  const printBgColor = "#ffffff";
  const printFgColor = "#0f172a";
  const previewCardBg = "#ffffff";

  return (
    <div className="quotation-report-root flex-1 space-y-4 p-2 md:p-6 bg-background text-foreground min-h-screen">
      {/* Global CSS for Print & Dynamic Multi-page Pagination */}
      <style>
        {`
          @media print {
            @page {
              size: A4 portrait;
              margin: 0mm;
            }

            /* Hide all CRM layout wrappers, sidebars, headers, footers, buttons */
            header,
            footer,
            nav,
            aside,
            [data-sidebar],
            .quotation-no-print {
              display: none !important;
            }

            html, body, #root,
            [class*="sidebar"], [data-sidebar], [data-sidebar="inset"], [class*="SidebarInset"],
            main, main > div,
            .quotation-report-root, .makc-pdf-container, .makc-print-wrapper {
              background: ${printBgColor} !important;
              color: ${printFgColor} !important;
              margin: 0 !important;
              padding: 0 !important;
              border: none !important;
              box-shadow: none !important;
              width: 100% !important;
              max-width: 100% !important;
              height: auto !important;
              min-height: 0 !important;
              overflow: visible !important;
              transform: none !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            .makc-print-wrapper > * {
              margin-top: 0 !important;
              margin-bottom: 0 !important;
            }
            .makc-page {
              background: ${printBgColor} !important;
              box-shadow: none !important;
              margin: 0 auto !important;
              width: 210mm !important;
              max-width: 210mm !important;
              box-sizing: border-box !important;
              position: relative !important;
              border: 1px solid rgba(0, 0, 0, 0.1) !important;
            }
            .makc-cover-page {
              width: 210mm !important;
              max-width: 210mm !important;
              height: 296mm !important;
              max-height: 296mm !important;
              box-sizing: border-box !important;
              page-break-after: always !important;
              break-after: page !important;
              page-break-inside: avoid !important;
              break-inside: avoid !important;
              overflow: hidden !important;
              border: 1px solid rgba(0, 0, 0, 0.1) !important;
            }
            .makc-cover-page * {
              box-shadow: none !important;
              text-shadow: none !important;
            }
            .makc-about-why-page {
              width: 210mm !important;
              max-width: 210mm !important;
              height: 296mm !important;
              max-height: 296mm !important;
              box-sizing: border-box !important;
              page-break-before: always !important;
              break-before: page !important;
              page-break-after: avoid !important;
              break-after: avoid !important;
              page-break-inside: avoid !important;
              break-inside: avoid !important;
              overflow: hidden !important;
              border: 1px solid rgba(0, 0, 0, 0.1) !important;
            }
            .makc-about-why-page * {
              box-shadow: none !important;
              text-shadow: none !important;
            }
            .makc-print-wrapper > *:last-child {
              page-break-after: avoid !important;
              break-after: avoid !important;
              margin-bottom: 0 !important;
            }
            .makc-page-dynamic {
              min-height: 0 !important;
              height: auto !important;
              page-break-after: auto !important;
              break-after: auto !important;
              overflow: visible !important;
            }
            /* Compact data table: full-width fluid, never A4-constrained */
            .makc-compact-view {
              width: 100% !important;
              max-width: 100% !important;
              overflow: visible !important;
            }
            .break-inside-avoid, tr {
              break-inside: avoid !important;
              page-break-inside: avoid !important;
            }
            /* Print-safe flats: no translucency / blur compositing in PDF export */
            .makc-caption-card {
              background: #ffffff !important;
              backdrop-filter: none !important;
              -webkit-backdrop-filter: none !important;
            }
            h1, h2, h3, h4, [class*="SectionHeading"] {
              break-after: avoid !important;
              page-break-after: avoid !important;
            }
            thead {
              break-after: avoid !important;
              page-break-after: avoid !important;
            }
            /* ── Remarks prominence: reduce other text so remarks print clearly ── */
            .makc-remarks {
              font-weight: 800 !important;
              font-size: 11px !important;
              color: #0f172a !important;
              white-space: normal !important;
              word-break: break-word !important;
              vertical-align: top !important;
            }
            /* Reduce supporting column text so remarks dominate */
            .makc-compact-view .TableCell,
            .makc-compact-view td,
            .makc-compact-view th,
            .makc-proposal-table td,
            .makc-proposal-table th {
              font-size: 8.5px !important;
              color: #64748b !important;
            }
            .makc-compact-view .makc-remarks,
            .makc-proposal-table .makc-remarks {
              font-size: 11px !important;
              color: #0f172a !important;
              font-weight: 300 !important;
            }
            /* Narrow non-remarks columns; remarks takes the leftover width */
            .makc-compact-view th:nth-child(8),
            .makc-compact-view th:nth-child(9),
            .makc-compact-view th:nth-child(10),
            .makc-compact-view th:nth-child(11) {
              width: 6% !important;
              max-width: 6% !important;
              white-space: nowrap !important;
              overflow: hidden !important;
              text-overflow: ellipsis !important;
            }
            .makc-compact-view th.makc-remarks-th,
            .makc-compact-view td.makc-remarks,
            .makc-proposal-table td.makc-remarks {
              width: auto !important;
              max-width: none !important;
              white-space: normal !important;
              overflow: visible !important;
            }
            .makc-compact-view th:last-child,
            .makc-compact-view td:last-child,
            .makc-proposal-table th:last-child,
            .makc-proposal-table td:last-child {
              width: 50px !important;
              max-width: 60px !important;
              text-align: center !important;
              white-space: nowrap !important;
            }
          }

          /* Consistent font stack for entire quotation page */
          .quotation-report-root {
            font-family: ui-sans-serif, system-ui, sans-serif;
          }

          /* Web PDF preview styling (light only) */
          .makc-page {
            width: 100%;
            max-width: 210mm;
            background: ${previewCardBg};
            position: relative;
            box-shadow: 0 10px 40px -10px rgba(0,0,0,0.15);
            margin: 0 auto 2rem auto;
            border: 1px solid rgba(0, 0, 0, 0.1);
            box-sizing: border-box;
            overflow: hidden;
          }
          .makc-cover-page {
            height: 297mm;
            overflow: hidden;
          }
          .makc-page-dynamic {
            min-height: 297mm;
            height: auto;
            overflow: visible;
          }
          /* Compact data table: full-width fluid on screen (not A4 width) */
          .makc-compact-view {
            width: 100%;
            max-width: 100%;
            margin: 0;
            overflow: visible;
          }
          .makc-compact-view table {
            width: 100%;
          }

          /* ── On-screen mobile responsiveness (print output untouched) ── */
          @media screen and (max-width: 767px) {
            .quotation-report-root {
              padding: 8px !important;
            }
            .makc-print-wrapper {
              padding: 8px 0 !important;
              row-gap: 16px !important;
            }

            /* Toolbar */
            .makc-report-toolbar {
              position: static !important;
              padding: 10px !important;
            }
            .makc-report-toolbar-actions {
              display: grid !important;
              grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
              width: 100% !important;
              gap: 6px !important;
            }
            .makc-report-view-switcher {
              grid-column: 1 / -1 !important;
              width: 100% !important;
              margin-right: 0 !important;
            }
            .makc-report-view-switcher button {
              flex: 1 1 0 !important;
              min-width: 0 !important;
              padding-left: 6px !important;
              padding-right: 6px !important;
              font-size: 11px !important;
            }
            .makc-report-action-btn {
              width: 100% !important;
              min-width: 0 !important;
              padding-left: 8px !important;
              padding-right: 8px !important;
              font-size: 11.5px !important;
            }
            .makc-report-print-btn {
              grid-column: 1 / -1 !important;
            }

            /* Cover page */
            .makc-cover-page {
              height: auto !important;
              max-height: none !important;
              min-height: 0 !important;
            }
            .makc-cover-header {
              padding: 12px 16px 4px !important;
              gap: 10px !important;
            }
            .makc-cover-header > img {
              height: 34px !important;
            }
            .makc-iso-plate {
              width: 58px !important;
              height: 58px !important;
            }
            .makc-cover-hero {
              padding: 12px 16px 0 !important;
            }
            .makc-cover-title {
              font-size: 26px !important;
            }
            .makc-cover-client {
              font-size: 24px !important;
            }
            .makc-cover-badges {
              flex-wrap: wrap !important;
              gap: 6px !important;
            }
            .makc-caption-card {
              padding: 12px 14px !important;
            }
            .makc-cover-footer {
              padding: 8px 16px 16px !important;
            }
            .makc-cover-services {
              grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
            }
            .makc-cover-meta {
              flex-direction: column !important;
              align-items: stretch !important;
              gap: 14px !important;
              padding: 14px !important;
            }
            .makc-cover-meta-grid {
              grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
              gap: 10px 14px !important;
            }
            .makc-cover-meta-divider {
              width: 100% !important;
              height: 1px !important;
              margin: 0 !important;
            }
            .makc-cover-prepared {
              text-align: left !important;
            }

            /* Presentation document */
            .makc-page-dynamic {
              min-height: 0 !important;
            }
            .makc-doc-header {
              padding: 14px 16px 10px !important;
              flex-wrap: wrap !important;
              align-items: flex-start !important;
              gap: 10px !important;
            }
            .makc-doc-header img {
              height: 38px !important;
            }
            .makc-doc-content {
              padding: 14px 12px !important;
              gap: 16px !important;
            }
            .makc-doc-table-wrap {
              width: 100% !important;
              overflow-x: auto !important;
              -webkit-overflow-scrolling: touch;
            }
            .makc-doc-table-wrap table {
              min-width: 680px;
            }
            .makc-summary-grid {
              grid-template-columns: 1fr !important;
            }
            .makc-milestones-grid {
              grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)) !important;
            }
            .makc-bank-card {
              grid-template-columns: 1fr !important;
              gap: 14px !important;
              padding: 14px !important;
            }
            .makc-bank-grid {
              grid-template-columns: 1fr 1fr !important;
              gap: 10px !important;
            }
            .makc-bank-upi-pane {
              padding-left: 0 !important;
              border-left: none !important;
              border-top: 1px dashed rgba(148, 163, 184, 0.3) !important;
              padding-top: 12px !important;
            }
            .makc-sign-grid {
              grid-template-columns: 1fr !important;
              gap: 24px !important;
              padding-top: 16px !important;
            }
            .makc-sign-client {
              text-align: left !important;
            }
            .makc-sign-client > div {
              margin-left: 0 !important;
            }

            /* About page */
            .makc-about-why-page {
              height: auto !important;
              max-height: none !important;
              min-height: 0 !important;
            }
            .makc-about-header {
              padding: 14px 16px 8px !important;
              flex-wrap: wrap !important;
              gap: 10px !important;
            }
            .makc-about-header h2 {
              font-size: 17px !important;
            }
            .makc-about-body {
              padding: 10px 16px !important;
              gap: 12px !important;
            }
            .makc-about-hero {
              height: 140px !important;
            }
            .makc-about-why-grid {
              grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            }
            .makc-about-awards-grid {
              grid-template-columns: 1fr !important;
            }
            .makc-about-footer,
            .makc-about-footer2 {
              padding: 10px 16px !important;
              flex-wrap: wrap !important;
              gap: 8px !important;
            }
            .makc-about-footer2 > div {
              flex-wrap: wrap !important;
              gap: 6px 14px !important;
            }

            /* Compact data table */
            .makc-compact-view {
              padding: 12px !important;
            }
            .makc-compact-metrics {
              grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
              gap: 10px !important;
            }
            .makc-compact-metrics h3 {
              font-size: 18px !important;
            }
            .makc-compact-table {
              min-width: 900px;
            }
          }

          @media screen and (max-width: 420px) {
            .makc-cover-title {
              font-size: 23px !important;
            }
            .makc-cover-client {
              font-size: 21px !important;
            }
            .makc-cover-services {
              grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
            }
            .makc-cover-meta-grid {
              grid-template-columns: 1fr !important;
            }
            .makc-report-view-switcher button {
              font-size: 10px !important;
            }
            .makc-report-action-btn {
              font-size: 10.5px !important;
            }
            .makc-about-why-grid {
              grid-template-columns: 1fr !important;
            }
          }
        `}
      </style>

      {/* Header Actions Component (navigation + view + export/print) */}
      <ReportHeaderActions
        quotationNo={quotationNo}
        docLabel={docLabel}
        viewMode={viewMode}
        setViewMode={setViewMode}
        onNavigateBack={() => navigate(-1)}
        coverPreviewOverlay={coverPreviewOverlay}
        onCoverPreviewOverlayChange={setCoverPreviewOverlay}
        coverPdfOverlay={coverPdfOverlay}
        onCoverPdfOverlayChange={setCoverPdfOverlay}
        onExportExcel={handleExportExcel}
        onPrint={handlePrint}
        onPrintNoPrice={handlePrintNoPrice}
      />

      {/* Main Content Area */}
      <div className="makc-pdf-container">
        {viewMode === "table" ? (
          <CompactTableView
            headers={reportHeaders}
            hidePricing={hidePricing}
            tableRows={tableRows}
            items={items}
            grandTotal={grandTotal}
            consultancyFee={consultancyFee}
            installationFee={installationFee}
            discountAmount={discountAmount}
            discountPct={discountPct}
            netTotal={netTotal}
            formatMoney={formatMoney}
          />
        ) : (
          <div className="makc-print-wrapper py-4 space-y-8">
            {/* Page 1: Executive Cover Page */}
            <CoverPage
              clientName={clientName}
              clientPhone={clientPhone}
              propertyType={propertyType}
              projectAddress={projectAddress}
              quotationNo={quotationNo}
              docLabel={docLabel}
              quotationDate={quotationDate}
              contactPerson={contactPerson}
              contactPhone={contactPhone}
              bgImage={MOCK_IMAGES.coverBg}
              previewOverlay={coverPreviewOverlay}
              pdfOverlay={coverPdfOverlay}
            />

            {/* Dynamic Continuous Proposal Document (Scope, Pricing, Milestones, Terms & Approval) */}
            <DynamicProposalDocument
              items={items}
              quotationNo={quotationNo}
              clientName={clientName}
              formatMoney={formatMoney}
              grandTotal={grandTotal}
              consultancyFee={consultancyFee}
              installationFee={installationFee}
              discountAmount={discountAmount}
              discountPct={discountPct}
              netTotal={netTotal}
              paymentRows={paymentRows}
              hidePricing={hidePricing}
            />

            {/* Last Page: About MAKc & Awards Overview */}
            <AboutWhyPage
              heroImage={MOCK_IMAGES.page2Hero}
              clientName={clientName}
              contactPhone={contactPhone}
              contactEmail={contactEmail}
            />
          </div>
        )}
      </div>
    </div>
  );
}
