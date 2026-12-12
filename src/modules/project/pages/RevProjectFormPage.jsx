import React, { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { FileText, Loader2, Save, ArrowLeft, Plus, Trash2, CalendarDays, FileSpreadsheet, RefreshCw, GripVertical, CreditCard, BadgePercent, CheckCircle2, AlertCircle, RotateCcw } from "lucide-react";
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
import { useSelector } from "react-redux";
import { useGetProductsForQuotationQuery } from "../../quotation/hooks/useQuotation";
import {
  useProjectQuery,
  useRevProjectQuery,
  useRevProjectsQuery,
  useCreateRevProjectMutation,
  useUpdateRevProjectMutation,
  useDeleteRevProjectSubMutation,
} from "../hooks/useProject";
import { projectApi } from "../api/projectApi";
import { calculateInstallationProgress } from "../utils/installationProgress";
import { invalidateQueryKeys } from "@/lib/query-client";
import { useServerFirstAutoSave } from "@/hooks/useServerFirstAutoSave";
import { useActiveBuyersQuery } from "../../buyer/hooks/useBuyer";
import { useActivePropertiesQuery } from "../../property/hooks/useProperty";
import { useActiveServicesQuery, useCreateServiceMutation } from "../../service/hooks/useService";
import { useActiveCategoriesQuery } from "../../category/hooks/useCategory";
import { useActiveFloorsQuery, useCreateFloorMutation } from "../../floor/hooks/useFloor";
import { useActiveAreasQuery, useCreateAreaMutation } from "../../area/hooks/useArea";
import { useActiveBrandsQuery, useCreateBrandMutation } from "../../brand/hooks/useBrand";
import {
  useActiveSalesTeamQuery,
  useFieldTeamQuery,
} from "../../sales-team/hooks/useSalesTeam";
import { getSalesTeamMemberId } from "../../sales-team/api/salesTeamApi";
import PreparedByPicker from "../../quotation/components/report/PreparedByPicker";
import TimelineLineNavigator from "../../quotation/components/TimelineLineNavigator";
import { useCreateProductMutation } from "../../product/hooks/useProduct";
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
import ImportQuotationDialog from "../../quotation/components/ImportQuotationDialog";
import { QuickNameDialog, ProductQuickAddDialog, ServiceQuickAddDialog } from "../../quotation/components/MasterQuickAddDialogs";
import {
  applyNestedServiceFieldChange,
  buildSavedLineLookup,
  clearPendingServiceBlocks,
  createDefaultServicesState,
  createEmptyAreaBlock,
  createEmptyFloorBlock,
  createEmptyProductRow,
  createEmptyServiceBlock,
  createUid,
  ensureServicesUids,
  filterAvailableServiceOptions,
  findFirstIncompleteServiceField,
  getFriendlySaveError,
  hasAnyServiceData,
  hasIncompleteServicesEntries,
  isLineItemSavedInCrm,
  loadPendingServiceBlocks,
  mergePendingServiceBlocks,
  sanitizeServicesState,
  savePendingServiceBlocks,
  serviceBlockHasSelectedProducts,
  verifySavedSubsIntegrity,
} from "../../quotation/utils/quotationPendingServices";
import { useQueryClient } from "@tanstack/react-query";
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
import DiscountHardwareCard from "../../quotation/components/DiscountHardwareCard";
import { buildProductOptions, filterProductOption } from "@/utils/productSelectUtils";
import { resolveProductImageUrl } from "@/utils/productImageUtils";
import ProductThumbnail from "@/components/common/product-thumbnail";
import { isQuotationOwnedByUser } from "@/utils/permissions";

const createDefaultServices = () => createDefaultServicesState();

// Helper: Group flat subs to nested Services structure (Service -> Floor -> Area -> Product)
const groupSubsToServices = (subsList) => {
  if (!subsList || subsList.length === 0) {
    return createDefaultServices();
  }

  // NOTE: Map() used (not {}) — plain objects auto-sort integer-like keys,
  // which broke API order. Map keeps insertion order.
  const serviceMap = new Map();
  // Backend returns quotation_sub_sort / project_sub_sort / sub_sort. Sort ascending, fallback to id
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
        _uid: createUid("srv"),
        serviceId,
        floors: new Map(),
      });
    }
    const svc = serviceMap.get(serviceId);

    if (!svc.floors.has(floorId)) {
      svc.floors.set(floorId, {
        _uid: createUid("flr"),
        floorId,
        areas: new Map(),
      });
    }
    const flr = svc.floors.get(floorId);

    if (!flr.areas.has(areaId)) {
      flr.areas.set(areaId, {
        _uid: createUid("area"),
        areaId,
        products: [],
      });
    }

    flr.areas.get(areaId).products.push({
      _uid: createUid("prod"),
      id: item.id || null,
      quotation_sub_sort: item.quotation_sub_sort ?? item.project_sub_sort ?? item.sub_sort ?? item.sort,
      productId: (item.quotation_sub_product_id ?? item.project_sub_product_id ?? item.sub_product_id ?? item.product_id)?.toString() || "",
      price: Number(item.quotation_sub_price ?? item.project_sub_price ?? item.sub_price ?? item.price) || 0,
      quantity: Number(item.quotation_sub_quantity ?? item.project_sub_quantity ?? item.sub_quantity ?? item.quantity) || 1,
      status: item.quotation_sub_status || item.project_sub_status || item.sub_status || "Pending",
      notes: item.quotation_sub_notes ?? item.project_sub_notes ?? item.sub_notes ?? item.notes ?? "",
      quotation_sub_isInstalled:
        item.quotation_sub_isInstalled ?? item.project_sub_isInstalled ?? 0,
    });
  });

  return [...serviceMap.values()].map((srv) => ({
    _uid: srv._uid,
    serviceId: srv.serviceId,
    floors: [...srv.floors.values()].map((f) => ({
      _uid: f._uid,
      floorId: f.floorId,
      areas: [...f.areas.values()].map((a) => ({
        _uid: a._uid,
        areaId: a.areaId,
        products: a.products,
      })),
    })),
  }));
};

// Helper: Flatten nested Services structure to subs array with sequential quotation_sub_sort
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
              quotation_sub_isInstalled:
                Number(product.quotation_sub_isInstalled) === 1 ? 1 : 0,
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

const RevProjectFormPage = () => {
  const docLabel = "Project";
  const revLabel = "Revised Project";
  const { id: parentId, revId } = useParams();
  const baseRevListPath = `/project-list/revised/${parentId}`;
  const getPendingKey = (id) => `mac-crm:rev-project-pending-services:${id}`;
  const [searchParams] = useSearchParams();
  const fromRevId = searchParams.get("fromRev");
  const [autoCreatedRevId, setAutoCreatedRevId] = useState("");
  const effectiveRevId = revId || autoCreatedRevId;
  const isEdit = Boolean(revId);
  const effectiveIsEdit = Boolean(effectiveRevId);
  const navigate = useNavigate();
  const user = useSelector((state) => state.auth?.user);
  const isRestrictedUser = Number(user?.user_type) === 4;

  const [formData, setFormData] = useState({
    quotation_id: parentId,
    quotation_date_rev: new Date().toISOString().split("T")[0],
    quotation_buyer_id: "",
    quotation_property_id: "",
    quotation_prepared_id: "",
    quotation_sales_id: null,
    quotation_category_id: "",
    quotation_service_id: "",
    quotation_remarks: "",
    quotation_credentials: null,
    quotation_status: "Pending",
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

  const [servicesState, setServicesState] = useState(createDefaultServices);
  const installationProgress = useMemo(
    () =>
      calculateInstallationProgress(
        servicesState.flatMap((service) =>
          service.floors.flatMap((floor) =>
            floor.areas.flatMap((area) =>
              area.products.filter((product) => product.productId)
            )
          )
        )
      ),
    [servicesState]
  );

  const [errors, setErrors] = useState({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [pendingServiceSwitch, setPendingServiceSwitch] = useState(null);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [initialSnapshot, setInitialSnapshot] = useState(null);
  const [resetTick, setResetTick] = useState(0);
  // Create mode: Services + Categories sab default selected rahenge
  const revDefaultsAppliedRef = useRef(false);
  const parentHydratedRef = useRef(false);
  const hydratedRevKeyRef = useRef(null);

  useEffect(() => {
    revDefaultsAppliedRef.current = false;
    parentHydratedRef.current = false;
    hydratedRevKeyRef.current = null;
    if (revId) setAutoCreatedRevId("");
  }, [isEdit, revId, fromRevId, parentId]);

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
  const { data: buyersData, isLoading: buyersLoading } = useActiveBuyersQuery();
  const { data: propertiesData, isLoading: propertiesLoading } = useActivePropertiesQuery();
  const { data: servicesData, isLoading: servicesLoading, refetch: refetchServices } = useActiveServicesQuery();
  const { data: categoriesData, isLoading: categoriesLoading } = useActiveCategoriesQuery();
  const { data: floorsData, isLoading: floorsLoading, refetch: refetchFloors } = useActiveFloorsQuery();
  const { data: areasData, isLoading: areasLoading, refetch: refetchAreas } = useActiveAreasQuery();
  const { data: brandsData, isLoading: brandsLoading, refetch: refetchBrands } = useActiveBrandsQuery();
  const { data: activeMembersData, isLoading: salesTeamLoading } = useActiveSalesTeamQuery();
  const { data: fieldTeamData, isLoading: fieldTeamLoading } = useFieldTeamQuery();

  // Fetch parent project for prefilling revised details on CREATE mode, and checking finish work date
  const { data: parentQuotationData, isLoading: parentLoading } = useProjectQuery(parentId);

  const parentFinishWorkDate =
    parentQuotationData?.data?.quotation_finish_work_date ??
    parentQuotationData?.data?.project_finish_work_date;
  const parentStatusNorm = String(
    parentQuotationData?.data?.quotation_status ??
      parentQuotationData?.data?.project_status ??
      ""
  )
    .trim()
    .toLowerCase();
  const isParentCompleteOrFinished =
    parentStatusNorm === "complete" ||
    parentStatusNorm === "completed" ||
    parentStatusNorm === "finished" ||
    parentStatusNorm === "finish";
  const isLocked = Boolean(parentFinishWorkDate) || isParentCompleteOrFinished;

  // Fetch revised project on EDIT mode or when branching from an existing revision
  const sourceRevId = revId || fromRevId;
  const isFetchingRevData = Boolean(sourceRevId);
  const {
    data: revQuotationData,
    isLoading: revLoading,
    isError,
    refetch,
  } = useRevProjectQuery(sourceRevId, isFetchingRevData);

  const { data: restrictedRevListData } = useRevProjectsQuery(
    parentId,
    1,
    "",
    "all",
    isEdit,
  );

  useEffect(() => {
    if (!isEdit) return;
    const revisions = restrictedRevListData?.data?.data;
    if (!Array.isArray(revisions) || revisions.length === 0) return;
    const latestRevId = revisions.reduce((latestId, rev) => {
      const id = Number(rev.id);
      if (Number.isNaN(id)) return latestId;
      return latestId === null || id > latestId ? id : latestId;
    }, null);
    if (latestRevId !== null && Number(revId) !== latestRevId) {
      toast.error("Only the latest revision can be edited");
      navigate(baseRevListPath, { replace: true });
    }
  }, [isEdit, restrictedRevListData, revId, baseRevListPath, navigate]);

  // Fetch products matching selected categories and services
  const { data: productsData, isLoading: productsLoading, refetch: refetchQuotationProducts } = useGetProductsForQuotationQuery(
    formData.quotation_category_id,
    formData.quotation_service_id,
    Boolean(formData.quotation_category_id && formData.quotation_service_id)
  );

  const productsList = productsData?.data || [];
  const queryClient = useQueryClient();

  // TanStack Mutations
  const createRevMutation = useCreateRevProjectMutation();
  const updateRevMutation = useUpdateRevProjectMutation();
  const deleteRevSubMutation = useDeleteRevProjectSubMutation();
  // Master quick-add mutations (Floor / Area / Brand / Product / Service — inline)
  const createFloorMutation = useCreateFloorMutation();
  const createAreaMutation = useCreateAreaMutation();
  const createBrandMutation = useCreateBrandMutation();
  const createProductMutation = useCreateProductMutation();
  const createServiceMutation = useCreateServiceMutation();

  const isSubmitting = createRevMutation.isPending || updateRevMutation.isPending;

  // Master quick-add state (Floor / Area / Product / Service)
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

  const openQuickName = (type, target, typed) =>
    setQuickName({ open: true, type, target, name: (typed || "").trim(), saving: false });

  const matchByName = (list, name, key) =>
    (list || []).find(
      (x) => (x[key] || "").toLowerCase() === (name || "").toLowerCase(),
    );

  const saveQuickName = async (name) => {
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

  // 1. Prefill from parent project on CREATE mode (when not branching from an existing revision)
  useEffect(() => {
    if (isEdit || fromRevId || revDefaultsAppliedRef.current) return;
    if (!parentQuotationData?.data) return;

    const categoriesReady = Array.isArray(categoriesData?.data);
    const servicesReady = Array.isArray(servicesData?.data);
    if (!categoriesReady || !servicesReady) return;

    const parent = parentQuotationData.data;
    const allCategoryIds = categoriesData.data
      .map((c) => c.id?.toString())
      .filter(Boolean)
      .join(",");
    const allServiceIds = servicesData.data
      .map((s) => s.id?.toString())
      .filter(Boolean)
      .join(",");

    const storedConsultancyDesign = parent.quotation_consultancy_design;
    const hasStoredConsultancyDesign =
      storedConsultancyDesign !== null &&
      storedConsultancyDesign !== undefined &&
      storedConsultancyDesign !== "";
    const legacyConsultancyDesign =
      (Number(parent.quotation_design_amount) || 0) +
      (Number(parent.quotation_consultation_amount) || 0);
    const storedInstallationAmount = parent.quotation_installation_amount;
    const hasStoredInstallationAmount =
      storedInstallationAmount !== null &&
      storedInstallationAmount !== undefined &&
      storedInstallationAmount !== "";
    const storedDiscountAmount =
      parent.quotation_discount_amount ?? parent.project_discount_amount;
    const discountAmountValue = Number(storedDiscountAmount) || 0;

    const nextForm = {
      quotation_id: parent.id?.toString() || parentId,
      quotation_date_rev: new Date().toISOString().split("T")[0],
      quotation_buyer_id: parent.quotation_buyer_id?.toString() || "",
      quotation_property_id: parent.quotation_property_id?.toString() || "",
      // Create mode: sab Categories + Services default selected
      quotation_category_id: allCategoryIds || parent.quotation_category_id || "",
      quotation_service_id: allServiceIds || parent.quotation_service_id || "",
      quotation_remarks: parent.quotation_remarks || "",
      quotation_credentials: parent.quotation_credentials ?? null,
      quotation_status: "Pending",
      quotation_booing_confirmation:
        parent.quotation_booing_confirmation ??
        parent.quotation_booking_confirmation ??
        30,
      quotation_hardware: parent.quotation_hardware ?? 60,
      quotation_installation: parent.quotation_installation ?? 10,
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
      quotation_prepared_id: parent.quotation_prepared_id?.toString() || "",
      quotation_sales_id: parent.quotation_sales_id ?? null,
    };

    const nextServices =
      parent.subs && Array.isArray(parent.subs) && parent.subs.length > 0
        ? groupSubsToServices(parent.subs)
        : createDefaultServices();

    const feeSubtotal = calculateServicesTotal(nextServices);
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

    parentHydratedRef.current = true;
    revDefaultsAppliedRef.current = true;
    setFormData(nextForm);
    setServicesState(nextServices);
    setInitialSnapshot(
      JSON.stringify({
        formData: nextForm,
        servicesState: nextServices,
      })
    );
  }, [isEdit, fromRevId, parentQuotationData, parentId, categoriesData, servicesData, resetTick]);

  // 2. Populate from revised project on EDIT mode or when branching from an existing revision
  useEffect(() => {
    if ((isEdit || fromRevId) && revQuotationData?.data) {
      if (parentLoading) return;
      const rev = revQuotationData.data;
      const hydrationKey = `${isEdit ? "edit" : "fromRev"}:${rev.id ?? sourceRevId}`;
      if (hydratedRevKeyRef.current === hydrationKey) return;
      hydratedRevKeyRef.current = hydrationKey;

      const parent = parentQuotationData?.data;
      const allCategoryIds = Array.isArray(categoriesData?.data)
        ? categoriesData.data
            .map((c) => c.id?.toString())
            .filter(Boolean)
            .join(",")
        : "";
      const allServiceIds = Array.isArray(servicesData?.data)
        ? servicesData.data
            .map((s) => s.id?.toString())
            .filter(Boolean)
            .join(",")
        : "";

      const storedConsultancyDesign = rev.quotation_consultancy_design;
      const hasStoredConsultancyDesign =
        storedConsultancyDesign !== null &&
        storedConsultancyDesign !== undefined &&
        storedConsultancyDesign !== "";
      const legacyConsultancyDesign =
        (Number(rev.quotation_design_amount) || 0) +
        (Number(rev.quotation_consultation_amount) || 0);
      const storedInstallationAmount = rev.quotation_installation_amount;
      const hasStoredInstallationAmount =
        storedInstallationAmount !== null &&
        storedInstallationAmount !== undefined &&
        storedInstallationAmount !== "";
      const storedDiscountAmount =
        rev.quotation_discount_amount ?? rev.project_discount_amount;
      const discountAmountValue = Number(storedDiscountAmount) || 0;

      const nextForm = {
        quotation_id: parentId || rev.quotation_id?.toString() || "",
        quotation_date_rev: isEdit
          ? (rev.quotation_date_rev || "")
          : new Date().toISOString().split("T")[0],
        quotation_buyer_id:
          rev.quotation_buyer_id?.toString() ||
          parent?.quotation_buyer_id?.toString() ||
          "",
        quotation_property_id:
          rev.quotation_property_id?.toString() ||
          parent?.quotation_property_id?.toString() ||
          "",
        quotation_category_id:
          rev.quotation_category_id ||
          parent?.quotation_category_id ||
          allCategoryIds ||
          "",
        quotation_service_id:
          rev.quotation_service_id ||
          parent?.quotation_service_id ||
          allServiceIds ||
          "",
        quotation_remarks: rev.quotation_remarks || "",
        quotation_credentials:
          rev.quotation_credentials ?? parent?.quotation_credentials ?? null,
        quotation_status: isEdit
          ? rev.quotation_status || "Pending"
          : "Pending",
        quotation_booing_confirmation:
          rev.quotation_booing_confirmation ??
          rev.quotation_booking_confirmation ??
          30,
        quotation_hardware: rev.quotation_hardware ?? 60,
        quotation_installation: rev.quotation_installation ?? 10,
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
        quotation_prepared_id:
          rev.quotation_prepared_id?.toString() ||
          parent?.quotation_prepared_id?.toString() ||
          "",
        quotation_sales_id:
          rev.quotation_sales_id ?? parent?.quotation_sales_id ?? null,
      };

      let nextServices = null;
      if (rev.subs && Array.isArray(rev.subs) && rev.subs.length > 0) {
        nextServices = groupSubsToServices(rev.subs);
        // If branching (create mode), reset the sub row IDs so they get created as new items
        if (!isEdit && nextServices) {
          nextServices = nextServices.map((srv) => ({
            ...srv,
            floors: srv.floors.map((flr) => ({
              ...flr,
              areas: flr.areas.map((area) => ({
                ...area,
                products: area.products.map((prod) => ({
                  ...prod,
                  id: null,
                })),
              })),
            })),
          }));
        }
      }
      const pendingServices = isEdit
        ? loadPendingServiceBlocks(getPendingKey(rev.id ?? revId))
        : null;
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
      const finalServices = nextServices || createDefaultServices();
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
      setInitialSnapshot(
        JSON.stringify({
          formData: nextForm,
          servicesState: finalServices,
        })
      );
    }
  }, [isEdit, fromRevId, sourceRevId, revId, revQuotationData, parentId, parentQuotationData, parentLoading, categoriesData, servicesData, resetTick]);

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
    () =>
      formAutosaveKey(
        "rev-project",
        effectiveRevId || (fromRevId ? `parent-${parentId}-from-${fromRevId}` : `parent-${parentId}`),
        user?.id
      ),
    [effectiveRevId, fromRevId, parentId, user?.id]
  );

  const { lastSavedAt, hasDraft, clearDraft, flushDraft } = useFormAutosaveDraft({
    storageKey: autosaveKey,
    formData,
    servicesState,
    initialSnapshot,
    enabled: isEdit || fromRevId
      ? Boolean(revQuotationData?.data)
      : Boolean(
          parentQuotationData?.data && categoriesData?.data && servicesData?.data
        ),
    requireMatchingBaseline: true,
    onRestore: (draft) => {
      setFormData(draft.formData);
      setServicesState(ensureServicesUids(draft.servicesState));
      toast.info("Restored unsaved changes from this browser");
    },
  });

  // Resolve the newest revision under this parent. Used when the create
  // response does not echo the new id, so the next save UPDATES that revision
  // instead of POSTing another revision on every added product.
  const resolveLatestRevId = async () => {
    const pid = parentId || formData.quotation_id;
    if (!pid) return "";
    try {
      const listRes = await projectApi.getRevProjects(pid, 1, "", "all");
      const revisions = listRes?.data?.data || [];
      let newestId = 0;
      revisions.forEach((rev) => {
        const rid = Number(rev?.id);
        if (Number.isFinite(rid) && rid > newestId) newestId = rid;
      });
      const baseId = Number(fromRevId || revId || 0);
      return newestId > baseId ? String(newestId) : "";
    } catch {
      return "";
    }
  };

  const {
    serverStatus,
    serverSavedAt,
    serverError,
    resetAutoSaveState,
  } = useServerFirstAutoSave({
    enabled:
      (isEdit || fromRevId
        ? Boolean(revQuotationData?.data)
        : Boolean(
            parentQuotationData?.data && categoriesData?.data && servicesData?.data
          )) && !isLocked,
    isBusy: isSubmitting,
    recordId: effectiveRevId,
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
        (parentId || formData.quotation_id) &&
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
        payload: buildRevPayload(sanitizedServices),
        sanitizedServices,
        formSnapshot: { ...formData },
      };
    },
    syncCreate: (payload) => projectApi.createRevProject(payload),
    syncUpdate: (targetId, payload) => projectApi.updateRevProject(targetId, payload),
    fetchFreshById: (targetId) => projectApi.getRevProjectById(targetId),
    // Some create responses don't echo the new revision ID. Resolve the newest
    // revision for this parent so following auto-saves UPDATE it instead of
    // POSTing a fresh revision on every added product.
    resolveCreatedId: () => resolveLatestRevId(),
    getPendingReason: () => {
      if (!formData.quotation_buyer_id || !formData.quotation_property_id) {
        return "Select Lead & Property + 1 Product to auto-save to server · saved locally";
      }
      const issue = findFirstIncompleteServiceField(servicesState);
      return `${issue.message} to auto-save to server · saved locally`;
    },
    onRecordCreated: (newRevId) => {
      clearDraft();
      setAutoCreatedRevId(newRevId);
      const pid = parentId || formData.quotation_id;
      if (pid) {
        const basePath = `/project-list/revised/${pid}`;
        resetPersistedPage(basePath);
        window.history.replaceState(null, "", `${basePath}/edit/${newRevId}`);
      }
    },
    onFallbackPersist: () => flushDraft(),
    onServerSynced: ({ savedId }) => {
      if (!hasIncompleteServicesEntries(servicesState)) {
        clearDraft();
      }
      if (savedId) {
        clearPendingServiceBlocks(getPendingKey(savedId));
      }
      invalidateQueryKeys(queryClient, [
        ["quotations"],
        ["quotation"],
        ["rev-quotations"],
        ["rev-quotation"],
        ["projects"],
        ["project"],
        ["rev-projects"],
        ["rev-project"],
        ["projects-ongoing"],
        ["projects-completed"],
      ]);
    },
  });

  const handleResetPersistedData = () => {
    resetAutoSaveState(isEdit ? revId : "");
    clearDraft();
    if (effectiveRevId) clearPendingServiceBlocks(getPendingKey(effectiveRevId));
    setAutoCreatedRevId("");
    if (!isEdit && parentId) {
      window.history.replaceState(
        null,
        "",
        fromRevId
          ? `${baseRevListPath}/create?fromRev=${fromRevId}`
          : `${baseRevListPath}/create`
      );
    }
    revDefaultsAppliedRef.current = false;
    parentHydratedRef.current = false;
    hydratedRevKeyRef.current = null;
    setErrors({});
    setResetTick((t) => t + 1);
    if (isEdit || fromRevId) refetch?.();
    toast.success("Saved draft cleared and form reset to saved data");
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

  // Nested State Actions
  const addService = () => {
    setServicesState((prev) => [
      ...prev,
      {
        _uid: createUid("srv"),
        serviceId: "",
        floors: [
          {
            _uid: createUid("flr"),
            floorId: "",
            areas: [
              {
                _uid: createUid("area"),
                areaId: "",
                products: [
                  {
                    _uid: createUid("prod"),
                    id: null,
                    productId: "",
                    price: 0,
                    quantity: 1,
                    status: "Pending",
                    notes: "",
                  },
                ],
              },
            ],
          },
        ],
      },
    ]);
  };

  const removeService = (serviceIndex) => {
    const srv = servicesState[serviceIndex];
    const ids = [];
    srv.floors.forEach((floor) => {
      floor.areas.forEach((area) => {
        area.products.forEach((p) => {
          if (p.id) ids.push(p.id);
        });
      });
    });

    if (ids.length > 0) {
      setPendingDelete({
        type: "service",
        ids,
        indices: { serviceIndex },
      });
      setConfirmOpen(true);
    } else {
      setServicesState((prev) => prev.filter((_, i) => i !== serviceIndex));
    }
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

  const removeFloor = (serviceIndex, floorIndex) => {
    const floor = servicesState[serviceIndex].floors[floorIndex];
    const ids = [];
    floor.areas.forEach((area) => {
      area.products.forEach((p) => {
        if (p.id) ids.push(p.id);
      });
    });

    if (ids.length > 0) {
      setPendingDelete({
        type: "floor",
        ids,
        indices: { serviceIndex, floorIndex },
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

  const removeArea = (serviceIndex, floorIndex, areaIndex) => {
    const area =
      servicesState[serviceIndex].floors[floorIndex].areas[areaIndex];
    const ids = area.products.map((p) => p.id).filter(Boolean);

    if (ids.length > 0) {
      setPendingDelete({
        type: "area",
        ids,
        indices: { serviceIndex, floorIndex, areaIndex },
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
        indices: { serviceIndex, floorIndex, areaIndex, productIndex },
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
        await Promise.all(ids.map((id) => deleteRevSubMutation.mutateAsync(id)));
        toast.success("Revised items deleted successfully");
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
                  ? {
                      ...flr,
                      areas: flr.areas.filter((_, i) => i !== indices.areaIndex),
                    }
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
                              products: area.products.filter(
                                (_, i) => i !== indices.productIndex
                              ),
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
      toast.error(error.message || "Failed to delete item");
    } finally {
      setPendingDelete(null);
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

  const findProductById = (pid) =>
    [...(extraProducts || []), ...productsList, ...catProductsList].find(
      (p) => p.id?.toString() === pid?.toString(),
    );

  const handleNestedFieldChange = (
    serviceIndex,
    floorIndex,
    areaIndex,
    productIndex,
    field,
    value,
    matchedProduct = null,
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
          const matchedProd = matchedProduct || findProductById(pid);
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
          toast.error(`Please select a Floor under Service block #${s + 1}, floor block #${f + 1}`);
          focusErrorField(`floor-${s}-${f}`);
          return false;
        }
        for (let a = 0; a < floor.areas.length; a++) {
          const area = floor.areas[a];
          if (!area.areaId) {
            toast.error(`Please select an Area under Service block #${s + 1}, Floor block #${f + 1}, area block #${a + 1}`);
            focusErrorField(`area-${s}-${f}-${a}`);
            return false;
          }
          for (let p = 0; p < area.products.length; p++) {
            const prod = area.products[p];
            if (!prod.productId) {
              toast.error(`Please complete Product selection under Service #${s + 1} ➔ Floor #${f + 1} ➔ Area #${a + 1}, product #${p + 1}`);
              focusErrorField(`product-${s}-${f}-${a}-${p}`);
              return false;
            }
            hasLineItems = true;
          }
        }
      }
    }

    if (!hasLineItems) {
      toast.error("Please add at least one line item");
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

  const buildRevPayload = (servicesList = servicesState) => {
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
      quotation_id: Number(formData.quotation_id),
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
      quotation_sales_id: formData.quotation_sales_id
        ? Number(formData.quotation_sales_id)
        : null,
      quotation_credentials: formData.quotation_credentials ?? null,
      subs: flattenedSubs,
    };
  };

  // allowPartial = true -> sirf complete line items save hote hai, adhoore discard.
  const saveRevWithoutNavigate = async ({ allowPartial = false } = {}) => {
    // Never race a manual create against an in-flight auto-create, otherwise
    // two revised quotations get created for the same session.
    if (!effectiveIsEdit && serverStatus === "saving") {
      toast.info("Auto-save is creating this revision. Please wait a moment, then save again.");
      return false;
    }

    let payload;
    let hadIncomplete = false;

    if (allowPartial) {
      if (!validateFormForPartialSave()) return false;
      hadIncomplete = hasIncompleteServicesEntries(servicesState);
      payload = buildRevPayload(sanitizeServicesState(servicesState));
      if (!payload.subs.length) {
        const issue = findFirstIncompleteServiceField(servicesState);
        toast.error(issue.message);
        focusErrorField(issue.field);
        return false;
      }
    } else {
      if (!validateForm()) return false;
      payload = buildRevPayload();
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
      const key = getPendingKey(savedId);
      if (allowPartial) {
        savePendingServiceBlocks(key, servicesState);
      } else {
        clearPendingServiceBlocks(key);
      }
    };

    try {
      if (effectiveIsEdit) {
        const res = await updateRevMutation.mutateAsync({ id: effectiveRevId, data: payload });
        const integrity = verifySavedSubsIntegrity(payload.subs, res);
        if (!integrity.ok) {
          toast.error(
            `Save warning: submitted ${integrity.sentCount} items, but server returned ${integrity.returnedCount}. Local draft kept safe.`
          );
          return false;
        }
        clearDraft();
        toast.success(`${revLabel} updated successfully`);
        notifySkipped();
        persistPendingState(effectiveRevId);
        setInitialSnapshot(snapshotKey);
        if (!allowPartial && isEdit) {
          hydratedRevKeyRef.current = null;
          refetch?.();
        }
        return true;
      } else {
        const res = await createRevMutation.mutateAsync(payload);
        const integrity = verifySavedSubsIntegrity(payload.subs, res);
        if (!integrity.ok) {
          toast.error(
            `Save warning: submitted ${integrity.sentCount} items, but server returned ${integrity.returnedCount}. Local draft kept safe.`
          );
          return false;
        }
        const created = res?.data?.data || res?.data || res;
        const newRevId =
          created?.id?.toString() ||
          res?.data?.id?.toString() ||
          res?.id?.toString() ||
          "";
        // Adopt the new revision so autosave + manual saves update it instead
        // of creating yet another revision after this manual save.
        const resolvedRevId = newRevId || (await resolveLatestRevId());
        if (resolvedRevId) {
          setAutoCreatedRevId(resolvedRevId);
        }
        clearDraft();
        toast.success(`${revLabel} created successfully`);
        notifySkipped();
        persistPendingState(resolvedRevId);
        setInitialSnapshot(snapshotKey);
        return resolvedRevId || true;
      }
    } catch (error) {
      const { message, focusField } = getFriendlySaveError(
        error,
        servicesState,
        `Failed to save ${revLabel.toLowerCase()}`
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
    onSave: () => saveRevWithoutNavigate({ allowPartial: true }),
    onDiscard: () => flushDraft(),
    fallbackPath: baseRevListPath,
  });

  // Manual Save enforces strict validation so incomplete rows/areas/floors are never silently dropped.
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLocked) {
      toast.error(
        `Parent ${docLabel.toLowerCase()} is finalized. Revisions cannot be created or edited.`
      );
      return;
    }
    const result = await saveRevWithoutNavigate({ allowPartial: false });
    if (!result) return;
    const destinationParentId = parentId || formData.quotation_id;
    const destinationPath = destinationParentId
      ? `/project-list/revised/${destinationParentId}`
      : "/project-list";
    if (!isEdit) resetPersistedPage(destinationPath);
    navigate(destinationPath, { replace: true });
  };

  const [isSavingContinue, setIsSavingContinue] = useState(false);
  const handleSaveAndContinue = async () => {
    if (isLocked) {
      toast.error(
        `Parent ${docLabel.toLowerCase()} is finalized. Revisions cannot be created or edited.`
      );
      return;
    }
    setIsSavingContinue(true);
    try {
      const result = await saveRevWithoutNavigate({ allowPartial: false });
      if (!result) return;
      if (!effectiveIsEdit && typeof result === "string") {
        const destinationParentId = parentId || formData.quotation_id;
        navigate(
          `/project-list/revised/${destinationParentId}/edit/${result}`,
          { replace: true }
        );
      }
    } finally {
      setIsSavingContinue(false);
    }
  };

  const buyers = buyersData?.data || [];
  const properties = propertiesData?.data || [];
  const services = servicesData?.data || [];
  const categories = categoriesData?.data || [];
  const floors = floorsData?.data || [];
  const areas = areasData?.data || [];
  const brands = brandsData?.data || [];
  const activeMembers = activeMembersData?.data || [];
  const preparedByOptions = activeMembers.map((m) => ({
    id: getSalesTeamMemberId(m)?.toString(),
    name: m.name || m.member_name || "Sales Team Member",
    phone: m.mobile || m.phone || "",
    email: m.email || "",
  }));
  const fieldTeamOptions = (fieldTeamData?.data || []).map((m) => ({
    value: getSalesTeamMemberId(m)?.toString(),
    label: m.mobile ? `${m.name} - ${m.mobile}` : m.name || "Field Team Member",
  }));

  const checkedCategories = formData.quotation_category_id ? formData.quotation_category_id.split(",") : [];
  const checkedServices = formData.quotation_service_id ? formData.quotation_service_id.split(",") : [];

  // Empty-dropdown hint: selected categories ke products asli me KIS service
  // ke neeche hai (e.g. Frame → Smart Switches, not Electrical Automation).
  // Sirf guidance text hai — filter logic bilkul untouched.
  const allServiceIds = services.map((s) => s.id).join(",");
  const { data: catProductsData } = useGetProductsForQuotationQuery(
    formData.quotation_category_id,
    allServiceIds,
    Boolean(formData.quotation_category_id && allServiceIds)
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
  // Dusri service ka product dikhega hi nahi; khaali ho to hint bolega.
  // Auto-switch nahi hoga.
  const getRevRowProductOptions = (rowServiceId) => {
    if (!rowServiceId) return [];
    const sid = rowServiceId?.toString();
    const matched = dedupeProducts(
      productsList.filter((p) => p.service_id?.toString() === sid)
    );
    const pool = matched.length > 0 ? matched : dedupeProducts(
      catProductsList.filter((p) => p.service_id?.toString() === sid)
    );
    const merged = [...pool];
    const seen = new Set(pool.map((p) => p.id?.toString()));
    (extraProducts || []).forEach((e) => {
      if (
        e?.service_id?.toString() === sid &&
        !seen.has(e.id?.toString())
      ) {
        merged.push(e);
        seen.add(e.id?.toString());
      }
    });
    return dedupeProducts(merged);
  };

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

  const isFormLoading =
    buyersLoading ||
    propertiesLoading ||
    servicesLoading ||
    categoriesLoading ||
    floorsLoading ||
    areasLoading ||
    brandsLoading ||
    salesTeamLoading ||
    parentLoading ||
    ((isEdit || fromRevId) && revLoading);

  if (isFormLoading) return <LoadingBar />;

  if ((isEdit || fromRevId) && isError) {
    return (
      <div className="p-5 text-center">
        <p className="text-red-500 font-semibold">Failed to load {revLabel.toLowerCase()} details.</p>
        <Button onClick={() => navigate(baseRevListPath)} className="mt-4">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Revisions List
        </Button>
      </div>
    );
  }

  // Calculate totals
  const totalQty = servicesState.reduce((sum, s) => {
    return sum + s.floors.reduce((fSum, f) => {
      return fSum + f.areas.reduce((aSum, a) => {
        return aSum + a.products.reduce((pSum, p) => pSum + (Number(p.quantity) || 0), 0);
      }, 0);
    }, 0);
  }, 0);

  const totalAmount = servicesState.reduce((sum, s) => {
    return sum + s.floors.reduce((fSum, f) => {
      return fSum + f.areas.reduce((aSum, a) => {
        return aSum + a.products.reduce((pSum, p) => pSum + (Number(p.price) || 0) * (Number(p.quantity) || 0), 0);
      }, 0);
    }, 0);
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
    checkedServices.includes(srv.id?.toString())
  );

  const isAutoCreatingRevision = !effectiveIsEdit && serverStatus === "saving";

  return (
    <div className="max-w-full mx-auto px-2 pb-10">
      <PageHeader
        icon={FileText}
        title={isEdit ? `Edit ${revLabel}` : `Add ${revLabel}`}
        description={isEdit ? `Update ${revLabel.toLowerCase()} details` : `Create ${revLabel.toLowerCase()} from parent`}
        rightContent={
          <Button variant="outline" onClick={() => requestNavigate(baseRevListPath)}>
            <ArrowLeft className="w-4 h-4 mr-2" /> Back
          </Button>
        }
      />

      {(parentFinishWorkDate || isParentCompleteOrFinished) && (
        <div className="mt-4 bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 p-4 rounded-xl flex items-center gap-3">
          <CalendarDays className="h-5 w-5 text-amber-600 dark:text-amber-500" />
          <div>
            <p className="font-semibold text-sm">
              {isParentCompleteOrFinished
                ? `Parent ${docLabel} Completed`
                : `Parent ${docLabel} Finalized`}
            </p>
            <p className="text-xs opacity-90">
              {isParentCompleteOrFinished
                ? `The parent ${docLabel.toLowerCase()} is Complete/Finished. Revisions cannot be created or edited.`
                : `The parent ${docLabel.toLowerCase()} has a finish work date. Revisions cannot be created or edited.`}
            </p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-6">
        <Card>
          <CardContent className="p-6">
            <h3 className="text-lg font-semibold mb-4 text-slate-800">Basic Details</h3>
            <div className="flex flex-col sm:flex-row gap-4">
              {/* Revision Date */}
              <div className="space-y-2 flex-1 min-w-0">
                <Label className="flex">
                  Revision Date <RedStar />
                </Label>
                <Input
                  type="date"
                  name="quotation_date_rev"
                  value={formData.quotation_date_rev}
                  onChange={handleInputChange}
                  required
                />
              </div>

              {/* Buyer */}
              <div className="space-y-2 flex-1 min-w-0" data-error-field="buyer">
                <Label>Lead</Label>
                <MemoizedSelect
                  value={
                    formData.quotation_buyer_id
                      ? {
                          value: formData.quotation_buyer_id,
                          label:
                            buyers.find(
                              (b) => b.id?.toString() === formData.quotation_buyer_id.toString()
                            )?.buyer_name ||
                            formData.quotation_buyer_id,
                        }
                      : null
                  }
                  onChange={(selected) => {
                    if (selected) {
                      setFormData((prev) => ({
                        ...prev,
                        quotation_buyer_id: selected.value.toString(),
                      }));
                      setErrors((prev) => ({ ...prev, quotation_buyer_id: "" }));
                    } else {
                      setFormData((prev) => ({
                        ...prev,
                        quotation_buyer_id: "",
                      }));
                    }
                  }}
                  options={buyers.map((b) => ({
                    value: b.id?.toString(),
                    label: b.buyer_name,
                  }))}
                  placeholder="Select Lead"
                  isLoading={buyersLoading}
                  className="w-full"
                  hasError={!!errors.quotation_buyer_id}
                />
              </div>

              {/* Property */}
              <div className="space-y-2 flex-1 min-w-0" data-error-field="property">
                <Label>Property</Label>
                <select
                  name="quotation_property_id"
                  value={formData.quotation_property_id}
                  onChange={handleInputChange}
                  className="w-full border rounded-md h-10 px-3 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 text-sm"
                >
                  <option value="">Select Property</option>
                  {properties.map((prop) => (
                    <option key={prop.id} value={prop.id}>
                      {prop.property}
                    </option>
                  ))}
                </select>
              </div>

              {/* Prepared By */}
              <div className="space-y-2 flex-1 min-w-0" data-error-field="prepared">
                <Label>Prepared By</Label>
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

              {/* Field Team */}
              <div className="space-y-2 flex-1 min-w-0" data-error-field="field_team">
                <Label>Field Team</Label>
                <MemoizedSelect
                  options={fieldTeamOptions}
                  value={
                    formData.quotation_sales_id
                      ? fieldTeamOptions.find(
                          (opt) => opt.value === String(formData.quotation_sales_id)
                        ) || {
                          value: String(formData.quotation_sales_id),
                          label: String(formData.quotation_sales_id),
                        }
                      : null
                  }
                  onChange={(option) =>
                    setFormData((prev) => ({
                      ...prev,
                      quotation_sales_id: option ? option.value : null,
                    }))
                  }
                  placeholder="Select Field Team"
                  isLoading={fieldTeamLoading}
                />
              </div>
            </div>

            {/* Checkbox Groups (Disabled read-only display) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6 pt-6 border-t dark:border-slate-800">
              <div>
                <Label className="block text-sm font-semibold mb-3 text-slate-700 dark:text-slate-300">Categories</Label>
                <div
                  className="grid grid-cols-2 gap-2 p-3 bg-slate-50 dark:bg-slate-900/50 border dark:border-slate-800 rounded-lg max-h-[160px] overflow-y-auto"
                  data-error-field="categories"
                >
                  {categories.map((cat) => (
                    <div key={cat.id} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={checkedCategories.includes(cat.id?.toString())}
                        onChange={(e) => {
                          const catId = cat.id?.toString();
                          const cur = checkedCategories;
                          if (e.target.checked) {
                            if (!cur.includes(catId)) {
                              setFormData((prev) => ({
                                ...prev,
                                quotation_category_id:
                                  prev.quotation_category_id &&
                                  prev.quotation_category_id.length > 0
                                    ? `${prev.quotation_category_id},${catId}`
                                    : catId,
                              }));
                            }
                          } else {
                            setFormData((prev) => ({
                              ...prev,
                              quotation_category_id:
                                prev.quotation_category_id
                                  ?.split(",")
                                  .filter((id) => id !== catId)
                                  .join(",") || "",
                            }));
                          }
                        }}
                        className="rounded border-slate-300 dark:border-slate-700 h-4 w-4 bg-transparent"
                      />
                      <span>{cat.category_name}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <Label className="block text-sm font-semibold mb-3 text-slate-700 dark:text-slate-300">Services</Label>
                <div
                  className="grid grid-cols-2 gap-2 p-3 bg-slate-50 dark:bg-slate-900/50 border dark:border-slate-800 rounded-lg max-h-[160px] overflow-y-auto"
                  data-error-field="services"
                >
                  {services.map((srv) => (
                    <div key={srv.id} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={checkedServices.includes(srv.id?.toString())}
                        onChange={(e) => {
                          const srvId = srv.id?.toString();
                          const cur = checkedServices;
                          if (e.target.checked) {
                            if (!cur.includes(srvId)) {
                              setFormData((prev) => ({
                                ...prev,
                                quotation_service_id:
                                  prev.quotation_service_id &&
                                  prev.quotation_service_id.length > 0
                                    ? `${prev.quotation_service_id},${srvId}`
                                    : srvId,
                              }));
                            }
                          } else {
                            setFormData((prev) => ({
                              ...prev,
                              quotation_service_id:
                                prev.quotation_service_id
                                  ?.split(",")
                                  .filter((id) => id !== srvId)
                                  .join(",") || "",
                            }));
                          }
                        }}
                        className="rounded border-slate-300 dark:border-slate-700 h-4 w-4 bg-transparent"
                      />
                      <span>{srv.service_name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Remarks & Status */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6 pt-6 border-t dark:border-slate-800">
              <div className="md:col-span-2 space-y-2">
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
                <div className="space-y-2">
                  <Label>Status</Label>
                  <select
                    name="quotation_status"
                    value={formData.quotation_status}
                    onChange={handleInputChange}
                    className="w-full border rounded-md h-10 px-3 focus:outline-none focus:ring-2 focus:ring-primary bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 text-sm"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Ongoing">Ongoing</option>
                    <option value="Complete">Complete</option>
                    <option value="Cancel">Cancel</option>
                  </select>
                </div>
              )}
            </div>
            <div className="mt-4 space-y-2">
              <Label htmlFor="quotation_credentials">
                Quotation Credentials <span className="text-muted-foreground">(optional)</span>
              </Label>
              <Textarea
                id="quotation_credentials"
                name="quotation_credentials"
                value={formData.quotation_credentials ?? ""}
                onChange={handleInputChange}
                placeholder="Enter quotation credentials"
                rows={3}
                className="bg-transparent border-slate-200 dark:border-slate-800"
              />
            </div>
          </CardContent>
        </Card>


     

        {/* Nested Timeline Tree Line Items Section */}
        <Card>
          <CardContent className="p-3 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b dark:border-slate-800 pb-3 mb-6">
              <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200">
                {docLabel} Items (Hierarchical Setup)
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
                className="bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800 font-medium shrink-0"
              >
                <FileSpreadsheet className="w-4 h-4 mr-1.5 text-blue-600 dark:text-blue-400" />
                Import from Excel / TSV
              </Button> */}
            </div>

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
                    <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">
                      Installation progress:{" "}
                      {installationProgress
                        ? `${installationProgress.percentage}% (${installationProgress.installed}/${installationProgress.total} items)`
                        : "—"}
                    </p>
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
                                    renderAddLabel={
                                      isRestrictedUser
                                        ? undefined
                                        : (typed) =>
                                            typed?.trim()
                                              ? `Add "${typed.trim()}" as New Service`
                                              : "Add New Service"
                                    }
                                    onAdd={
                                      isRestrictedUser
                                        ? undefined
                                        : (typed) =>
                                            openServiceQA({ serviceIndex }, typed)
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
                                  className="text-red-500 hover:text-red-700 h-8 w-8 hover:bg-red-50 dark:hover:bg-red-950/20"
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
                              <Droppable
                                droppableId={`floors-${serviceIndex}`}
                                type="floor"
                              >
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
                                            className={`relative space-y-4 rounded-lg scroll-mt-20 transition-all duration-300 ${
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
                                                renderAddLabel={
                                                  isRestrictedUser
                                                    ? undefined
                                                    : (typed) =>
                                                        typed?.trim()
                                                          ? `Add "${typed.trim()}" as New Floor`
                                                          : "Add New Floor"
                                                }
                                                onAdd={
                                                  isRestrictedUser
                                                    ? undefined
                                                    : (typed) =>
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
                                                className="text-red-500 hover:text-red-700 h-7 w-7 hover:bg-red-50 dark:hover:bg-red-950/20"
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
                                            <Droppable
                                              droppableId={`areas-${serviceIndex}-${floorIndex}`}
                                              type="area"
                                            >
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
                                                          className={`relative space-y-3 pt-1 rounded-lg scroll-mt-20 transition-all duration-300 ${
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
                                                              renderAddLabel={
                                                                isRestrictedUser
                                                                  ? undefined
                                                                  : (typed) =>
                                                                      typed?.trim()
                                                                        ? `Add "${typed.trim()}" as New Area`
                                                                        : "Add New Area"
                                                              }
                                                              onAdd={
                                                                isRestrictedUser
                                                                  ? undefined
                                                                  : (typed) =>
                                                                      openQuickName(
                                                                        "area",
                                                                        {
                                                                          serviceIndex,
                                                                          floorIndex,
                                                                          areaIndex,
                                                                        },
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
                                                              className="text-red-500 hover:text-red-700 h-7 w-7 hover:bg-red-50 dark:hover:bg-red-950/20"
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
                                                                className="space-y-2"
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
                                                                                getRevRowProductOptions(srv.serviceId),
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
                                                                              renderAddLabel={
                                                                                isRestrictedUser
                                                                                  ? undefined
                                                                                  : (typed) =>
                                                                                      typed?.trim()
                                                                                        ? `Add "${typed.trim()}" as New Product`
                                                                                        : "Add New Product"
                                                                              }
                                                                              onAdd={
                                                                                isRestrictedUser
                                                                                  ? undefined
                                                                                  : (typed) =>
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

                                                                          {/* Row with Price, Quantity, Amount and Actions (stacked on mobile, 3 cols on desktop) */}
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

                                                                            {/* Amount & Trash & Drag */}
                                                                            <div className="shrink-0 md:w-full md:col-span-1 flex items-center justify-between md:pl-2 gap-1">
                                                                              <div className="flex items-center gap-1">
                                                                                <span className="text-[10px] md:hidden text-slate-500 font-medium">
                                                                                  Amt:
                                                                                </span>
                                                                                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                                                                  ₹{rowAmount.toLocaleString("en-IN")}
                                                                                </span>
                                                                              </div>
                                                                              <div className="flex items-center gap-0.5 shrink-0">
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
                                                                                  className="text-red-500 hover:text-red-700 h-7 w-7"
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
                                                                            <label className="mt-2 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                                                                              <input
                                                                                type="checkbox"
                                                                                checked={Number(prod.quotation_sub_isInstalled) === 1}
                                                                                onChange={(e) =>
                                                                                  handleNestedFieldChange(
                                                                                    serviceIndex,
                                                                                    floorIndex,
                                                                                    areaIndex,
                                                                                    prodIndex,
                                                                                    "quotation_sub_isInstalled",
                                                                                    e.target.checked ? 1 : 0,
                                                                                  )
                                                                                }
                                                                                className="h-4 w-4 rounded border-slate-300 dark:border-slate-700"
                                                                              />
                                                                              Installed
                                                                            </label>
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
                                              </div>
                                            )}
                                          </Droppable>
                                          </div>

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
                                    </Draggable>
                                  ))}
                                  {floorProvided.placeholder}
                                </div>
                              )}
                            </Droppable>
                          </div>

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
        <Card className="mt-3">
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
                <div className="text-sm text-slate-700 dark:text-slate-300">Total Items Quantity: <span className="text-slate-900 dark:text-slate-100">{totalQty}</span></div>
                <div className="text-left sm:text-right">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Hardware ₹{totalAmount.toLocaleString("en-IN")} + Fees ₹
                    {(consultancyDesignAmount + installationAmount).toLocaleString("en-IN")} − Discount ₹
                    {discountAmount.toLocaleString("en-IN")}
                  </div>
                  <div className="text-base text-slate-800 dark:text-slate-200">
                    Net Payable: <span className="text-green-600 dark:text-green-400">₹{netPayable.toLocaleString("en-IN")}</span>
                  </div>
                </div>
              </div>
          </CardContent>
        </Card>

   
        {/* Action Buttons */}
        <div className="flex flex-wrap justify-end gap-2 mt-4 pt-4 border-t dark:border-slate-800">
          <AutosaveHint
            lastSavedAt={lastSavedAt}
            serverStatus={serverStatus}
            serverSavedAt={serverSavedAt}
            serverError={serverError}
            showReset={hasDraft || snapshotKey !== initialSnapshot}
            onReset={handleResetPersistedData}
            disabled={isSubmitting || isSavingContinue}
            className="mr-auto"
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => requestNavigate(baseRevListPath)}
            disabled={isSubmitting || isSavingContinue}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleSaveAndContinue}
            disabled={isSubmitting || isSavingContinue || isLocked || isAutoCreatingRevision}
            title={effectiveIsEdit ? "Save changes and stay on this page" : "Save revision and continue in edit mode"}
          >
            {isSavingContinue ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...
              </>
            ) : (
              effectiveIsEdit ? "Save & Stay" : "Save & Edit"
            )}
          </Button>
          <Button type="submit" disabled={isSubmitting || isSavingContinue || isLocked || isAutoCreatingRevision}>
            {isSubmitting && !isSavingContinue ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...
              </>
            ) : (
              <>
                <Save className="w-4 h-4 mr-2" /> Save {revLabel}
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
        title={pendingServiceSwitch ? "Change Service?" : "Delete Revised Line Item"}
        description={
          pendingServiceSwitch
            ? "Changing the Service for this block will clear its currently selected products. Do you want to continue?"
            : "Are you sure you want to delete this revised line item?"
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
    </div>
  );
};

export default RevProjectFormPage;
