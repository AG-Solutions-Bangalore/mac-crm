import React, { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FileText, Loader2, Save, ArrowLeft, Plus, Trash2, CalendarDays, FileSpreadsheet, UserPlus, Copy, RefreshCw, CreditCard, BadgePercent, CheckCircle2, AlertCircle, RotateCcw, GripVertical } from "lucide-react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import PageHeader from "@/components/common/page-header";
import RedStar from "@/components/RedStar";
import LoadingBar from "@/components/loader/loading-bar";
import { toast } from "sonner";
import {
  useQuotationQuery,
  useCreateQuotationMutation,
  useUpdateQuotationMutation,
  useGetProductsForQuotationQuery,
  useDeleteQuotationSubMutation,
  useUpdateQuotationFinishWorkDateMutation,
} from "../hooks/useQuotation";
import { quotationApi } from "../api/quotationApi";
import { invalidateQueryKeys } from "@/lib/query-client";
import { useServerFirstAutoSave } from "@/hooks/useServerFirstAutoSave";
import { useActiveBuyersQuery } from "../../buyer/hooks/useBuyer";
import { useActivePropertiesQuery } from "../../property/hooks/useProperty";
import { useActiveServicesQuery, useCreateServiceMutation } from "../../service/hooks/useService";
import { useActiveCategoriesQuery } from "../../category/hooks/useCategory";
import { useActiveFloorsQuery, useCreateFloorMutation } from "../../floor/hooks/useFloor";
import { useActiveAreasQuery, useCreateAreaMutation } from "../../area/hooks/useArea";
import { useActiveBrandsQuery, useCreateBrandMutation } from "../../brand/hooks/useBrand";
import { useActiveSalesTeamQuery } from "../../sales-team/hooks/useSalesTeam";
import { getSalesTeamMemberId } from "../../sales-team/api/salesTeamApi";
import PreparedByPicker from "../components/report/PreparedByPicker";
import TimelineLineNavigator from "../components/TimelineLineNavigator";
import { useCreateProductMutation } from "../../product/hooks/useProduct";
import { useQueryClient } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import MemoizedSelect from "@/components/common/memoized-select";
import SelectWithAdd from "@/components/common/select-with-add";
import ConfirmDialog from "@/components/common/confirm-dialog";
import UnsavedChangesDialog from "@/components/common/unsaved-changes-dialog";
import AutosaveHint, { LineItemSaveDot } from "@/components/common/autosave-hint";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { resetPersistedPage } from "@/hooks/usePersistedPage";
import {
  formAutosaveKey,
  useFormAutosaveDraft,
} from "@/hooks/useFormAutosaveDraft";
import ImportQuotationDialog from "../components/ImportQuotationDialog";
import {
  applyNestedServiceFieldChange,
  buildSavedLineLookup,
  clearPendingServiceBlocks,
  createDefaultServicesState,
  createEmptyAreaBlock,
  createEmptyFloorBlock,
  createEmptyProductRow,
  createEmptyServiceBlock,
  ensureServicesUids,
  filterAvailableServiceOptions,
  findFirstIncompleteServiceField,
  getFriendlySaveError,
  hasAnyServiceData,
  hasIncompleteServicesEntries,
  isLineItemSavedInCrm,
  loadPendingServiceBlocks,
  mergePendingServiceBlocks,
  quotationPendingKey,
  sanitizeServicesState,
  savePendingServiceBlocks,
  serviceBlockHasSelectedProducts,
  verifySavedSubsIntegrity,
} from "../utils/quotationPendingServices";
import { QuickNameDialog, ProductQuickAddDialog, ServiceQuickAddDialog } from "../components/MasterQuickAddDialogs";
import { useCreateBuyerMutation } from "../../buyer/hooks/useBuyer";
import {
  calculateMilestoneAmounts,
  calculatePercentageAmount,
  deriveFeePercentage,
} from "@/utils/milestoneUtils";
import {
  calculateGrossPayable,
  calculateNetPayable,
  deriveDiscountPct,
  normalizeDiscountAmount,
} from "@/utils/discountUtils";
import DiscountHardwareCard from "../components/DiscountHardwareCard";
import { buildProductOptions, filterProductOption } from "@/utils/productSelectUtils";
import { resolveProductImageUrl } from "@/utils/productImageUtils";
import ProductThumbnail from "@/components/common/product-thumbnail";
import { isQuotationOwnedByUser } from "@/utils/permissions";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

// Helper: Group flat subs to nested Services structure (Service -> Floor -> Area -> Product)
const groupSubsToServices = (subsList) => {
  if (!subsList || subsList.length === 0) {
    return createDefaultServicesState();
  }

  // NOTE: Map() used (not {}) — plain objects auto-sort integer-like keys
  // ("1","12","13" → "1" first), which broke API order. Map keeps insertion order.
  const serviceMap = new Map();
  // Sort ascending by quotation_sub_sort / project_sub_sort / sub_sort if present, fallback to id
  const orderedSubs = [...subsList].sort((a, b) => {
    const sA =
      a.quotation_sub_sort !== null &&
      a.quotation_sub_sort !== undefined &&
      a.quotation_sub_sort !== ""
        ? Number(a.quotation_sub_sort)
        : a.project_sub_sort !== null &&
          a.project_sub_sort !== undefined &&
          a.project_sub_sort !== ""
        ? Number(a.project_sub_sort)
        : a.sub_sort !== null && a.sub_sort !== undefined && a.sub_sort !== ""
        ? Number(a.sub_sort)
        : a.sort !== null && a.sort !== undefined && a.sort !== ""
        ? Number(a.sort)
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
        : b.sub_sort !== null && b.sub_sort !== undefined && b.sub_sort !== ""
        ? Number(b.sub_sort)
        : b.sort !== null && b.sort !== undefined && b.sort !== ""
        ? Number(b.sort)
        : null;

    if (sA !== null && sB !== null && !isNaN(sA) && !isNaN(sB)) return sA - sB;
    if (sA !== null && !isNaN(sA)) return -1;
    if (sB !== null && !isNaN(sB)) return 1;
    return (Number(a.id) || 0) - (Number(b.id) || 0);
  });
  orderedSubs.forEach((item) => {
    const serviceId = (item.quotation_sub_service_id ?? item.project_sub_service_id ?? item.sub_service_id ?? item.service_id)?.toString() || "";
    const floorId = (item.quotation_sub_floor_id ?? item.project_sub_floor_id ?? item.sub_floor_id ?? item.floor_id)?.toString() || "";
    const areaId = (item.quotation_sub_area_id ?? item.project_sub_area_id ?? item.sub_area_id ?? item.area_id)?.toString() || "";

    if (!serviceMap.has(serviceId)) {
      serviceMap.set(serviceId, {
        serviceId,
        floors: new Map(),
      });
    }
    const svc = serviceMap.get(serviceId);

    if (!svc.floors.has(floorId)) {
      svc.floors.set(floorId, {
        floorId,
        areas: new Map(),
      });
    }
    const flr = svc.floors.get(floorId);

    if (!flr.areas.has(areaId)) {
      flr.areas.set(areaId, {
        areaId,
        products: [],
      });
    }

    flr.areas.get(areaId).products.push({
      id: item.id || null,
      productId: (item.quotation_sub_product_id ?? item.project_sub_product_id ?? item.sub_product_id ?? item.product_id)?.toString() || "",
      price: Number(item.quotation_sub_price ?? item.project_sub_price ?? item.sub_price ?? item.price) || 0,
      quantity: Number(item.quotation_sub_quantity ?? item.project_sub_quantity ?? item.sub_quantity ?? item.quantity) || 1,
      status: item.quotation_sub_status || item.project_sub_status || item.sub_status || "Pending",
      notes: item.quotation_sub_notes ?? item.project_sub_notes ?? item.sub_notes ?? item.notes ?? "",
    });
  });

  return ensureServicesUids(
    [...serviceMap.values()].map((srv) => ({
      serviceId: srv.serviceId,
      floors: [...srv.floors.values()].map((f) => ({
        floorId: f.floorId,
        areas: [...f.areas.values()].map((a) => ({
          areaId: a.areaId,
          products: a.products,
        })),
      })),
    }))
  );
};

// Helper: Flatten nested Services structure to subs array
const flattenServicesToSubs = (servicesList) => {
  const flattened = [];
  let sortIndex = 1;
  servicesList.forEach((srv) => {
    srv.floors.forEach((floor) => {
      floor.areas.forEach((area) => {
        area.products.forEach((product) => {
          if (product.productId) {
            const price = Number(product.price) || 0;
            const quantity = Number(product.quantity) || 1;
            const amount = price * quantity;
            const status = product.status || "Pending";
            const notes = product.notes || "";
            const currentSort = sortIndex++;

            flattened.push({
              id: product.id || undefined,
              quotation_sub_sort: currentSort,
              quotation_sub_service_id: Number(srv.serviceId),
              quotation_sub_floor_id: Number(floor.floorId),
              quotation_sub_area_id: Number(area.areaId),
              quotation_sub_product_id: Number(product.productId),
              quotation_sub_price: price,
              quotation_sub_quantity: quantity,
              quotation_sub_amount: amount,
              quotation_sub_status: status,
              quotation_sub_notes: notes,
            });
          }
        });
      });
    });
  });
  return flattened;
};

// Helper: Calculate subtotal for a single service block (product line items only)
const calculateServiceTotal = (srv) =>
  srv.floors.reduce((fSum, f) => {
    return fSum + f.areas.reduce((aSum, a) => {
      return aSum + a.products.reduce((pSum, p) =>
        pSum + (Number(p.price) || 0) * (Number(p.quantity) || 0), 0
      );
    }, 0);
  }, 0);

const calculateServicesTotal = (servicesList) =>
  servicesList.reduce((sum, srv) => sum + calculateServiceTotal(srv), 0);

const createEmptyQuotationFormData = () => ({
  quotation_date: new Date().toISOString().split("T")[0],
  quotation_validity_date: "",
  quotation_buyer_id: "",
  quotation_property_id: "",
  quotation_prepared_id: "",
  quotation_category_id: "", // Comma-separated category IDs
  quotation_service_id: "", // Comma-separated service IDs
  quotation_remarks: "",
  quotation_status: "Pending",
  quotation_finish_work_date: "",
  quotation_booing_confirmation: 30,
  quotation_hardware: 60,
  quotation_installation: 10,
  quotation_consultancy_design: 0,
  quotation_consultancy_design_pct: 5,
  quotation_design_amount: 0,
  quotation_consultation_amount: 0,
  quotation_installation_amount: 0,
  quotation_installation_pct: 10,
  quotation_discount_pct: 0,
  quotation_discount_amount: 0,
});

const QuotationFormPage = () => {
  const { id } = useParams();
  const [autoCreatedId, setAutoCreatedId] = useState("");
  const effectiveId = id || autoCreatedId;
  const isEdit = Boolean(id);
  const effectiveIsEdit = Boolean(effectiveId);
  const navigate = useNavigate();
  const user = useSelector((state) => state.auth?.user);
  const isRestrictedUser = Number(user?.user_type) === 4;

  const [formData, setFormData] = useState(createEmptyQuotationFormData);

  const [servicesState, setServicesState] = useState(createDefaultServicesState);

  const [errors, setErrors] = useState({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [pendingServiceSwitch, setPendingServiceSwitch] = useState(null);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  // Unsaved-changes guard: pristine snapshot vs current form
  const [initialSnapshot, setInitialSnapshot] = useState(() =>
    JSON.stringify({ formData, servicesState })
  );
  const [resetTick, setResetTick] = useState(0);
  const defaultsAppliedRef = useRef(false);
  const hydratedQuotationKeyRef = useRef(null);

  useEffect(() => {
    hydratedQuotationKeyRef.current = null;
    if (id) setAutoCreatedId("");
  }, [isEdit, id]);

  // Buyer quick-add (single reusable SelectWithAdd + inline dialog)
  const [buyerDialogOpen, setBuyerDialogOpen] = useState(false);
  const [buyerMenuOpen, setBuyerMenuOpen] = useState(false);
  const [buyerSearchText, setBuyerSearchText] = useState("");
  const [extraBuyers, setExtraBuyers] = useState([]);
  const [newBuyer, setNewBuyer] = useState({
    buyer_name: "",
    buyer_mobile: "",
    buyer_email: "",
    buyer_address: "",
  });
  const [buyerFormErrors, setBuyerFormErrors] = useState({});
  const createBuyerMutation = useCreateBuyerMutation();

  const handleApplyImport = ({ nestedState, serviceIds, categoryIds }) => {
    const currentServices = formData.quotation_service_id
      ? formData.quotation_service_id.split(",")
      : [];
    let finalServiceIds = serviceIds;
    if (!finalServiceIds || finalServiceIds.length === 0) {
      finalServiceIds = services.map((s) => s.id?.toString()).filter(Boolean);
    }
    const mergedServices = Array.from(
      new Set([...currentServices, ...finalServiceIds].filter(Boolean))
    );

    const currentCategories = formData.quotation_category_id
      ? formData.quotation_category_id.split(",")
      : [];
    let finalCategoryIds = categoryIds;
    if (!finalCategoryIds || finalCategoryIds.length === 0) {
      finalCategoryIds = categories.map((c) => c.id?.toString()).filter(Boolean);
    }
    const mergedCategories = Array.from(
      new Set([...currentCategories, ...finalCategoryIds].filter(Boolean))
    );

    setFormData((prev) => ({
      ...prev,
      quotation_service_id: mergedServices.join(","),
      quotation_category_id: mergedCategories.join(","),
    }));

    if (nestedState && nestedState.length > 0) {
      setServicesState(ensureServicesUids(nestedState));
    }
  };

  // Active Masters Queries
  const {
    data: buyersData,
    isLoading: buyersLoading,
    refetch: refetchBuyers,
  } = useActiveBuyersQuery();
  const { data: propertiesData, isLoading: propertiesLoading } =
    useActivePropertiesQuery();
  const { data: servicesData, isLoading: servicesLoading, refetch: refetchServices } =
    useActiveServicesQuery();
  const { data: categoriesData, isLoading: categoriesLoading } =
    useActiveCategoriesQuery();
  const { data: floorsData, isLoading: floorsLoading, refetch: refetchFloors } = useActiveFloorsQuery();
  const { data: areasData, isLoading: areasLoading, refetch: refetchAreas } = useActiveAreasQuery();
  const { data: brandsData, isLoading: brandsLoading, refetch: refetchBrands } = useActiveBrandsQuery();
  const { data: activeMembersData, isLoading: salesTeamLoading } = useActiveSalesTeamQuery();
  const queryClient = useQueryClient();

  // Fetch products matching selected categories and services
  const { data: productsData, isLoading: productsLoading, refetch: refetchQuotationProducts } =
    useGetProductsForQuotationQuery(
      formData.quotation_category_id,
      formData.quotation_service_id,
      Boolean(formData.quotation_category_id && formData.quotation_service_id),
    );

  const productsList = productsData?.data || [];

  // TanStack Queries & Mutations
  const {
    data: fetchedData,
    isLoading: isFetching,
    isError,
    refetch,
  } = useQuotationQuery(id, isEdit);
  const createQuotationMutation = useCreateQuotationMutation();
  const updateQuotationMutation = useUpdateQuotationMutation();
  const deleteQuotationSubMutation = useDeleteQuotationSubMutation();
  const updateQuotationFinishWorkDateMutation = useUpdateQuotationFinishWorkDateMutation();
  // Master quick-add mutations (Floor / Area / Brand / Product — inline, Buyer pattern)
  const createFloorMutation = useCreateFloorMutation();
  const createAreaMutation = useCreateAreaMutation();
  const createBrandMutation = useCreateBrandMutation();
  const createProductMutation = useCreateProductMutation();
  const createServiceMutation = useCreateServiceMutation();

  const isSubmitting =
    createQuotationMutation.isPending ||
    updateQuotationMutation.isPending ||
    updateQuotationFinishWorkDateMutation.isPending;

  const hasFinishWorkDate = Boolean(isEdit && fetchedData?.data?.quotation_finish_work_date);

  useEffect(() => {
    if (!isEdit || !isRestrictedUser || !fetchedData?.data) return;
    if (!isQuotationOwnedByUser(fetchedData.data, user)) {
      toast.error("You can only edit your own quotations");
      navigate("/quotation-list", { replace: true });
    }
  }, [isEdit, isRestrictedUser, fetchedData, user, navigate]);

  useEffect(() => {
    if (isEdit && fetchedData?.data) {
      const data = fetchedData.data;
      const hydrationKey = `edit:${data.id ?? id}`;
      if (hydratedQuotationKeyRef.current === hydrationKey) return;
      hydratedQuotationKeyRef.current = hydrationKey;

      const storedConsultancyDesign = data.quotation_consultancy_design;
      const hasStoredConsultancyDesign =
        storedConsultancyDesign !== null &&
        storedConsultancyDesign !== undefined &&
        storedConsultancyDesign !== "";
      const legacyConsultancyDesign =
        (Number(data.quotation_design_amount) || 0) +
        (Number(data.quotation_consultation_amount) || 0);
      const storedInstallationAmount = data.quotation_installation_amount;
      const hasStoredInstallationAmount =
        storedInstallationAmount !== null &&
        storedInstallationAmount !== undefined &&
        storedInstallationAmount !== "";
      const storedDiscountAmount =
        data.quotation_discount_amount ?? data.project_discount_amount;
      const discountAmountValue = Number(storedDiscountAmount) || 0;

      const nextForm = {
        quotation_date: data.quotation_date || "",
        quotation_validity_date: data.quotation_validity_date || "",
        quotation_buyer_id: data.quotation_buyer_id?.toString() || "",
        quotation_property_id: data.quotation_property_id?.toString() || "",
        quotation_category_id: data.quotation_category_id || "",
        quotation_service_id: data.quotation_service_id || "",
        quotation_remarks: data.quotation_remarks || "",
        quotation_status: data.quotation_status || "Pending",
        quotation_finish_work_date: data.quotation_finish_work_date || "",
        quotation_booing_confirmation:
          data.quotation_booing_confirmation ??
          data.quotation_booking_confirmation ??
          30,
        quotation_hardware: data.quotation_hardware ?? 60,
        quotation_installation: data.quotation_installation ?? 10,
        quotation_consultancy_design: hasStoredConsultancyDesign
          ? Number(storedConsultancyDesign)
          : legacyConsultancyDesign,
        quotation_design_amount: 0,
        quotation_consultation_amount: 0,
        quotation_installation_amount: hasStoredInstallationAmount
          ? Number(storedInstallationAmount)
          : 0,
        quotation_discount_pct: 0,
        quotation_discount_amount: discountAmountValue,
        quotation_prepared_id: data.quotation_prepared_id?.toString() || "",
      };

      let nextServices = null;
      if (data.subs && Array.isArray(data.subs) && data.subs.length > 0) {
        nextServices = groupSubsToServices(data.subs);
      }
      const pendingServices = loadPendingServiceBlocks(
        quotationPendingKey(data.id ?? id)
      );
      if (pendingServices?.length) {
        nextServices = ensureServicesUids(
          mergePendingServiceBlocks(
            nextServices || groupSubsToServices([]),
            pendingServices
          )
        );
        const pendingIds = pendingServices
          .map((srv) => srv.serviceId)
          .filter(Boolean);
        if (pendingIds.length) {
          const currentIds = (nextForm.quotation_service_id || "")
            .split(",")
            .filter(Boolean);
          nextForm.quotation_service_id = [
            ...new Set([...currentIds, ...pendingIds]),
          ].join(",");
        }
      }
      const finalServices = nextServices || createDefaultServicesState();
      const feeSubtotal = calculateServicesTotal(finalServices);
      nextForm.quotation_consultancy_design_pct = deriveFeePercentage(
        nextForm.quotation_consultancy_design,
        feeSubtotal,
        5
      );
      nextForm.quotation_installation_pct = deriveFeePercentage(
        nextForm.quotation_installation_amount,
        feeSubtotal,
        10
      );
      nextForm.quotation_discount_pct = deriveDiscountPct(
        feeSubtotal,
        discountAmountValue
      );

      setFormData(nextForm);
      setServicesState(finalServices);
      // pristine snapshot taaki bina change ke bahar jane par popup na aaye
      setInitialSnapshot(JSON.stringify({ formData: nextForm, servicesState: finalServices }));
    }
  }, [isEdit, id, fetchedData, resetTick]);

  const snapshotKey = useMemo(
    () => JSON.stringify({ formData, servicesState }),
    [formData, servicesState]
  );

  const savedLineLookup = useMemo(
    () => buildSavedLineLookup(initialSnapshot),
    [initialSnapshot]
  );

  // Create mode me sirf line-item changes prompt karte hain; Basic Details
  // (Lead/Property/dates) akela ho to bina popup ke leave kar sakte hain.
  const initialServicesSnapshot = useMemo(() => {
    if (!initialSnapshot) return null;
    try {
      return JSON.stringify(JSON.parse(initialSnapshot).servicesState);
    } catch {
      return null;
    }
  }, [initialSnapshot]);

  const isDirty = useMemo(() => {
    if (!initialSnapshot) return false;
    return snapshotKey !== initialSnapshot;
  }, [initialSnapshot, snapshotKey]);

  const autosaveKey = useMemo(
    () => formAutosaveKey("quotation", effectiveId || "new", user?.id),
    [effectiveId, user?.id]
  );

  const { lastSavedAt, hasDraft, clearDraft, flushDraft } = useFormAutosaveDraft({
    storageKey: autosaveKey,
    formData,
    servicesState,
    initialSnapshot,
    enabled: isEdit ? Boolean(fetchedData) : true,
    requireMatchingBaseline: isEdit,
    onRestore: (draft) => {
      setFormData(draft.formData);
      setServicesState(ensureServicesUids(draft.servicesState));
      toast.info("Restored unsaved changes from this browser");
    },
  });

  const {
    serverStatus,
    serverSavedAt,
    serverError,
    resetAutoSaveState,
  } = useServerFirstAutoSave({
    // Create mode intentionally stays LOCAL-ONLY (useFormAutosaveDraft) so adding
    // products never auto-creates a quotation/duplicate. Only existing quotations
    // auto-save to the server.
    enabled: isEdit && Boolean(fetchedData) && !hasFinishWorkDate,
    isBusy: isSubmitting,
    recordId: effectiveId,
    formData,
    servicesState,
    initialSnapshot,
    setInitialSnapshot,
    setServicesState,
    canSyncToServer: () => {
      const totalM =
        (Number(formData.quotation_booing_confirmation) || 0) +
        (Number(formData.quotation_hardware) || 0) +
        (Number(formData.quotation_installation) || 0);
      const discAmount = Number(formData.quotation_discount_amount ?? 0);
      const validDisc = Number.isFinite(discAmount) && discAmount >= 0;
      return Boolean(
        formData.quotation_buyer_id &&
          formData.quotation_property_id &&
          formData.quotation_category_id &&
          formData.quotation_service_id &&
          totalM === 100 &&
          validDisc
      );
    },
    buildSyncPayload: () => {
      const sanitizedServices = sanitizeServicesState(servicesState);
      return {
        payload: buildPayload({}, sanitizedServices),
        sanitizedServices,
        formSnapshot: { ...formData },
      };
    },
    syncCreate: (payload) => quotationApi.createQuotation(payload),
    syncUpdate: (targetId, payload) => quotationApi.updateQuotation(targetId, payload),
    fetchFreshById: (targetId) => quotationApi.getQuotationById(targetId),
    getPendingReason: () => {
      if (!formData.quotation_buyer_id || !formData.quotation_property_id) {
        return "Select Lead & Property + 1 Product to auto-save to server · saved locally";
      }
      const issue = findFirstIncompleteServiceField(servicesState);
      return `${issue.message} to auto-save to server · saved locally`;
    },
    onRecordCreated: (newId) => {
      clearDraft();
      setAutoCreatedId(newId);
      resetPersistedPage("/quotation-list");
      window.history.replaceState(null, "", `/quotation-list/edit/${newId}`);
    },
    onFallbackPersist: () => flushDraft(),
    onServerSynced: ({ savedId }) => {
      if (!hasIncompleteServicesEntries(servicesState)) {
        clearDraft();
      }
      if (savedId) {
        clearPendingServiceBlocks(quotationPendingKey(savedId));
      }
      invalidateQueryKeys(queryClient, [
        ["quotations"],
        ["projects"],
        ["buyer-quotation-summary"],
      ]);
    },
  });

  const handleResetPersistedData = () => {
    resetAutoSaveState(isEdit ? id : "");
    clearDraft();
    if (effectiveId) {
      clearPendingServiceBlocks(quotationPendingKey(effectiveId));
    }
    if (isEdit && id) {
      hydratedQuotationKeyRef.current = null;
      setResetTick((t) => t + 1);
      refetch?.();
      toast.success("Saved draft cleared and form reset to saved quotation");
    } else {
      const cleanForm = createEmptyQuotationFormData();
      const cleanServices = createDefaultServicesState();
      defaultsAppliedRef.current = false;
      setAutoCreatedId("");
      if (!isEdit) {
        window.history.replaceState(null, "", "/quotation-list/create");
      }
      setFormData(cleanForm);
      setServicesState(cleanServices);
      setInitialSnapshot(JSON.stringify({ formData: cleanForm, servicesState: cleanServices }));
      setResetTick((t) => t + 1);
      toast.success("Saved draft cleared and form reset");
    }
    setErrors({});
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({
      ...prev,
      [name]: "",
      quotation_booing_confirmation: "",
    }));
  };

  const handleFeeBlur = (field) => {
    setFormData((prev) => {
      const raw = prev[field];
      const val = Number(raw);
      if (raw === "" || raw === null || raw === undefined || !Number.isFinite(val)) {
        return {
          ...prev,
          [field]: field === "quotation_consultancy_design_pct" ? 5 : 10,
        };
      }
      if (val < 0) {
        return {
          ...prev,
          [field]: 0,
        };
      }
      return prev;
    });
  };

  const handleDiscountAmountChange = (nextAmount) => {
    const normalized = normalizeDiscountAmount(nextAmount);
    setFormData((prev) => ({
      ...prev,
      quotation_discount_amount: normalized,
      quotation_discount_pct: deriveDiscountPct(totalAmount, normalized),
    }));
  };

  // Category Checkbox Handlers
  const handleCategoryCheckboxChange = (catId, checked) => {
    let currentIds = formData.quotation_category_id
      ? formData.quotation_category_id.split(",")
      : [];
    if (checked) {
      currentIds.push(catId.toString());
    } else {
      currentIds = currentIds.filter((id) => id !== catId.toString());
    }
    setFormData((prev) => ({
      ...prev,
      quotation_category_id: currentIds.join(","),
    }));
  };

  // Service Checkbox Handlers
  const handleServiceCheckboxChange = (srvId, checked) => {
    let currentIds = formData.quotation_service_id
      ? formData.quotation_service_id.split(",")
      : [];
    if (checked) {
      currentIds.push(srvId.toString());
    } else {
      currentIds = currentIds.filter((id) => id !== srvId.toString());
    }
    setFormData((prev) => ({
      ...prev,
      quotation_service_id: currentIds.join(","),
    }));
  };

  // Nested State Actions (immutable updates with stable _uid keys)
  const addService = () => {
    setServicesState((prev) => [...prev, createEmptyServiceBlock()]);
  };

  const addFloor = (serviceIndex) => {
    setServicesState((prev) =>
      prev.map((srv, sIdx) =>
        sIdx === serviceIndex
          ? { ...srv, floors: [...srv.floors, createEmptyFloorBlock()] }
          : srv
      )
    );
  };

  const addArea = (serviceIndex, floorIndex) => {
    setServicesState((prev) =>
      prev.map((srv, sIdx) =>
        sIdx === serviceIndex
          ? {
              ...srv,
              floors: srv.floors.map((flr, fIdx) =>
                fIdx === floorIndex
                  ? { ...flr, areas: [...flr.areas, createEmptyAreaBlock()] }
                  : flr
              ),
            }
          : srv
      )
    );
  };

  const addProduct = (serviceIndex, floorIndex, areaIndex) => {
    setServicesState((prev) =>
      prev.map((srv, sIdx) =>
        sIdx === serviceIndex
          ? {
              ...srv,
              floors: srv.floors.map((flr, fIdx) =>
                fIdx === floorIndex
                  ? {
                      ...flr,
                      areas: flr.areas.map((area, aIdx) =>
                        aIdx === areaIndex
                          ? { ...area, products: [...area.products, createEmptyProductRow()] }
                          : area
                      ),
                    }
                  : flr
              ),
            }
          : srv
      )
    );
  };

  const removeProduct = (
    serviceIndex,
    floorIndex,
    areaIndex,
    productIndex,
    subId,
  ) => {
    if (subId) {
      setPendingDelete({
        type: "product",
        ids: [subId],
        indices: { serviceIndex, floorIndex, areaIndex, productIndex }
      });
      setConfirmOpen(true);
    } else {
      setServicesState((prev) =>
        prev.map((srv, sIdx) =>
          sIdx === serviceIndex
            ? {
                ...srv,
                floors: srv.floors.map((flr, fIdx) =>
                  fIdx === floorIndex
                    ? {
                        ...flr,
                        areas: flr.areas.map((area, aIdx) =>
                          aIdx === areaIndex
                            ? {
                                ...area,
                                products: area.products.filter((_, i) => i !== productIndex),
                              }
                            : area
                        ),
                      }
                    : flr
                ),
              }
            : srv
        )
      );
    }
  };

  const handleDragEnd = (result) => {
    const { source, destination, type } = result;
    if (!destination) return;
    if (
      source.droppableId === destination.droppableId &&
      source.index === destination.index
    ) {
      return;
    }

    setServicesState((prev) => {
      const updated = [...prev];

      if (type === "service") {
        const [moved] = updated.splice(source.index, 1);
        updated.splice(destination.index, 0, moved);
        return updated;
      }

      if (type === "floor") {
        const sIdx = Number(source.droppableId.replace("floors-", ""));
        const destSIdx = Number(destination.droppableId.replace("floors-", ""));
        if (sIdx !== destSIdx) return prev;
        const floors = [...updated[sIdx].floors];
        const [moved] = floors.splice(source.index, 1);
        floors.splice(destination.index, 0, moved);
        updated[sIdx] = { ...updated[sIdx], floors };
        return updated;
      }

      if (type === "area") {
        const [, sIdxStr, fIdxStr] = source.droppableId.split("-");
        const [, destSIdxStr, destFIdxStr] = destination.droppableId.split("-");
        const sIdx = Number(sIdxStr);
        const fIdx = Number(fIdxStr);
        const destSIdx = Number(destSIdxStr);
        const destFIdx = Number(destFIdxStr);
        if (sIdx !== destSIdx || fIdx !== destFIdx) return prev;
        const areas = [...updated[sIdx].floors[fIdx].areas];
        const [moved] = areas.splice(source.index, 1);
        areas.splice(destination.index, 0, moved);
        const floors = [...updated[sIdx].floors];
        floors[fIdx] = { ...floors[fIdx], areas };
        updated[sIdx] = { ...updated[sIdx], floors };
        return updated;
      }

      if (type === "product") {
        const [, sIdxStr, fIdxStr, aIdxStr] = source.droppableId.split("-");
        const [, destSIdxStr, destFIdxStr, destAIdxStr] = destination.droppableId.split("-");
        const sIdx = Number(sIdxStr);
        const fIdx = Number(fIdxStr);
        const aIdx = Number(aIdxStr);
        const destSIdx = Number(destSIdxStr);
        const destFIdx = Number(destFIdxStr);
        const destAIdx = Number(destAIdxStr);

        // Within same area
        if (sIdx === destSIdx && fIdx === destFIdx && aIdx === destAIdx) {
          const prods = [...updated[sIdx].floors[fIdx].areas[aIdx].products];
          const [moved] = prods.splice(source.index, 1);
          prods.splice(destination.index, 0, moved);

          const areas = [...updated[sIdx].floors[fIdx].areas];
          areas[aIdx] = { ...areas[aIdx], products: prods };
          const floors = [...updated[sIdx].floors];
          floors[fIdx] = { ...floors[fIdx], areas };
          updated[sIdx] = { ...updated[sIdx], floors };
          return updated;
        }

        // Cross-area product move
        const sourceProds = [...updated[sIdx].floors[fIdx].areas[aIdx].products];
        const destProds = [...updated[destSIdx].floors[destFIdx].areas[destAIdx].products];
        const [moved] = sourceProds.splice(source.index, 1);
        destProds.splice(destination.index, 0, moved);

        const srcAreas = [...updated[sIdx].floors[fIdx].areas];
        srcAreas[aIdx] = { ...srcAreas[aIdx], products: sourceProds };
        const srcFloors = [...updated[sIdx].floors];
        srcFloors[fIdx] = { ...srcFloors[fIdx], areas: srcAreas };
        updated[sIdx] = { ...updated[sIdx], floors: srcFloors };

        const dstAreas = [...updated[destSIdx].floors[destFIdx].areas];
        dstAreas[destAIdx] = { ...dstAreas[destAIdx], products: destProds };
        const dstFloors = [...updated[destSIdx].floors];
        dstFloors[destFIdx] = { ...dstFloors[destFIdx], areas: dstAreas };
        updated[destSIdx] = { ...updated[destSIdx], floors: dstFloors };

        return updated;
      }

      return prev;
    });
  };

  const removeArea = (serviceIndex, floorIndex, areaIndex) => {
    const area = servicesState[serviceIndex].floors[floorIndex].areas[areaIndex];
    const ids = area.products.map(p => p.id).filter(Boolean);

    if (ids.length > 0) {
      setPendingDelete({
        type: "area",
        ids,
        indices: { serviceIndex, floorIndex, areaIndex }
      });
      setConfirmOpen(true);
    } else {
      setServicesState((prev) =>
        prev.map((srv, sIdx) =>
          sIdx === serviceIndex
            ? {
                ...srv,
                floors: srv.floors.map((flr, fIdx) =>
                  fIdx === floorIndex
                    ? { ...flr, areas: flr.areas.filter((_, i) => i !== areaIndex) }
                    : flr
                ),
              }
            : srv
        )
      );
    }
  };

  const removeFloor = (serviceIndex, floorIndex) => {
    const floor = servicesState[serviceIndex].floors[floorIndex];
    const ids = [];
    floor.areas.forEach(area => {
      area.products.forEach(p => {
        if (p.id) ids.push(p.id);
      });
    });

    if (ids.length > 0) {
      setPendingDelete({
        type: "floor",
        ids,
        indices: { serviceIndex, floorIndex }
      });
      setConfirmOpen(true);
    } else {
      setServicesState((prev) =>
        prev.map((srv, sIdx) =>
          sIdx === serviceIndex
            ? { ...srv, floors: srv.floors.filter((_, i) => i !== floorIndex) }
            : srv
        )
      );
    }
  };

  const removeService = (serviceIndex) => {
    const srv = servicesState[serviceIndex];
    const ids = [];
    srv.floors.forEach(floor => {
      floor.areas.forEach(area => {
        area.products.forEach(p => {
          if (p.id) ids.push(p.id);
        });
      });
    });

    if (ids.length > 0) {
      setPendingDelete({
        type: "service",
        ids,
        indices: { serviceIndex }
      });
      setConfirmOpen(true);
    } else {
      setServicesState((prev) => prev.filter((_, i) => i !== serviceIndex));
    }
  };

  const handleConfirmDelete = async () => {
    if (pendingServiceSwitch) {
      const { serviceIndex, value } = pendingServiceSwitch;
      setServicesState((prev) =>
        applyNestedServiceFieldChange(prev, {
          serviceIndex,
          field: "serviceId",
          value,
          clearProductsOnServiceChange: true,
        })
      );
      setPendingServiceSwitch(null);
      return;
    }
    if (!pendingDelete) return;
    const { type, ids, indices } = pendingDelete;
    try {
      if (ids && ids.length > 0) {
        await Promise.all(ids.map(id => deleteQuotationSubMutation.mutateAsync(id)));
        toast.success("Items deleted successfully");
      }

      setServicesState((prev) => {
        if (type === "service") {
          return prev.filter((_, i) => i !== indices.serviceIndex);
        }
        return prev.map((srv, sIdx) => {
          if (sIdx !== indices.serviceIndex) return srv;
          if (type === "floor") {
            return {
              ...srv,
              floors: srv.floors.filter((_, i) => i !== indices.floorIndex),
            };
          }
          if (type === "area") {
            return {
              ...srv,
              floors: srv.floors.map((flr, fIdx) =>
                fIdx === indices.floorIndex
                  ? { ...flr, areas: flr.areas.filter((_, i) => i !== indices.areaIndex) }
                  : flr
              ),
            };
          }
          if (type === "product") {
            return {
              ...srv,
              floors: srv.floors.map((flr, fIdx) =>
                fIdx === indices.floorIndex
                  ? {
                      ...flr,
                      areas: flr.areas.map((area, aIdx) =>
                        aIdx === indices.areaIndex
                          ? {
                              ...area,
                              products: area.products.filter((_, i) => i !== indices.productIndex),
                            }
                          : area
                      ),
                    }
                  : flr
              ),
            };
          }
          return srv;
        });
      });
    } catch (error) {
      toast.error(error.message || "Failed to delete items");
    } finally {
      setPendingDelete(null);
    }
  };

  const handleNestedFieldChange = (
    serviceIndex,
    floorIndex,
    areaIndex,
    productIndex,
    field,
    value,
    knownProduct = null,
  ) => {
    // Guard against silently wiping selected products if Service dropdown is changed accidentally.
    if (
      productIndex === null &&
      areaIndex === null &&
      floorIndex === null &&
      field === "serviceId"
    ) {
      const currentSrv = servicesState[serviceIndex];
      if (
        currentSrv &&
        currentSrv.serviceId !== value &&
        serviceBlockHasSelectedProducts(currentSrv)
      ) {
        setPendingServiceSwitch({ serviceIndex, value });
        setConfirmOpen(true);
        return;
      }
    }

    setServicesState((prev) =>
      applyNestedServiceFieldChange(prev, {
        serviceIndex,
        floorIndex,
        areaIndex,
        productIndex,
        field,
        value,
        resolvePrice: (pid) => {
          const matchedProd = knownProduct || findProductById(pid);
          return matchedProd ? matchedProd.product_price || 0 : undefined;
        },
        clearProductsOnServiceChange: false,
      })
    );
  };

  // Error wale field par scroll + focus, taaki user ko dhoondhna na pade
  const focusErrorField = (field) => {
    if (!field) return;
    const target = document.querySelector(`[data-error-field="${field}"]`);
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });

    const isDirectControl = target.matches("button, select, textarea, input");
    const innerInput = isDirectControl
      ? target
      : target.querySelector(
          'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );

    // react-select ka asli control dhoondo (jispar 1px border hai) —
    // wrapper par alag ring lagane ki zaroorat nahi.
    let control = null;
    if (isDirectControl) {
      control = target;
    } else if (innerInput && innerInput.type !== "checkbox") {
      let el = innerInput;
      while (el && el !== target) {
        if (parseFloat(window.getComputedStyle(el).borderTopWidth) > 0) {
          control = el;
          break;
        }
        el = el.parentElement;
      }
      if (!control) control = innerInput;
    } else {
      control = target;
    }

    // Extra ring nahi — control ka apna border hi red ho jaye
    if (control) {
      const prevBorder = control.style.borderColor;
      const prevShadow = control.style.boxShadow;
      control.style.borderColor = "rgb(239, 68, 68)";
      control.style.boxShadow = "0 0 0 1px rgb(239, 68, 68)";
      const clearError = () => {
        control.style.borderColor = prevBorder;
        control.style.boxShadow = prevShadow;
        target.removeEventListener("focusout", clearError);
      };
      target.addEventListener("focusout", clearError, { once: true });
      window.setTimeout(clearError, 3000);
    }

    if (innerInput) {
      window.setTimeout(() => {
        try {
          innerInput.focus({ preventScroll: true });
        } catch {
          innerInput.focus();
        }
      }, 350);
    }
  };

  const validateHeaderFields = (newErrors) => {
    if (!formData.quotation_buyer_id)
      newErrors.quotation_buyer_id = "Lead is required";
    if (!formData.quotation_property_id)
      newErrors.quotation_property_id = "Property is required";

    if (newErrors.quotation_buyer_id || newErrors.quotation_property_id) {
      toast.error("Please select a Lead and Property at the top of the form.");
      setErrors(newErrors);
      focusErrorField(
        newErrors.quotation_buyer_id ? "buyer" : "property"
      );
      return false;
    }

    if (!formData.quotation_category_id) {
      toast.error("Please select at least one Category");
      focusErrorField("categories");
      return false;
    }
    if (!formData.quotation_service_id) {
      toast.error("Please select at least one Service");
      focusErrorField("services");
      return false;
    }

    return true;
  };

  const validateMilestones = (newErrors) => {
    const totalMilestones =
      (Number(formData.quotation_booing_confirmation) || 0) +
      (Number(formData.quotation_hardware) || 0) +
      (Number(formData.quotation_installation) || 0);
    if (totalMilestones !== 100) {
      toast.error(`Payment milestones must total 100% (Current: ${totalMilestones}%)`);
      newErrors.quotation_booing_confirmation = `Total must be 100% (Current: ${totalMilestones}%)`;
      setErrors(newErrors);
      focusErrorField("quotation_booing_confirmation");
      return false;
    }
    return true;
  };

  const validateDiscount = () => {
    const raw = Number(formData.quotation_discount_amount ?? 0);
    if (!Number.isFinite(raw) || raw < 0) {
      toast.error("Discount amount cannot be negative");
      return false;
    }
    const gross = calculateGrossPayable({
      hardwareTotal: totalAmount,
      consultancyAmount: consultancyDesignAmount,
      installationAmount,
    });
    if (gross > 0 && raw > gross) {
      toast.error("Discount amount cannot exceed total payable amount");
      return false;
    }
    return true;
  };

  const validateForm = () => {
    const newErrors = {};
    if (!validateHeaderFields(newErrors)) return false;

    let hasLineItems = false;
    for (let s = 0; s < servicesState.length; s++) {
      const srv = servicesState[s];
      if (!srv.serviceId) {
        toast.error(`Please select a Service in Service block #${s + 1}`);
        focusErrorField(`service-${s}`);
        return false;
      }
      for (let f = 0; f < srv.floors.length; f++) {
        const floor = srv.floors[f];
        if (!floor.floorId) {
          toast.error(
            `Please select a Floor under Service block #${s + 1}, floor block #${f + 1}`,
          );
          focusErrorField(`floor-${s}-${f}`);
          return false;
        }
        for (let a = 0; a < floor.areas.length; a++) {
          const area = floor.areas[a];
          if (!area.areaId) {
            toast.error(
              `Please select an Area under Service block #${s + 1}, Floor block #${f + 1}, area block #${a + 1}`,
            );
            focusErrorField(`area-${s}-${f}-${a}`);
            return false;
          }
          for (let p = 0; p < area.products.length; p++) {
            const prod = area.products[p];
            if (!prod.productId) {
              toast.error(
                `Please complete Product selection under Service #${s + 1} ➔ Floor #${f + 1} ➔ Area #${a + 1}, product #${p + 1}`,
              );
              focusErrorField(`product-${s}-${f}-${a}-${p}`);
              return false;
            }
            hasLineItems = true;
          }
        }
      }
    }

    if (!hasLineItems) {
      toast.error("Please add at least one quotation item");
      focusErrorField("line-items");
      return false;
    }

    if (!validateMilestones(newErrors)) return false;
    if (!validateDiscount()) return false;

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Save & Leave ke liye: allow partial save even with 0 complete items
  const validateFormForPartialSave = () => {
    const newErrors = {};
    if (!validateHeaderFields(newErrors)) return false;

    if (!validateMilestones(newErrors)) return false;
    if (!validateDiscount()) return false;

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Shared payload builder (create + overwrite + save-as-new sab yahi use karte hai)
  const buildPayload = (overrides = {}, servicesList = servicesState) => {
    const flattenedSubs = flattenServicesToSubs(servicesList);
    const subtotal = calculateServicesTotal(servicesList);
    const bookingPct = Number(formData.quotation_booing_confirmation ?? 30);
    const hardwarePct = Number(formData.quotation_hardware ?? 60);
    const installationPct = Number(formData.quotation_installation ?? 10);
    const rawFeeConsultancyPct = Number(formData.quotation_consultancy_design_pct);
    const feeConsultancyPct = Number.isFinite(rawFeeConsultancyPct)
      ? Math.max(rawFeeConsultancyPct, 0)
      : 5;
    const rawFeeInstallationPct = Number(formData.quotation_installation_pct);
    const feeInstallationPct = Number.isFinite(rawFeeInstallationPct)
      ? Math.max(rawFeeInstallationPct, 0)
      : 10;
    const consultancyDesignAmount = calculatePercentageAmount(
      subtotal,
      feeConsultancyPct
    );
    const installationAmount = calculatePercentageAmount(
      subtotal,
      feeInstallationPct
    );
    const discountAmount = normalizeDiscountAmount(
      formData.quotation_discount_amount
    );
    const payloadForm = { ...formData };
    delete payloadForm.quotation_consultancy_design_pct;
    delete payloadForm.quotation_installation_pct;
    delete payloadForm.quotation_discount_pct;
    delete payloadForm.quotation_discount_amount;

    return {
      ...payloadForm,
      ...overrides,
      quotation_buyer_id: Number(formData.quotation_buyer_id),
      quotation_property_id: Number(formData.quotation_property_id),
      quotation_booing_confirmation: bookingPct,
      quotation_hardware: hardwarePct,
      quotation_installation: installationPct,
      quotation_consultancy_design: consultancyDesignAmount,
      quotation_design_amount: 0,
      quotation_consultation_amount: 0,
      quotation_installation_amount: installationAmount,
      quotation_discount_amount: discountAmount,
      quotation_prepared_id: formData.quotation_prepared_id ? Number(formData.quotation_prepared_id) : null,
      subs: flattenedSubs,
    };
  };

  // Popup ke "Save & Leave" ke liye: bina navigate kiye save, success par true/id
  // allowPartial = true -> sirf complete line items save hote hai, adhoore discard.
  const saveWithoutNavigate = async ({ allowPartial = false } = {}) => {
    let payload;
    let hadIncomplete = false;

    if (allowPartial) {
      if (!validateFormForPartialSave()) return false;
      hadIncomplete = hasIncompleteServicesEntries(servicesState);
      payload = buildPayload({}, sanitizeServicesState(servicesState));
      if (!payload.subs.length) {
        const issue = findFirstIncompleteServiceField(servicesState);
        toast.error(issue.message);
        focusErrorField(issue.field);
        return false;
      }
    } else {
      if (!validateForm()) return false;
      payload = buildPayload();
    }

    const notifySkipped = () => {
      if (!hadIncomplete) return;
      const savedCount = payload.subs.length;
      toast.warning(
        `${savedCount} completed line item${savedCount === 1 ? "" : "s"} saved. Incomplete entries were not saved — complete them and save again.`
      );
    };

    const persistPendingState = (savedId) => {
      if (!savedId) return;
      const key = quotationPendingKey(savedId);
      if (allowPartial) {
        savePendingServiceBlocks(key, servicesState);
      } else {
        clearPendingServiceBlocks(key);
      }
    };

    try {
      if (effectiveIsEdit) {
        const res = await updateQuotationMutation.mutateAsync({ id: effectiveId, data: payload });
        const integrity = verifySavedSubsIntegrity(payload.subs, res);
        if (!integrity.ok) {
          toast.error(
            `Save warning: submitted ${integrity.sentCount} items, but server returned ${integrity.returnedCount}. Local draft kept safe.`
          );
          return false;
        }
        if (formData.quotation_finish_work_date) {
          await updateQuotationFinishWorkDateMutation.mutateAsync({
            id: effectiveId,
            finishWorkDate: formData.quotation_finish_work_date,
          });
        }
        clearDraft();
        toast.success("Quotation updated successfully");
        notifySkipped();
        persistPendingState(effectiveId);
        setInitialSnapshot(snapshotKey);
        if (!allowPartial && isEdit) {
          hydratedQuotationKeyRef.current = null;
          refetch?.();
        }
        return true;
      } else {
        const res = await createQuotationMutation.mutateAsync(payload);
        const integrity = verifySavedSubsIntegrity(payload.subs, res);
        if (!integrity.ok) {
          toast.error(
            `Save warning: submitted ${integrity.sentCount} items, but server returned ${integrity.returnedCount}. Local draft kept safe.`
          );
          return false;
        }
        const created = res?.data?.data || res?.data || res;
        const newId =
          created?.id?.toString() ||
          res?.data?.id?.toString() ||
          res?.id?.toString() ||
          "";
        clearDraft();
        toast.success("Quotation created successfully");
        notifySkipped();
        persistPendingState(newId);
        setInitialSnapshot(snapshotKey);
        return newId || true;
      }
    } catch (error) {
      const { message, focusField } = getFriendlySaveError(
        error,
        servicesState,
        "Failed to save quotation"
      );
      toast.error(message);
      if (focusField) focusErrorField(focusField);
      return false;
    }
  };

  const {
    dialogOpen: unsavedDialogOpen,
    isSavingAndLeaving,
    requestNavigate,
    handleStay,
    handleLeaveWithoutSaving,
    handleSaveAndLeave,
  } = useUnsavedChangesGuard({
    isDirty,
    onSave: () => saveWithoutNavigate({ allowPartial: true }),
    onDiscard: () => flushDraft(),
  });

  // Manual Save enforces strict validation so incomplete rows/areas/floors are never silently dropped.
  const handleSubmit = async (e) => {
    e.preventDefault();
    const result = await saveWithoutNavigate({ allowPartial: false });
    if (!result) return;
    if (!isEdit) resetPersistedPage("/quotation-list");
    navigate("/quotation-list", { replace: true });
  };

  const [isSavingContinue, setIsSavingContinue] = useState(false);
  const handleSaveAndContinue = async () => {
    setIsSavingContinue(true);
    try {
      const result = await saveWithoutNavigate({ allowPartial: false });
      if (!result) return;
      if (!isEdit && typeof result === "string") {
        navigate(`/quotation-list/edit/${result}`, { replace: true });
      }
    } finally {
      setIsSavingContinue(false);
    }
  };

  // Edit mode: same quotation ko naye quotation ke roop me, aaj ki date ke saath save karo.
  // Purana quotation untouched rehta hai; naya banne ke baad uske edit page par le jao.
  const [isSavingNew, setIsSavingNew] = useState(false);
  const handleSaveAsNew = async () => {
    if (!validateForm()) return;
    setIsSavingNew(true);
    try {
      const payload = buildPayload({
        quotation_date: new Date().toISOString().split("T")[0],
        quotation_status: "Pending",
        quotation_finish_work_date: "",
      });
      const res = await createQuotationMutation.mutateAsync(payload);
      const created = res?.data?.data || res?.data || res;
      const newId =
        created?.id?.toString() ||
        res?.data?.id?.toString() ||
        res?.id?.toString() ||
        "";
      toast.success("Saved as new quotation with today's date");
      clearDraft();
      clearPendingServiceBlocks(quotationPendingKey(id));
      setInitialSnapshot(snapshotKey);
      navigate(newId ? `/quotation-list/edit/${newId}` : "/quotation-list");
    } catch (error) {
      const { message, focusField } = getFriendlySaveError(
        error,
        servicesState,
        "Failed to save as new quotation"
      );
      toast.error(message);
      if (focusField) focusErrorField(focusField);
    } finally {
      setIsSavingNew(false);
    }
  };

  const buyers = buyersData?.data || [];
  const properties = propertiesData?.data || [];
  const services = servicesData?.data || [];
  const categories = categoriesData?.data || [];
  const floors = floorsData?.data || [];
  const areas = areasData?.data || [];

  // Create mode: masters load hone par Services + Categories sab tick ho jaye
  useEffect(() => {
    if (isEdit || defaultsAppliedRef.current) return;
    if (!categories.length || !services.length) return;
    defaultsAppliedRef.current = true;
    const categoryIds = categories
      .map((c) => c.id?.toString())
      .filter(Boolean)
      .join(",");
    const serviceIds = services
      .map((s) => s.id?.toString())
      .filter(Boolean)
      .join(",");
    const wasPristine = snapshotKey === initialSnapshot;
    setFormData((prev) => ({
      ...prev,
      quotation_category_id: prev.quotation_category_id || categoryIds,
      quotation_service_id: prev.quotation_service_id || serviceIds,
    }));
    if (wasPristine) {
      const nextForm = {
        ...formData,
        quotation_category_id: formData.quotation_category_id || categoryIds,
        quotation_service_id: formData.quotation_service_id || serviceIds,
      };
      setInitialSnapshot(JSON.stringify({ formData: nextForm, servicesState }));
    }
  }, [
    isEdit,
    categories,
    services,
    formData,
    servicesState,
    snapshotKey,
    initialSnapshot,
  ]);

  // Buyer options for the single reusable SelectWithAdd
  // (extraBuyers = abhi-abhi banaya hua buyer, refetch se pehle turant dikhe)
  const buyerOptions = [
    ...(buyers || []).map((b) => ({
      value: b.id?.toString(),
      label: b.buyer_name,
      buyer: b,
    })),
    ...extraBuyers.filter(
      (e) => !(buyers || []).some((b) => b.id?.toString() === e.value)
    ),
  ];

  const filterBuyer = (option, input) => {
    if (!input) return true;
    const q = input.toLowerCase();
    const b = option.data?.buyer || {};
    return (
      option.data.label?.toLowerCase().includes(q) ||
      b.buyer_mobile?.toLowerCase().includes(q) ||
      b.buyer_email?.toLowerCase().includes(q)
    );
  };

  const handleBuyerAdd = (typed = "") => {
    setBuyerFormErrors({});
    setNewBuyer({
      buyer_name: (typed || buyerSearchText || "").trim(),
      buyer_mobile: "",
      buyer_email: "",
      buyer_address: "",
    });
    setBuyerMenuOpen(false);
    setBuyerDialogOpen(true);
  };

  const handleCreateBuyer = async (e) => {
    e?.preventDefault?.();
    const errs = {};
    if (!newBuyer.buyer_name.trim()) errs.buyer_name = "Lead Name is required";
    if (!newBuyer.buyer_mobile) {
      errs.buyer_mobile = "Mobile number is required";
    } else if (newBuyer.buyer_mobile.length !== 10) {
      errs.buyer_mobile = "Mobile must be a 10-digit number";
    }
    if (newBuyer.buyer_email?.trim() && !/\S+@\S+\.\S+/.test(newBuyer.buyer_email.trim())) {
      errs.buyer_email = "Invalid email format";
    }
    setBuyerFormErrors(errs);
    if (Object.keys(errs).length > 0) return;
    try {
      const trimmedName = newBuyer.buyer_name.trim();
      const trimmedMobile = newBuyer.buyer_mobile.trim();
      const res = await createBuyerMutation.mutateAsync({
        buyer_name: trimmedName,
        buyer_mobile: trimmedMobile,
        buyer_email: newBuyer.buyer_email?.trim() || "",
        buyer_address: newBuyer.buyer_address?.trim() || "",
      });
      // Backend shape varies — handle {data:{id}}, {data:{data:{id}}}, {id}
      const created = res?.data?.data || res?.data || res;
      let createdBuyer = created?.id ? created : null;
      let newId =
        created?.id?.toString() ||
        res?.data?.id?.toString() ||
        res?.id?.toString() ||
        "";
      if (!newId) {
        // Create response didn't include the id — pull the fresh list and match
        // the saved lead so it still gets added and auto-selected.
        const refreshed = await refetchBuyers();
        const list = refreshed?.data?.data || [];
        createdBuyer =
          list.find(
            (b) =>
              trimmedMobile && String(b.buyer_mobile || "") === trimmedMobile
          ) ||
          [...list]
            .reverse()
            .find(
              (b) =>
                String(b.buyer_name || "").trim().toLowerCase() ===
                trimmedName.toLowerCase()
            ) ||
          null;
        newId = createdBuyer?.id?.toString() || "";
      }
      const newName = createdBuyer?.buyer_name || trimmedName;
      if (newId) {
        setExtraBuyers((prev) => [
          ...prev.filter((entry) => entry.value !== newId),
          { value: newId, label: newName, buyer: createdBuyer || created },
        ]);
        setFormData((prev) => ({ ...prev, quotation_buyer_id: newId }));
        setErrors((prev) => ({ ...prev, quotation_buyer_id: "" }));
      }
      toast.success("Lead added successfully");
      setBuyerDialogOpen(false);
      setNewBuyer({
        buyer_name: "",
        buyer_mobile: "",
        buyer_email: "",
        buyer_address: "",
      });
      setBuyerSearchText("");
    } catch (error) {
      toast.error(
        error.response?.data?.message || error.message || "Failed to add buyer"
      );
    }
  };

  const checkedCategories = formData.quotation_category_id
    ? formData.quotation_category_id.split(",")
    : [];
  const checkedServices = formData.quotation_service_id
    ? formData.quotation_service_id.split(",")
    : [];

  // Empty-dropdown hint: selected categories ke products asli me KIS service
  // ke neeche hai (e.g. Frame → Smart Switches, not Electrical Automation).
  // Sirf guidance text hai — filter logic bilkul untouched.
  const allServiceIds = services.map((s) => s.id).join(",");
  const { data: catProductsData } = useGetProductsForQuotationQuery(
    formData.quotation_category_id,
    allServiceIds,
    Boolean(formData.quotation_category_id && allServiceIds),
  );
  const catProductsList = catProductsData?.data || [];

  const getProductEmptyHint = (rowServiceId) => {
    const rowSvcName =
      services.find((s) => s.id?.toString() === rowServiceId?.toString())
        ?.service_name || "this service";
    const catNames =
      categories
        .filter((c) => checkedCategories.includes(c.id?.toString()))
        .map((c) => c.category_name)
        .slice(0, 2)
        .join(", ") || "selected categories";
    if (!catProductsList.length)
      return `No products found for '${catNames}'. Add products in Product master first.`;
    const byService = {};
    catProductsList.forEach((p) => {
      const sid = p.service_id?.toString();
      if (!sid || sid === rowServiceId?.toString()) return;
      byService[sid] = (byService[sid] || 0) + 1;
    });
    const others = Object.entries(byService)
      .slice(0, 2)
      .map(([sid, n]) => {
        const nm =
          services.find((s) => s.id?.toString() === sid)?.service_name ||
          "another service";
        return `${n} under '${nm}'`;
      });
    if (!others.length)
      return `No '${catNames}' products under '${rowSvcName}'.`;
    return `No '${catNames}' products under '${rowSvcName}'. Found ${others.join(", ")} — tick that Service above.`;
  };

  // Combined product lookup (just-created + checked-services + all-services lists).
  const findProductById = (pid) =>
    [...extraProducts, ...productsList, ...catProductsList].find(
      (p) => p.id?.toString() === pid?.toString(),
    );

  const getProductOptions = (products) =>
    buildProductOptions(products, {
      getBrandName: (p) =>
        brands.find((b) => b.id?.toString() === p?.brand_id?.toString())
          ?.brand_name || "",
      getCategoryName: (p) =>
        categories.find((c) => c.id?.toString() === p?.category_id?.toString())
          ?.category_name || "",
      getImage: (p) => resolveProductImageUrl(p, productsData?.image_url),
    });

  // API can return the same product row more than once (multiple category /
  // service matches). Keep one option per product id.
  const dedupeProducts = (list = []) => {
    const seenIds = new Set();
    return list.filter((p) => {
      const id = p?.id?.toString();
      if (!id) return true;
      if (seenIds.has(id)) return false;
      seenIds.add(id);
      return true;
    });
  };

  // Row product options: STRICT — only products of this row's Service.
  // Dusri service ka product dikhega hi nahi; khaali ho to hint bolega
  // "No products under 'X' — tick that Service above." Auto-switch nahi hoga.
  const getRowProductOptions = (rowServiceId) => {
    if (!rowServiceId) return [];
    const sid = rowServiceId?.toString();
    const matched = productsList.filter(
      (p) => p.service_id?.toString() === sid,
    );
    const catMatched = catProductsList.filter(
      (p) => p.service_id?.toString() === sid,
    );
    const merged = [...matched];
    const seen = new Set(matched.map((p) => p.id?.toString()));
    catMatched.forEach((p) => {
      if (!seen.has(p.id?.toString())) {
        merged.push(p);
        seen.add(p.id?.toString());
      }
    });
    // Just-created (quick-add) products: only same-service ones
    extraProducts.forEach((e) => {
      if (
        e.service_id?.toString() === sid &&
        !seen.has(e.id?.toString())
      ) {
        merged.push(e);
        seen.add(e.id?.toString());
      }
    });
    return dedupeProducts(merged);
  };

  // Product select: NO auto-set. Row Service kabhi khud nahi badlega.
  // Galat-service product option me aata hi nahi, isliye confusion khatm.
  const handleProductSelect = (
    serviceIndex,
    floorIndex,
    areaIndex,
    prodIndex,
    option,
    srv,
    knownProduct = null,
  ) => {
    const val = option ? option.value : "";
    if (!option) {
      handleNestedFieldChange(
        serviceIndex,
        floorIndex,
        areaIndex,
        prodIndex,
        "productId",
        "",
      );
      return;
    }
    const matched = knownProduct || findProductById(val);
    // No service auto-switch: jo Service row me select hai wahi rahega.
    // product + rate (knownProduct = fresh object, stale lookup bypass)
    handleNestedFieldChange(
      serviceIndex,
      floorIndex,
      areaIndex,
      prodIndex,
      "productId",
      val,
      matched,
    );
  };

  // ── Master quick-add state (Floor / Area / Product) ──
  const [quickName, setQuickName] = useState({
    open: false,
    type: "floor",
    target: null,
    name: "",
    saving: false,
  });
  const [productQA, setProductQA] = useState({
    open: false,
    target: null,
    serviceId: "",
    categoryId: "",
    name: "",
    saving: false,
  });
  const [brandSaving, setBrandSaving] = useState(false);
  const [serviceQA, setServiceQA] = useState({
    open: false,
    target: null,
    name: "",
    saving: false,
  });
  const [extraProducts, setExtraProducts] = useState([]);

  const openQuickName = (type, target, typed) => {
    if (isRestrictedUser) {
      toast.error("You do not have permission to add new items.");
      return;
    }
    setQuickName({ open: true, type, target, name: (typed || "").trim(), saving: false });
  };

  const matchByName = (list, name, key) =>
    (list || []).find(
      (x) => (x[key] || "").toLowerCase() === (name || "").toLowerCase(),
    );

  const saveQuickName = async (name) => {
    // Floor / Area only (same payload as master create pages).
    const { type, target } = quickName;
    if (!target) return;
    setQuickName((p) => ({ ...p, saving: true }));
    try {
      if (type === "floor") {
        await createFloorMutation.mutateAsync({ property_floor: name });
        const r = await refetchFloors();
        const found = matchByName(r.data?.data, name, "property_floor");
        if (found)
          handleNestedFieldChange(target.serviceIndex, target.floorIndex, null, null, "floorId", found.id.toString());
      } else {
        await createAreaMutation.mutateAsync({ property_area: name });
        const r = await refetchAreas();
        const found = matchByName(r.data?.data, name, "property_area");
        if (found)
          handleNestedFieldChange(target.serviceIndex, target.floorIndex, target.areaIndex, null, "areaId", found.id.toString());
      }
      toast.success(`${type === "floor" ? "Floor" : "Area"} added successfully`);
      setQuickName({ open: false, type: "floor", target: null, name: "", saving: false });
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Failed to add");
      setQuickName((p) => ({ ...p, saving: false }));
    }
  };

  const openServiceQA = (target, typed) =>
    setServiceQA({ open: true, target, name: (typed || "").trim(), saving: false });

  // Service quick-add save — dialog master-mirror FormData bhejta hai.
  const saveServiceQA = async (formDataObj) => {
    const { target } = serviceQA;
    if (!target) return;
    setServiceQA((p) => ({ ...p, saving: true }));
    try {
      await createServiceMutation.mutateAsync(formDataObj);
      const r = await refetchServices();
      const sentName = formDataObj.get("service_name");
      const found = matchByName(r.data?.data, sentName, "service_name");
      if (found) {
        const sid = found.id.toString();
        setFormData((prev) => {
          const cur = prev.quotation_service_id ? prev.quotation_service_id.split(",") : [];
          if (cur.includes(sid)) return prev;
          return { ...prev, quotation_service_id: [...cur, sid].join(",") };
        });
        handleNestedFieldChange(target.serviceIndex, null, null, null, "serviceId", sid);
      }
      toast.success("Service added successfully");
      setServiceQA({ open: false, target: null, name: "", saving: false });
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Failed to add service");
      setServiceQA((p) => ({ ...p, saving: false }));
    }
  };

  // Brand add (product dialog ke andar) — id wapas deta hai, dialog khud select karta hai.
  const handleAddBrand = async (name) => {
    setBrandSaving(true);
    try {
      await createBrandMutation.mutateAsync(name);
      const r = await refetchBrands();
      const found = matchByName(r.data?.data, name, "brand_name");
      if (found) toast.success("Brand added successfully");
      return found ? found.id.toString() : null;
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Failed to add brand");
      return null;
    } finally {
      setBrandSaving(false);
    }
  };

  const openProductQA = (target, typed, rowServiceId) =>
    setProductQA({
      open: true,
      target,
      name: (typed || "").trim(),
      serviceId: rowServiceId || "",
      categoryId: checkedCategories[0] || "",
      saving: false,
    });

  const saveProductQA = async (payload) => {
    const { target } = productQA;
    if (!target) return;
    setProductQA((p) => ({ ...p, saving: true }));
    try {
      const res = await createProductMutation.mutateAsync(payload);
      const imagePreview =
        payload.product_image instanceof File
          ? URL.createObjectURL(payload.product_image)
          : "";
      await queryClient.invalidateQueries({ queryKey: ["products-for-quotation"] });
      const r = await refetchQuotationProducts();
      // Prefer create-response (fresh object — stale list bypass), else refetch-find.
      const created = res?.data?.data || res?.data || res;
      let found =
        (r.data?.data || []).find(
          (p) => (p.product_name || "").toLowerCase() === payload.product_name.toLowerCase(),
        ) ||
        (created?.id
          ? {
              id: created.id,
              product_name: created.product_name || payload.product_name,
              product_price:
                created.product_price ?? payload.product_price ?? 0,
              service_id: created.service_id ?? payload.service_id ?? "",
              service_name: created.service_name || "",
              category_id: created.category_id ?? payload.category_id ?? "",
            }
          : null);
      if (found?.id) {
        if (imagePreview) {
          found = { ...found, product_image: imagePreview || found.product_image };
        }
        setExtraProducts((prev) =>
          prev.some((e) => e.id?.toString() === found.id?.toString())
            ? prev
            : [...prev, found],
        );
        // Naye product ki category tick karo taaki refetch-list me bana rahe
        // (warna category filter se bahar ho jayega aur dropdown se gayab lagega).
        const newCatId =
          found.category_id?.toString() || payload.category_id?.toString() || "";
        if (newCatId) {
          setFormData((prev) => {
            const cur = prev.quotation_category_id
              ? prev.quotation_category_id.split(",")
              : [];
            if (cur.includes(newCatId)) return prev;
            return { ...prev, quotation_category_id: [...cur, newCatId].join(",") };
          });
        }
        const srv = servicesState[target.serviceIndex];
        // Quick-add explicit case: naya product kisi aur service ke neeche bana
        // to row ko usi service par le jao (ye silent auto-switch nahi, user ne
        // abhi product banaya hai — toast se batao).
        const newSvc = found.service_id?.toString() || "";
        if (newSvc && srv?.serviceId && newSvc !== srv.serviceId?.toString()) {
          const svcName =
            services.find((s) => s.id?.toString() === newSvc)?.service_name ||
            found.service_name ||
            newSvc;
          handleNestedFieldChange(
            target.serviceIndex,
            null,
            null,
            null,
            "serviceId",
            newSvc
          );
          setFormData((prev) => {
            const cur = prev.quotation_service_id
              ? prev.quotation_service_id.split(",")
              : [];
            if (cur.includes(newSvc)) return prev;
            return { ...prev, quotation_service_id: [...cur, newSvc].join(",") };
          });
          toast.info(`New product is under '${svcName}' — row switched to it`);
        }
        handleProductSelect(
          target.serviceIndex,
          target.floorIndex,
          target.areaIndex,
          target.prodIndex,
          { value: found.id.toString() },
          { serviceId: srv?.serviceId },
          found,
        );
      }
      toast.success("Product added successfully");
      setProductQA({ open: false, target: null, serviceId: "", categoryId: "", name: "", saving: false });
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Failed to add product");
      setProductQA((p) => ({ ...p, saving: false }));
    }
  };

  const brands = brandsData?.data || [];
  const activeMembers = activeMembersData?.data || [];
  const preparedByOptions = activeMembers.map((m) => ({
    id: getSalesTeamMemberId(m)?.toString(),
    name: m.name || m.member_name || "Sales Team Member",
    phone: m.mobile || m.phone || "",
    email: m.email || "",
  }));

  const isFormLoading =
    buyersLoading ||
    propertiesLoading ||
    servicesLoading ||
    categoriesLoading ||
    floorsLoading ||
    areasLoading ||
    brandsLoading ||
    salesTeamLoading ||
    (isEdit && isFetching);

  if (isFormLoading) return <LoadingBar />;

  if (isEdit && isError) {
    return (
      <div className="p-5 text-center">
        <p className="text-red-500 font-semibold">
          Failed to load quotation details.
        </p>
        <Button onClick={() => navigate("/quotation-list")} className="mt-4">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to List
        </Button>
      </div>
    );
  }

  // Calculate totals
  const totalQty = servicesState.reduce((sum, s) => {
    return (
      sum +
      s.floors.reduce((fSum, f) => {
        return (
          fSum +
          f.areas.reduce((aSum, a) => {
            return (
              aSum +
              a.products.reduce((pSum, p) => pSum + (Number(p.quantity) || 0), 0)
            );
          }, 0)
        );
      }, 0)
    );
  }, 0);

  const totalAmount = servicesState.reduce((sum, s) => {
    return (
      sum +
      s.floors.reduce((fSum, f) => {
        return (
          fSum +
          f.areas.reduce((aSum, a) => {
            return (
              aSum +
              a.products.reduce(
                (pSum, p) =>
                  pSum + (Number(p.price) || 0) * (Number(p.quantity) || 0),
                0,
              )
            );
          }, 0)
        );
      }, 0)
    );
  }, 0);

  const rawConsultancyDesignPct = Number(
    formData.quotation_consultancy_design_pct
  );
  const consultancyDesignPct = Number.isFinite(rawConsultancyDesignPct)
    ? Math.max(rawConsultancyDesignPct, 0)
    : 5;
  const rawInstallationPct = Number(
    formData.quotation_installation_pct
  );
  const installationPct = Number.isFinite(rawInstallationPct)
    ? Math.max(rawInstallationPct, 0)
    : 10;
  const consultancyDesignAmount = calculatePercentageAmount(
    totalAmount,
    consultancyDesignPct
  );
  const installationAmount = calculatePercentageAmount(
    totalAmount,
    installationPct
  );

  const discountAmount = normalizeDiscountAmount(
    formData.quotation_discount_amount
  );
  const netPayable = calculateNetPayable({
    hardwareTotal: totalAmount,
    consultancyAmount: consultancyDesignAmount,
    installationAmount,
    discountAmount,
  });

  const resetFeeAmounts = () => {
    setFormData((prev) => ({
      ...prev,
      quotation_consultancy_design_pct: 5,
      quotation_installation_pct: 10,
    }));
  };

  const milestoneTotal =
    (Number(formData.quotation_booing_confirmation) || 0) +
    (Number(formData.quotation_hardware) || 0) +
    (Number(formData.quotation_installation) || 0);

  const milestoneAmounts = calculateMilestoneAmounts(netPayable, [
    formData.quotation_booing_confirmation ?? 30,
    formData.quotation_hardware ?? 60,
    formData.quotation_installation ?? 10,
  ]);

  const activeServicesForRows = services.filter((srv) =>
    checkedServices.includes(srv.id?.toString()),
  );

  return (
    <div className="max-w-full mx-auto px-2 pb-10">
      <PageHeader
        icon={FileText}
        title={isEdit ? "Edit Quotation" : "Add Quotation"}
        description={
          isEdit
            ? "Update quotation details and line items"
            : "Create a new buyer quotation"
        }
        rightContent={
          <Button variant="outline" onClick={() => requestNavigate("/quotation-list")}>
            <ArrowLeft className="w-4 h-4 mr-2" /> Back
          </Button>
        }
      />

      {hasFinishWorkDate && (
        <div className="mt-4 bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 p-4 rounded-xl flex items-center gap-3">
          <CalendarDays className="h-5 w-5 text-amber-600 dark:text-amber-500" />
          <div>
            <p className="font-semibold text-sm">Quotation Finalized</p>
            <p className="text-xs opacity-90">This quotation has a finish work date and cannot be edited.</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-6">
        <Card>
          <CardContent className="p-6">
            <h3 className="text-lg font-semibold mb-4 text-slate-800">
              Basic Details
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              {/* Quotation Date */}
              <div className="space-y-2 md:col-span-2">
                <Label className="flex">
                  Quotation Date <RedStar />
                </Label>
                <Input
                  type="date"
                  name="quotation_date"
                  value={formData.quotation_date}
                  onChange={handleInputChange}
                  required
                />
              </div>

              {/* Validity Date */}
              <div className="space-y-2 md:col-span-2">
                <Label className="flex">
                  Validity Date
                </Label>
                <Input
                  type="date"
                  name="quotation_validity_date"
                  value={formData.quotation_validity_date || ""}
                  onChange={handleInputChange}
                />
              </div>

              {/* Buyer Select */}
              <div className="space-y-2 md:col-span-3" data-error-field="buyer">
                <Label className="flex">
                  Lead <RedStar />
                </Label>
                <SelectWithAdd
                  value={formData.quotation_buyer_id}
                  onChange={(option) => {
                    setFormData((prev) => ({
                      ...prev,
                      quotation_buyer_id: option ? option.value : "",
                    }));
                    setErrors((prev) => ({ ...prev, quotation_buyer_id: "" }));
                  }}
                  options={buyerOptions}
                  placeholder="Search or Select Lead"
                  isLoading={buyersLoading}
                  hasError={Boolean(errors.quotation_buyer_id)}
                  filterOption={filterBuyer}
                  getSubtitle={(o) =>
                    o?.buyer?.buyer_mobile || o?.buyer?.buyer_email
                      ? `${o?.buyer?.buyer_mobile || ""}${o?.buyer?.buyer_mobile && o?.buyer?.buyer_email ? " • " : ""}${o?.buyer?.buyer_email || ""}`
                      : ""
                  }
                  // ── Dropdown placement ──
                  // placement: "bottom-left" | "bottom-right" | "top-left" | "top-right" | "bottom" | "top"
                  // menuPosition: "absolute" = box KE ANDAR | "fixed" = box KE BAHAR (Dialog/overflow ke liye)
                  // Bahar chahiye to: menuPosition="fixed" menuPortalTarget={document.body}
                  placement="bottom-left"
                  menuPosition="absolute"
                  showAddButton={!isRestrictedUser}
                  addLabel={isRestrictedUser ? undefined : "Add New Lead"}
                  renderAddLabel={
                    isRestrictedUser
                      ? undefined
                      : (typed) =>
                          typed?.trim()
                            ? `Add "${typed.trim()}" as New Lead`
                            : "Add New Lead"
                  }
                  onAdd={isRestrictedUser ? undefined : handleBuyerAdd}
                  menuIsOpen={buyerDialogOpen ? false : buyerMenuOpen}
                  onMenuOpen={() => setBuyerMenuOpen(true)}
                  onMenuClose={() => setBuyerMenuOpen(false)}
                  onInputChange={(v, meta) => {
                    if (meta.action === "input-change") setBuyerSearchText(v);
                    return v;
                  }}
                />
              </div>

              {/* Property Select */}
              <div className="space-y-2 md:col-span-3" data-error-field="property">
                <Label className="flex">
                  Property <RedStar />
                </Label>
                <MemoizedSelect
                  options={properties.map((prop) => ({
                    value: prop.id?.toString(),
                    label: prop.property,
                  }))}
                  value={formData.quotation_property_id}
                  onChange={(option) => {
                    setFormData((prev) => ({
                      ...prev,
                      quotation_property_id: option ? option.value : "",
                    }));
                    setErrors((prev) => ({ ...prev, quotation_property_id: "" }));
                  }}
                  placeholder="Select Property"
                  hasError={Boolean(errors.quotation_property_id)}
                />
              </div>

              {/* Prepared By */}
              <div className="space-y-2 md:col-span-2" data-error-field="prepared">
                <Label className="flex">
                  Prepared By
                </Label>
                <PreparedByPicker
                  value={formData.quotation_prepared_id}
                  options={preparedByOptions}
                  onChange={(id) =>
                    setFormData((prev) => ({
                      ...prev,
                      quotation_prepared_id: id,
                    }))
                  }
                />
              </div>
            </div>

            {/* Checkbox Groups */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6 pt-6 border-t dark:border-slate-800">
              {/* Categories Checkboxes */}
              <div>
                <Label className="block text-sm font-semibold mb-3 text-slate-700 dark:text-slate-300">
                  Categories <RedStar />
                </Label>
                <div
                  className="grid grid-cols-2 gap-2 p-3 bg-slate-50 dark:bg-slate-900/50 rounded-lg max-h-[160px] overflow-y-auto border dark:border-slate-800"
                  data-error-field="categories"
                >
                  {categories.map((cat) => (
                    <label
                      key={cat.id}
                      className="flex items-center gap-2 text-sm cursor-pointer select-none"
                    >
                      <input
                        type="checkbox"
                        checked={checkedCategories.includes(cat.id?.toString())}
                        onChange={(e) =>
                          handleCategoryCheckboxChange(cat.id, e.target.checked)
                        }
                        className="rounded border-slate-300 dark:border-slate-700 h-4 w-4 bg-transparent"
                      />
                      <span>{cat.category_name}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Services Checkboxes */}
              <div>
                <Label className="block text-sm font-semibold mb-3 text-slate-700 dark:text-slate-300">
                  Services <RedStar />
                </Label>
                <div
                  className="grid grid-cols-2 gap-2 p-3 bg-slate-50 dark:bg-slate-900/50 rounded-lg max-h-[160px] overflow-y-auto border dark:border-slate-800"
                  data-error-field="services"
                >
                  {services.map((srv) => (
                    <label
                      key={srv.id}
                      className="flex items-center gap-2 text-sm cursor-pointer select-none"
                    >
                      <input
                        type="checkbox"
                        checked={checkedServices.includes(srv.id?.toString())}
                        onChange={(e) =>
                          handleServiceCheckboxChange(srv.id, e.target.checked)
                        }
                        className="rounded border-slate-300 dark:border-slate-700 h-4 w-4 bg-transparent"
                      />
                      <span>{srv.service_name}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Remarks & Status */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6 pt-6 border-t dark:border-slate-800">
              <div className={isEdit ? "md:col-span-1 space-y-2" : "md:col-span-2 space-y-2"}>
                <Label>Remarks</Label>
                <Textarea
                  name="quotation_remarks"
                  value={formData.quotation_remarks}
                  onChange={handleInputChange}
                  placeholder="Enter remarks/notes"
                  className="h-16 resize-none bg-transparent border-slate-200 dark:border-slate-800"
                />
              </div>

              {isEdit && (
                <>
                  <div className="space-y-2">
                    <Label>Status</Label>
                    <select
                      name="quotation_status"
                      value={formData.quotation_status}
                      onChange={handleInputChange}
                      className="w-full border rounded-md h-10 px-3 focus:outline-none focus:ring-2 focus:ring-primary bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 text-sm"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Approved">Approved</option>
                      <option value="Project">Project</option>
                      <option value="Cancel">Cancel</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label>Finish Work Date</Label>
                    <Input
                      type="date"
                      name="quotation_finish_work_date"
                      value={formData.quotation_finish_work_date}
                      onChange={handleInputChange}
                      className="bg-transparent border-slate-200 dark:border-slate-800"
                    />
                  </div>
                </>
              )}
            </div>
          </CardContent>
        </Card>



        {/* Nested Timeline Tree Line Items Section */}
        <Card>
          <CardContent className="p-3 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b dark:border-slate-800 pb-3 mb-6">
              <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200">
                Quotation Items (Hierarchical Setup)
              </h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={async () => {
                  await queryClient.invalidateQueries({ queryKey: ["products-for-quotation"] });
                  await refetchQuotationProducts();
                  toast.success("Product list refreshed");
                }}
                disabled={productsLoading}
                className="shrink-0"
                title="Product master me naya product add kiya ho to list refresh karo"
              >
                <RefreshCw className={`w-4 h-4 mr-1.5 ${productsLoading ? "animate-spin" : ""}`} />
                Refresh Products
              </Button>
              {/* <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setImportDialogOpen(true)}
                disabled={hasFinishWorkDate}
                className="bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800 font-medium shrink-0"
              >
                <FileSpreadsheet className="w-4 h-4 mr-1.5 text-blue-600 dark:text-blue-400" />
                Import from Excel / TSV
              </Button> */}
            </div>

            {!formData.quotation_category_id ||
            !formData.quotation_service_id ? (
              <div className="text-center py-6 bg-slate-50 dark:bg-slate-900/50 border dark:border-slate-800 rounded-lg text-sm text-slate-500 dark:text-slate-400">
                Please select Categories and Services above to enable line item
                entry.
              </div>
            ) : (
              <div className="space-y-8">
              <DragDropContext onDragEnd={handleDragEnd}>
                <Droppable droppableId="services-root" type="service">
                  {(provided) => (
              <div className="relative ml-1.5 sm:ml-4">
                <TimelineLineNavigator
                  type="service"
                  services={servicesState}
                  serviceOptions={services}
                  floorOptions={floors}
                  areaOptions={areas}
                />
                <div
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  className="relative pl-3.5 sm:pl-6 border-l-2 border-slate-200 dark:border-slate-800 space-y-8"
                >
                  {servicesState.map((srv, serviceIndex) => (
                    <Draggable
                      key={srv._uid || `srv-${serviceIndex}`}
                      draggableId={srv._uid || `srv-${serviceIndex}`}
                      index={serviceIndex}
                    >
                      {(dragProvided, dragSnapshot) => (
                    <div
                      ref={dragProvided.innerRef}
                      {...dragProvided.draggableProps}
                      style={dragProvided.draggableProps.style}
                      id={`quotation-service-${serviceIndex}`}
                      className={`p-3 sm:p-5 border dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-950/20 shadow-sm space-y-4 scroll-mt-20 transition-all duration-150 ${
                        dragSnapshot.isDragging
                          ? "shadow-2xl ring-2 ring-primary/50 bg-white dark:bg-slate-900 z-50 opacity-95"
                          : ""
                      }`}
                    >
                    {/* Service Header */}
                    <div className="flex items-center justify-between gap-2 sm:gap-4 border-b dark:border-slate-800 pb-3">
                      <div
                        className="flex-1 min-w-0 flex items-center gap-2 sm:gap-3"
                        data-error-field={`service-${serviceIndex}`}
                      >
                        <Label className="text-sm font-bold text-slate-900 dark:text-slate-100 shrink-0">
                          Service
                        </Label>
                        <div className="flex-1 min-w-0 max-w-md">
                          <SelectWithAdd
                            options={filterAvailableServiceOptions(
                              activeServicesForRows.map((s) => ({
                                value: s.id?.toString(),
                                label: s.service_name,
                              })),
                              servicesState,
                              serviceIndex,
                            )}
                            value={srv.serviceId}
                            onChange={(option) =>
                              handleNestedFieldChange(
                                serviceIndex,
                                null,
                                null,
                                null,
                                "serviceId",
                                option ? option.value : "",
                              )
                            }
                            placeholder="Select Service"
                            isLoading={servicesLoading}
                            showAddButton={!isRestrictedUser}
                            addLabel={isRestrictedUser ? undefined : "Add New Service"}
                            renderAddLabel={isRestrictedUser ? undefined : (typed) =>
                              typed?.trim()
                                ? `Add "${typed.trim()}" as New Service`
                                : "Add New Service"
                            }
                            onAdd={isRestrictedUser ? undefined : (typed) =>
                              openServiceQA(
                                { serviceIndex },
                                typed,
                              )
                            }
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <div
                          {...dragProvided.dragHandleProps}
                          className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-grab active:cursor-grabbing rounded hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
                          title="Drag to reorder Service"
                        >
                          <GripVertical size={18} />
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeService(serviceIndex)}
                          className="text-red-500 hover:text-red-700 h-8 w-8 hover:bg-red-50 dark:hover:bg-red-950/20 shrink-0"
                        >
                          <Trash2 size={16} />
                        </Button>
                      </div>
                    </div>

                    {/* Timeline Floors List */}
                    <div className="relative ml-1.5 sm:ml-4">
                      <TimelineLineNavigator
                        type="floor"
                        serviceIndex={serviceIndex}
                        serviceName={
                          services.find((s) => s.id?.toString() === srv.serviceId)?.service_name
                        }
                        floors={srv.floors}
                        floorOptions={floors}
                        areaOptions={areas}
                      />
                      <Droppable droppableId={`floors-${serviceIndex}`} type="floor">
                        {(floorProvided) => (
                      <div
                        ref={floorProvided.innerRef}
                        {...floorProvided.droppableProps}
                        className="relative pl-3.5 sm:pl-6 border-l-2 border-slate-200 dark:border-slate-800 space-y-4 sm:space-y-6"
                      >
                        {srv.floors.map((floor, floorIndex) => (
                          <Draggable
                            key={floor._uid || `flr-${serviceIndex}-${floorIndex}`}
                            draggableId={floor._uid || `flr-${serviceIndex}-${floorIndex}`}
                            index={floorIndex}
                          >
                            {(flrDragProvided, flrDragSnapshot) => (
                          <div
                            ref={flrDragProvided.innerRef}
                            {...flrDragProvided.draggableProps}
                            style={flrDragProvided.draggableProps.style}
                            id={`quotation-floor-${serviceIndex}-${floorIndex}`}
                            className={`relative space-y-4 rounded-lg scroll-mt-20 transition-all duration-150 ${
                              flrDragSnapshot.isDragging
                                ? "p-3 bg-white dark:bg-slate-900 shadow-xl ring-2 ring-blue-500/50 z-40 opacity-95"
                                : ""
                            }`}
                          >
                          {/* Bullet for Floor */}
                          <div className="absolute -left-[22px] sm:-left-[31px] top-1.5 w-4 h-4 sm:w-4.5 sm:h-4.5 rounded-full border-4 border-white dark:border-slate-900 bg-blue-600 flex items-center justify-center">
                            <div className="w-1 sm:w-1.5 h-1 sm:h-1.5 rounded-full bg-white"></div>
                          </div>

                          {/* Floor Header */}
                          <div className="flex items-center justify-between gap-2 sm:gap-4 border-b dark:border-slate-800 pb-2">
                            <div
                              className="flex-1 min-w-0 flex items-center gap-2 sm:gap-3"
                              data-error-field={`floor-${serviceIndex}-${floorIndex}`}
                            >
                              <Label className="text-xs font-bold text-slate-700 dark:text-slate-300 shrink-0">
                                Floor
                              </Label>
                              <div className="flex-1 min-w-0 max-w-md">
                                <SelectWithAdd
                                  options={floors.map((flr) => ({
                                    value: flr.id?.toString(),
                                    label: flr.property_floor,
                                  }))}
                                  value={floor.floorId}
                                  onChange={(option) =>
                                    handleNestedFieldChange(
                                      serviceIndex,
                                      floorIndex,
                                      null,
                                      null,
                                      "floorId",
                                      option ? option.value : "",
                                    )
                                  }
                                  placeholder="Select Floor"
                                  isLoading={floorsLoading}
                                  showAddButton={!isRestrictedUser}
                                  addLabel={isRestrictedUser ? undefined : "Add New Floor"}
                                  renderAddLabel={isRestrictedUser ? undefined : (typed) =>
                                    typed?.trim()
                                      ? `Add "${typed.trim()}" as New Floor`
                                      : "Add New Floor"
                                  }
                                  onAdd={isRestrictedUser ? undefined : (typed) =>
                                    openQuickName(
                                      "floor",
                                      { serviceIndex, floorIndex },
                                      typed,
                                    )
                                  }
                                />
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <div
                                {...flrDragProvided.dragHandleProps}
                                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-grab active:cursor-grabbing rounded hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
                                title="Drag to reorder Floor"
                              >
                                <GripVertical size={16} />
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() =>
                                  removeFloor(serviceIndex, floorIndex)
                                }
                                className="text-red-500 hover:text-red-700 h-7 w-7 hover:bg-red-50 dark:hover:bg-red-950/20 shrink-0"
                              >
                                <Trash2 size={14} />
                              </Button>
                            </div>
                          </div>

                          {/* Timeline Areas List */}
                          <div className="relative ml-1.5 sm:ml-4">
                            <TimelineLineNavigator
                              type="area"
                              serviceIndex={serviceIndex}
                              serviceName={
                                services.find((s) => s.id?.toString() === srv.serviceId)?.service_name
                              }
                              floorIndex={floorIndex}
                              floorName={
                                floors.find((f) => f.id?.toString() === floor.floorId)?.property_floor
                              }
                              areas={floor.areas}
                              areaOptions={areas}
                              allFloors={srv.floors}
                              floorOptions={floors}
                            />
                            <Droppable droppableId={`areas-${serviceIndex}-${floorIndex}`} type="area">
                              {(areaProvided) => (
                            <div
                              ref={areaProvided.innerRef}
                              {...areaProvided.droppableProps}
                              className="relative pl-3.5 sm:pl-6 border-l-2 border-dashed border-slate-200 dark:border-slate-800 space-y-4 sm:space-y-6"
                            >
                              {floor.areas.map((area, areaIndex) => (
                                <Draggable
                                  key={area._uid || `area-${serviceIndex}-${floorIndex}-${areaIndex}`}
                                  draggableId={area._uid || `area-${serviceIndex}-${floorIndex}-${areaIndex}`}
                                  index={areaIndex}
                                >
                                  {(areaDragProvided, areaDragSnapshot) => (
                                <div
                                  ref={areaDragProvided.innerRef}
                                  {...areaDragProvided.draggableProps}
                                  style={areaDragProvided.draggableProps.style}
                                  id={`quotation-area-${serviceIndex}-${floorIndex}-${areaIndex}`}
                                  className={`relative space-y-3 pt-1 rounded-lg scroll-mt-20 transition-all duration-150 ${
                                    areaDragSnapshot.isDragging
                                      ? "p-2 bg-white dark:bg-slate-900 shadow-xl ring-2 ring-amber-500/50 z-30 opacity-95"
                                      : ""
                                  }`}
                                >
                                {/* Bullet for Area */}
                                <div className="absolute -left-[22px] sm:-left-[31px] top-3 sm:top-3.5 w-4 h-4 sm:w-4.5 sm:h-4.5 rounded-full border-4 border-white dark:border-slate-900 bg-amber-600 flex items-center justify-center">
                                  <div className="w-1 sm:w-1.5 h-1 sm:h-1.5 rounded-full bg-white"></div>
                                </div>

                                {/* Area Header */}
                                <div className="flex items-center justify-between gap-2 sm:gap-4">
                                  <div
                                    className="flex-1 min-w-0 flex items-center gap-2 sm:gap-3"
                                    data-error-field={`area-${serviceIndex}-${floorIndex}-${areaIndex}`}
                                  >
                                    <Label className="text-xs font-bold text-slate-700 dark:text-slate-300 shrink-0">
                                      Area
                                    </Label>
                                    <div className="flex-1 min-w-0 max-w-md">
                                      <SelectWithAdd
                                        options={areas.map((ar) => ({
                                          value: ar.id?.toString(),
                                          label: ar.property_area,
                                        }))}
                                        value={area.areaId}
                                        onChange={(option) =>
                                          handleNestedFieldChange(
                                            serviceIndex,
                                            floorIndex,
                                            areaIndex,
                                            null,
                                            "areaId",
                                            option ? option.value : "",
                                          )
                                        }
                                        placeholder="Select Area"
                                        isLoading={areasLoading}
                                        showAddButton={!isRestrictedUser}
                                        addLabel={isRestrictedUser ? undefined : "Add New Area"}
                                        renderAddLabel={isRestrictedUser ? undefined : (typed) =>
                                          typed?.trim()
                                            ? `Add "${typed.trim()}" as New Area`
                                            : "Add New Area"
                                        }
                                        onAdd={isRestrictedUser ? undefined : (typed) =>
                                          openQuickName(
                                            "area",
                                            { serviceIndex, floorIndex, areaIndex },
                                            typed,
                                          )
                                        }
                                      />
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0">
                                    <div
                                      {...areaDragProvided.dragHandleProps}
                                      className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-grab active:cursor-grabbing rounded hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
                                      title="Drag to reorder Area"
                                    >
                                      <GripVertical size={16} />
                                    </div>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      onClick={() =>
                                        removeArea(
                                          serviceIndex,
                                          floorIndex,
                                          areaIndex,
                                        )
                                      }
                                      className="text-red-500 hover:text-red-700 h-7 w-7 hover:bg-red-50 dark:hover:bg-red-950/20 shrink-0"
                                    >
                                      <Trash2 size={14} />
                                    </Button>
                                  </div>
                                </div>

                                {/* Products Block */}
                                <div className="pl-2 sm:pl-3 bg-white dark:bg-slate-900/40 p-2 sm:p-3 rounded-lg border dark:border-slate-800 ml-0 sm:ml-2 space-y-2">
                                  <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                                    Products
                                  </div>

                                  {/* Desktop Table Header */}
                                  <div className="hidden md:grid grid-cols-6 gap-3 mb-2 text-xs font-bold text-slate-400 dark:text-slate-500 border-b dark:border-slate-800 pb-1.5">
                                    <div className="col-span-3">Product Name</div>
                                    <div className="col-span-1">Rate</div>
                                    <div className="col-span-1">Quantity</div>
                                    <div className="col-span-1 pl-2">Amount</div>
                                  </div>

                                  <Droppable
                                    droppableId={`products-${serviceIndex}-${floorIndex}-${areaIndex}`}
                                    type="product"
                                  >
                                    {(prodDroppableProvided) => (
                                      <div
                                        ref={prodDroppableProvided.innerRef}
                                        {...prodDroppableProvided.droppableProps}
                                      >
                                  {area.products.map((prod, prodIndex) => {
                                    const rowAmount =
                                      (Number(prod.price) || 0) *
                                      (Number(prod.quantity) || 0);

                                    return (
                                      <Draggable
                                        key={prod._uid || `prod-${serviceIndex}-${floorIndex}-${areaIndex}-${prodIndex}`}
                                        draggableId={prod._uid || `prod-${serviceIndex}-${floorIndex}-${areaIndex}-${prodIndex}`}
                                        index={prodIndex}
                                      >
                                        {(prodDragProvided, prodDragSnapshot) => (
                                      <div
                                        ref={prodDragProvided.innerRef}
                                        {...prodDragProvided.draggableProps}
                                        style={prodDragProvided.draggableProps.style}
                                        className={`grid grid-cols-1 md:grid-cols-6 gap-2 md:gap-3 items-center border-b dark:border-slate-800/60 pb-2 mb-2 last:border-0 last:pb-0 last:mb-0 rounded p-1 transition-all duration-150 ${
                                          prodDragSnapshot.isDragging
                                            ? "bg-white dark:bg-slate-900 shadow-xl ring-2 ring-primary/50 z-20 opacity-95"
                                            : "bg-transparent"
                                        }`}
                                      >
                                        {/* Product select */}
                                        <div
                                          className="w-full md:col-span-3 min-w-0 flex items-center gap-2"
                                          data-error-field={`product-${serviceIndex}-${floorIndex}-${areaIndex}-${prodIndex}`}
                                        >
                                          <ProductThumbnail
                                            src={resolveProductImageUrl(
                                              findProductById(prod.productId),
                                              productsData?.image_url,
                                            )}
                                            size={32}
                                          />
                                          <div className="flex-1 min-w-0">
                                          <SelectWithAdd
                                            options={getProductOptions(
                                              getRowProductOptions(srv.serviceId),
                                            )}
                                            filterOption={filterProductOption}
                                            getSubtitle={(option) =>
                                              option.subtitle
                                            }
                                            value={prod.productId}
                                            onChange={(option) =>
                                              handleProductSelect(
                                                serviceIndex,
                                                floorIndex,
                                                areaIndex,
                                                prodIndex,
                                                option,
                                                srv,
                                              )
                                            }
                                            placeholder={
                                              !srv.serviceId
                                                ? "Select Service First"
                                                : "Select Product"
                                            }
                                            noOptionsMessage={getProductEmptyHint(
                                              srv.serviceId,
                                            )}
                                            isLoading={productsLoading}
                                            isDisabled={
                                              !srv.serviceId || productsLoading
                                            }
                                            showAddButton={!isRestrictedUser}
                                            addLabel={isRestrictedUser ? undefined : "Add New Product"}
                                            renderAddLabel={isRestrictedUser ? undefined : (typed) =>
                                              typed?.trim()
                                                ? `Add "${typed.trim()}" as New Product`
                                                : "Add New Product"
                                            }
                                            onAdd={isRestrictedUser ? undefined : (typed) =>
                                              openProductQA(
                                                {
                                                  serviceIndex,
                                                  floorIndex,
                                                  areaIndex,
                                                  prodIndex,
                                                },
                                                typed,
                                                srv.serviceId,
                                              )
                                            }
                                          />
                                          </div>
                                        </div>

                                        {/* Row with Price, Quantity, Amount and Delete (stacked on mobile, 3 cols on desktop) */}
                                        <div className="w-full md:col-span-3 flex items-center gap-2 md:grid md:grid-cols-3 md:gap-3">
                                          {/* Price input */}
                                          <div className="flex-1 min-w-[70px] md:w-full md:col-span-1 flex items-center gap-1">
                                            <Label className="text-[10px] md:hidden text-slate-500 font-medium shrink-0">
                                              Rate:
                                            </Label>
                                            <Input
                                              type="number"
                                              value={prod.price}
                                              readOnly={isRestrictedUser}
                                              disabled={isRestrictedUser}
                                              onChange={(e) =>
                                                !isRestrictedUser &&
                                                handleNestedFieldChange(
                                                  serviceIndex,
                                                  floorIndex,
                                                  areaIndex,
                                                  prodIndex,
                                                  "price",
                                                  e.target.value,
                                                )
                                              }
                                              className={`h-8 text-xs bg-transparent border-slate-200 dark:border-slate-800 ${
                                                isRestrictedUser ? "opacity-75 cursor-not-allowed bg-slate-50 dark:bg-slate-900" : ""
                                              }`}
                                              placeholder="Rate"
                                            />
                                          </div>

                                          {/* Quantity input */}
                                          <div className="w-20 md:w-full md:col-span-1 flex items-center gap-1">
                                            <Label className="text-[10px] md:hidden text-slate-500 font-medium shrink-0">
                                              Qty:
                                            </Label>
                                            <Input
                                              type="number"
                                              min="1"
                                              value={prod.quantity}
                                              onChange={(e) =>
                                                handleNestedFieldChange(
                                                  serviceIndex,
                                                  floorIndex,
                                                  areaIndex,
                                                  prodIndex,
                                                  "quantity",
                                                  e.target.value,
                                                )
                                              }
                                              className="h-8 text-xs bg-transparent border-slate-200 dark:border-slate-800"
                                              placeholder="Qty"
                                            />
                                          </div>

                                          {/* Amount & Trash */}
                                          <div className="shrink-0 md:w-full md:col-span-1 flex items-center justify-between md:pl-2 gap-1">
                                            <div className="flex items-center gap-1">
                                              <span className="text-[10px] md:hidden text-slate-500 font-medium">
                                                Amt:
                                              </span>
                                              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                                ₹{rowAmount.toLocaleString("en-IN")}
                                              </span>
                                            </div>
                                            <div className="flex items-center gap-1 shrink-0">
                                              {effectiveIsEdit && (
                                                <LineItemSaveDot
                                                  saved={isLineItemSavedInCrm({
                                                    isEdit: effectiveIsEdit,
                                                    savedLookup: savedLineLookup,
                                                    srv,
                                                    floor,
                                                    area,
                                                    prod,
                                                  })}
                                                />
                                              )}
                                              <div
                                                {...prodDragProvided.dragHandleProps}
                                                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-grab active:cursor-grabbing rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                                title="Drag to reorder Product"
                                              >
                                                <GripVertical size={16} />
                                              </div>
                                              <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                onClick={() =>
                                                  removeProduct(
                                                    serviceIndex,
                                                    floorIndex,
                                                    areaIndex,
                                                    prodIndex,
                                                    prod.id,
                                                  )
                                                }
                                                className="text-red-500 hover:text-red-700 h-7 w-7 shrink-0"
                                              >
                                                <Trash2 size={14} />
                                              </Button>
                                            </div>
                                          </div>
                                        </div>

                                        {/* Remark / Notes (per item) */}
                                        <div className="col-span-full">
                                          <Input
                                            value={prod.notes || ""}
                                            onChange={(e) =>
                                              handleNestedFieldChange(
                                                serviceIndex,
                                                floorIndex,
                                                areaIndex,
                                                prodIndex,
                                                "notes",
                                                e.target.value,
                                              )
                                            }
                                            className="h-8 text-xs bg-transparent border-slate-200 dark:border-slate-800"
                                            placeholder="Remark / Notes (optional) — shown in the report"
                                          />
                                        </div>
                                      </div>
                                        )}
                                      </Draggable>
                                    );
                                  })}
                                      {prodDroppableProvided.placeholder}
                                      </div>
                                    )}
                                  </Droppable>

                                  {/* Add Product Link */}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      addProduct(
                                        serviceIndex,
                                        floorIndex,
                                        areaIndex,
                                      )
                                    }
                                    className="text-blue-600 hover:text-blue-800 text-xs font-semibold flex items-center gap-1 mt-2.5 hover:underline"
                                  >
                                    + Add Product
                                  </button>
                                </div>
                                </div>
                                  )}
                                </Draggable>
                              ))}

                              {areaProvided.placeholder}

                            {/* Add Area Button */}
                            <button
                              type="button"
                              onClick={() => addArea(serviceIndex, floorIndex)}
                              className="border border-dashed border-amber-300 hover:border-amber-400 bg-amber-50/50 hover:bg-amber-50 dark:bg-amber-950/10 dark:hover:bg-amber-950/20 text-amber-800 dark:text-amber-300 text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1 mt-3 transition-all duration-200"
                            >
                              <Plus size={12} /> Add Area
                            </button>
                            </div>
                            )}
                          </Droppable>
                          </div>
                        </div>
                          )}
                        </Draggable>
                      ))}

                      {floorProvided.placeholder}

                      {/* Add Floor Button */}
                      <button
                        type="button"
                        onClick={() => addFloor(serviceIndex)}
                        className="w-full py-2 border border-dashed border-blue-300 hover:border-blue-400 bg-blue-50/50 hover:bg-blue-50 dark:bg-blue-950/10 dark:hover:bg-blue-950/20 text-blue-800 dark:text-blue-300 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-all duration-200 mt-4"
                      >
                        <Plus size={12} /> Add Floor
                      </button>

                      {/* Service Subtotal */}
                      <div className="flex justify-between items-center bg-slate-50 dark:bg-slate-900/10 p-3 rounded-xl font-bold border border-slate-200 dark:border-slate-800 mt-4">
                        <div className="text-sm text-slate-700 dark:text-slate-300">
                          {services.find((s) => s.id?.toString() === srv.serviceId)?.service_name || "Service Total"} Total
                        </div>
                        <div className="text-base text-slate-800 dark:text-slate-200">
                          ₹{calculateServiceTotal(srv).toLocaleString("en-IN")}
                        </div>
                      </div>
                      </div>
                      )}
                      </Droppable>
                    </div>
                    </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>
              </div>
                  )}
                </Droppable>
              </DragDropContext>

                {/* Add Service Button */}
                <button
                  type="button"
                  onClick={addService}
                  data-error-field="line-items"
                  className="w-full py-2.5 border border-dashed border-purple-300 hover:border-purple-400 bg-purple-50/50 hover:bg-purple-50 dark:bg-purple-950/10 dark:hover:bg-purple-950/20 text-purple-800 dark:text-purple-300 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-all duration-200 mt-6"
                >
                  <Plus size={14} /> Add Service
                </button>

                {/* Consultancy & Installation Charges */}
                <Card className="mt-4">
                  <CardContent className="p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b dark:border-slate-800 pb-3 mb-4">
                      <div>
                        <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                          <CreditCard className="w-5 h-5 text-primary" />
                          Consultancy & Installation Charges (%)
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Set charges percentage distribution on line-item total (amount calculated below)
                        </p>
                      </div>
                      {(consultancyDesignPct !== 5 || installationPct !== 10) && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                          onClick={resetFeeAmounts}
                        >
                          <RotateCcw className="w-3 h-3 mr-1" />
                          Reset (5% / 10%)
                        </Button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Consultancy & Design */}
                      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-2">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                            Consultancy & Design
                          </Label>
                          <span className="text-xs font-bold text-primary">
                            {consultancyDesignPct}%
                          </span>
                        </div>
                        <div className="relative">
                          <Input
                            type="number"
                            name="quotation_consultancy_design_pct"
                            data-error-field="quotation_consultancy_design_pct"
                            min="0"
                            max="100"
                            step="any"
                            value={formData.quotation_consultancy_design_pct ?? ""}
                            onChange={handleInputChange}
                            onBlur={() => handleFeeBlur("quotation_consultancy_design_pct")}
                            className="pr-8 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                            placeholder="5"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">
                            %
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                          Consultancy, engineering & system design
                        </p>
                        {totalAmount > 0 && (
                          <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400 pt-1 border-t dark:border-slate-800/80">
                            ≈ ₹{consultancyDesignAmount.toLocaleString("en-IN")}
                          </div>
                        )}
                      </div>

                      {/* Installation */}
                      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-2">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                            Installation
                          </Label>
                          <span className="text-xs font-bold text-primary">
                            {installationPct}%
                          </span>
                        </div>
                        <div className="relative">
                          <Input
                            type="number"
                            name="quotation_installation_pct"
                            data-error-field="quotation_installation_pct"
                            min="0"
                            max="100"
                            step="any"
                            value={formData.quotation_installation_pct ?? ""}
                            onChange={handleInputChange}
                            onBlur={() => handleFeeBlur("quotation_installation_pct")}
                            className="pr-8 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                            placeholder="10"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">
                            %
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                          Testing, installation & commissioning
                        </p>
                        {totalAmount > 0 && (
                          <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400 pt-1 border-t dark:border-slate-800/80">
                            ≈ ₹{installationAmount.toLocaleString("en-IN")}
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Discount on Hardware */}
                <DiscountHardwareCard
                  hardwareTotal={totalAmount}
                  consultancyAmount={consultancyDesignAmount}
                  installationAmount={installationAmount}
                  discountAmount={discountAmount}
                  onDiscountAmountChange={handleDiscountAmountChange}
                />

                 {/* Payment Milestones Section */}
        <Card>
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b dark:border-slate-800 pb-3 mb-4">
              <div>
                <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-primary" />
                  Payment Milestones (%)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Set milestone percentage distribution as per requirement (must total 100%)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                    milestoneTotal === 100
                      ? "bg-green-100 text-green-700 dark:bg-green-950/50 dark:text-green-400 border border-green-200 dark:border-green-800"
                      : "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400 border border-amber-200 dark:border-amber-800"
                  }`}
                >
                  {milestoneTotal === 100 ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5" />
                  )}
                  Total: {milestoneTotal}%
                </span>
                {(Number(formData.quotation_booing_confirmation) !== 30 ||
                  Number(formData.quotation_hardware) !== 60 ||
                  Number(formData.quotation_installation) !== 10) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                    onClick={() => {
                      setFormData((prev) => ({
                        ...prev,
                        quotation_booing_confirmation: 30,
                        quotation_hardware: 60,
                        quotation_installation: 10,
                      }));
                    }}
                  >
                    <RotateCcw className="w-3 h-3 mr-1" />
                    Reset (30 / 60 / 10)
                  </Button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Milestone 1 */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    1. Booking Advance
                  </Label>
                  <span className="text-xs font-bold text-primary">
                    {formData.quotation_booing_confirmation ?? 30}%
                  </span>
                </div>
                <div className="relative">
                  <Input
                    type="number"
                    name="quotation_booing_confirmation"
                    data-error-field="quotation_booing_confirmation"
                    min="0"
                    max="100"
                    step="1"
                    value={formData.quotation_booing_confirmation ?? ""}
                    onChange={handleInputChange}
                    className={`pr-8 bg-white dark:bg-slate-900 ${
                      errors.quotation_booing_confirmation
                        ? "border-red-500 focus-visible:ring-red-500"
                        : "border-slate-200 dark:border-slate-800"
                    }`}
                    placeholder="30"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">
                    %
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                  Upon Booking Advance
                </p>
                {totalAmount > 0 && (
                  <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400 pt-1 border-t dark:border-slate-800/80">
                    ≈ ₹{milestoneAmounts[0].toLocaleString("en-IN")}
                  </div>
                )}
              </div>

              {/* Milestone 2 */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    2. Before Hardware Ordering
                  </Label>
                  <span className="text-xs font-bold text-primary">
                    {formData.quotation_hardware ?? 60}%
                  </span>
                </div>
                <div className="relative">
                  <Input
                    type="number"
                    name="quotation_hardware"
                    data-error-field="quotation_hardware"
                    min="0"
                    max="100"
                    step="1"
                    value={formData.quotation_hardware ?? ""}
                    onChange={handleInputChange}
                    className={`pr-8 bg-white dark:bg-slate-900 ${
                      errors.quotation_booing_confirmation
                        ? "border-red-500 focus-visible:ring-red-500"
                        : "border-slate-200 dark:border-slate-800"
                    }`}
                    placeholder="60"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">
                    %
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                  Upon hardware ordering & dispatch
                </p>
                {totalAmount > 0 && (
                  <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400 pt-1 border-t dark:border-slate-800/80">
                    ≈ ₹{milestoneAmounts[1].toLocaleString("en-IN")}
                  </div>
                )}
              </div>

              {/* Milestone 3 */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    3.After installtion
                  </Label>
                  <span className="text-xs font-bold text-primary">
                    {formData.quotation_installation ?? 10}%
                  </span>
                </div>
                <div className="relative">
                  <Input
                    type="number"
                    name="quotation_installation"
                    data-error-field="quotation_installation"
                    min="0"
                    max="100"
                    step="1"
                    value={formData.quotation_installation ?? ""}
                    onChange={handleInputChange}
                    className={`pr-8 bg-white dark:bg-slate-900 ${
                      errors.quotation_booing_confirmation
                        ? "border-red-500 focus-visible:ring-red-500"
                        : "border-slate-200 dark:border-slate-800"
                    }`}
                    placeholder="10"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">
                    %
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                  Upon installation & pre-commissioning
                </p>
                {totalAmount > 0 && (
                  <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400 pt-1 border-t dark:border-slate-800/80">
                    ≈ ₹{milestoneAmounts[2].toLocaleString("en-IN")}
                  </div>
                )}
              </div>
            </div>
            {errors.quotation_booing_confirmation && (
              <p className="text-xs text-red-500 font-medium mt-3 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5" />
                {errors.quotation_booing_confirmation}
              </p>
            )}
          </CardContent>
        </Card>

                {/* Summary Row */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 bg-slate-100 dark:bg-slate-900/60 p-3 sm:p-4 rounded-xl font-bold border dark:border-slate-800 mt-6">
                  <div className="text-sm text-slate-700 dark:text-slate-300">
                    Total Items Quantity:{" "}
                    <span className="text-slate-900 dark:text-slate-100">
                      {totalQty}
                    </span>
                  </div>
                  <div className="text-left sm:text-right">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Hardware ₹{totalAmount.toLocaleString("en-IN")} + Fees ₹
                      {(consultancyDesignAmount + installationAmount).toLocaleString("en-IN")} − Discount ₹
                      {discountAmount.toLocaleString("en-IN")}
                    </div>
                    <div className="text-base text-slate-800 dark:text-slate-200">
                      Net Payable:{" "}
                      <span className="text-green-600 dark:text-green-400">
                        ₹{netPayable.toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

       

        {/* Action Buttons */}
        <div className="flex flex-wrap justify-end gap-2 mt-4 pt-4 border-t dark:border-slate-800">
          <AutosaveHint
            lastSavedAt={lastSavedAt}
            serverStatus={serverStatus}
            serverSavedAt={serverSavedAt}
            serverError={serverError}
            localOnly={!isEdit || hasFinishWorkDate}
            showReset={hasDraft || snapshotKey !== initialSnapshot}
            onReset={handleResetPersistedData}
            disabled={isSubmitting || isSavingNew || isSavingContinue}
            className="mr-auto"
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => requestNavigate("/quotation-list")}
            disabled={isSubmitting || isSavingContinue}
          >
            Cancel
          </Button>
          {isEdit && (
            <Button
              type="button"
              variant="outline"
              onClick={handleSaveAsNew}
              disabled={isSubmitting || isSavingNew || isSavingContinue}
              title="Keep current quotation as-is, save a copy as new quotation with today's date"
            >
              {isSavingNew ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 mr-2" /> Save as New
                </>
              )}
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={handleSaveAndContinue}
            disabled={isSubmitting || isSavingNew || isSavingContinue || hasFinishWorkDate}
            title={isEdit ? "Save changes and stay on this page" : "Save quotation and continue in edit mode"}
          >
            {isSavingContinue ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...
              </>
            ) : (
              isEdit ? "Save & Stay" : "Save & Edit"
            )}
          </Button>
          <Button type="submit" disabled={isSubmitting || isSavingContinue || hasFinishWorkDate}>
            {isSubmitting && !isSavingNew && !isSavingContinue ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...
              </>
            ) : (
              <>
                <Save className="w-4 h-4 mr-2" /> {isEdit ? "Save Changes" : "Save Quotation"}
              </>
            )}
          </Button>
        </div>
      </form>
      <UnsavedChangesDialog
        open={unsavedDialogOpen}
        onStay={handleStay}
        onLeaveWithoutSaving={handleLeaveWithoutSaving}
        onSaveAndLeave={handleSaveAndLeave}
        isSaving={isSavingAndLeaving}
      />
      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => {
          setConfirmOpen(false);
          setPendingDelete(null);
          setPendingServiceSwitch(null);
        }}
        onConfirm={handleConfirmDelete}
        title={pendingServiceSwitch ? "Change Service?" : "Delete Line Item"}
        description={
          pendingServiceSwitch
            ? "Changing the Service for this block will clear its currently selected products. Do you want to continue?"
            : "Are you sure you want to delete this line item?"
        }
        confirmText={pendingServiceSwitch ? "Change Service" : "Delete"}
      />
      <ImportQuotationDialog
        isOpen={importDialogOpen}
        onClose={() => setImportDialogOpen(false)}
        onApply={handleApplyImport}
        services={services}
        floors={floors}
        areas={areas}
        products={productsList}
        categories={categories}
      />
      {/* Floor / Area quick-add (dropdown footer "+ Add" ise kholta hai) */}
      <QuickNameDialog
        open={quickName.open}
        onClose={() =>
          !quickName.saving &&
          setQuickName({ open: false, type: "floor", target: null, name: "", saving: false })
        }
        onSave={saveQuickName}
        saving={quickName.saving}
        title={quickName.type === "floor" ? "Add New Floor" : "Add New Area"}
        label={quickName.type === "floor" ? "Floor Name" : "Area Name"}
        placeholder={
          quickName.type === "floor" ? "e.g. Second Floor" : "e.g. Living Room"
        }
        initialName={quickName.name}
      />
      {/* Product quick-add (product dropdown footer "+ Add Product" ise kholta hai) */}
      <ProductQuickAddDialog
        open={productQA.open}
        onClose={() =>
          !productQA.saving &&
          setProductQA({ open: false, target: null, serviceId: "", categoryId: "", name: "", saving: false })
        }
        onSave={saveProductQA}
        saving={productQA.saving}
        services={services}
        categories={categories}
        brands={brands}
        initialName={productQA.name}
        initialServiceId={productQA.serviceId}
        initialCategoryId={productQA.categoryId}
        brandSaving={brandSaving}
        onAddBrand={handleAddBrand}
      />
      {/* Service quick-add (service dropdown footer "+ Add Service" ise kholta hai) */}
      <ServiceQuickAddDialog
        open={serviceQA.open}
        onClose={() =>
          !serviceQA.saving &&
          setServiceQA({ open: false, target: null, name: "", saving: false })
        }
        onSave={saveServiceQA}
        saving={serviceQA.saving}
        initialName={serviceQA.name}
      />
      {/* Buyer quick-add dialog (single reusable SelectWithAdd ka Add button ise kholta hai) */}
      <Dialog
        open={buyerDialogOpen}
        onOpenChange={(open) => {
          if (!open && !createBuyerMutation.isPending) setBuyerDialogOpen(false);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-blue-600" />
              Add New Lead
            </DialogTitle>
            <DialogDescription>
              Quickly register a lead without leaving the quotation form. It
              will be auto-selected after saving.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateBuyer} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>
                Lead Name <span className="text-red-500">*</span>
              </Label>
              <Input
                value={newBuyer.buyer_name}
                onChange={(e) =>
                  setNewBuyer((p) => ({ ...p, buyer_name: e.target.value }))
                }
                placeholder="Enter lead name"
                autoFocus
              />
              {buyerFormErrors.buyer_name && (
                <p className="text-xs text-red-500">{buyerFormErrors.buyer_name}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>
                  Mobile Number <span className="text-red-500">*</span>
                </Label>
                <Input
                  value={newBuyer.buyer_mobile}
                  onChange={(e) =>
                    setNewBuyer((p) => ({
                      ...p,
                      buyer_mobile: e.target.value
                        .replace(/\D/g, "")
                        .slice(0, 10),
                    }))
                  }
                  placeholder="10-digit mobile"
                  inputMode="numeric"
                />
                {buyerFormErrors.buyer_mobile && (
                  <p className="text-xs text-red-500">
                    {buyerFormErrors.buyer_mobile}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>
                  Email Address
                </Label>
                <Input
                  type="email"
                  value={newBuyer.buyer_email}
                  onChange={(e) =>
                    setNewBuyer((p) => ({ ...p, buyer_email: e.target.value }))
                  }
                  placeholder="Enter email (optional)"
                />
                {buyerFormErrors.buyer_email && (
                  <p className="text-xs text-red-500">
                    {buyerFormErrors.buyer_email}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Address</Label>
              <Textarea
                value={newBuyer.buyer_address}
                onChange={(e) =>
                  setNewBuyer((p) => ({ ...p, buyer_address: e.target.value }))
                }
                placeholder="Enter address (optional)"
                rows={2}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setBuyerDialogOpen(false)}
                disabled={createBuyerMutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createBuyerMutation.isPending}>
                {createBuyerMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving...
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4 mr-2" /> Add Lead
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default QuotationFormPage;
