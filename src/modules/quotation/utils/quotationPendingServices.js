const QUOTATION_PREFIX = "mac-crm:quotation-pending-services:";
const REV_QUOTATION_PREFIX = "mac-crm:rev-quotation-pending-services:";

export const quotationPendingKey = (id) => `${QUOTATION_PREFIX}${id}`;
export const revQuotationPendingKey = (id) => `${REV_QUOTATION_PREFIX}${id}`;

let uidCounter = 0;

/** Generate a stable client-side key for React rendering of nested blocks. */
export const createUid = (prefix = "item") =>
  `${prefix}_${Date.now()}_${++uidCounter}_${Math.random().toString(36).slice(2, 7)}`;

export const createEmptyProductRow = () => ({
  _uid: createUid("prod"),
  id: null,
  productId: "",
  price: 0,
  quantity: 1,
  status: "Pending",
  notes: "",
});

export const createEmptyAreaBlock = () => ({
  _uid: createUid("area"),
  areaId: "",
  products: [createEmptyProductRow()],
});

export const createEmptyFloorBlock = () => ({
  _uid: createUid("flr"),
  floorId: "",
  areas: [createEmptyAreaBlock()],
});

export const createEmptyServiceBlock = () => ({
  _uid: createUid("srv"),
  serviceId: "",
  floors: [createEmptyFloorBlock()],
});

export const createDefaultServicesState = () => [createEmptyServiceBlock()];

/** Exclude services already selected in other service blocks while keeping current block's value. */
export const filterAvailableServiceOptions = (
  options = [],
  servicesState = [],
  currentIndex = -1
) => {
  const usedIds = new Set(
    (servicesState || [])
      .map((srv, idx) =>
        idx === currentIndex ? null : srv?.serviceId?.toString()
      )
      .filter(Boolean)
  );
  return options.filter((opt) => !usedIds.has(opt?.value?.toString()));
};

/** Ensure every node in servicesState carries a stable _uid and normalized notes field. */
export const ensureServicesUids = (servicesList = []) =>
  (servicesList || []).map((srv) => ({
    ...srv,
    _uid: srv._uid || createUid("srv"),
    floors: (srv.floors || []).map((flr) => ({
      ...flr,
      _uid: flr._uid || createUid("flr"),
      areas: (flr.areas || []).map((area) => ({
        ...area,
        _uid: area._uid || createUid("area"),
        products: (area.products || []).map((prod) => ({
          ...prod,
          _uid: prod._uid || createUid("prod"),
          notes: prod.notes ?? "",
        })),
      })),
    })),
  }));

export const serviceBlockHasSelectedProducts = (srv) =>
  Boolean(
    srv?.floors?.some((flr) =>
      flr?.areas?.some((area) =>
        area?.products?.some((prod) => Boolean(prod?.productId))
      )
    )
  );

/** Pure immutable update of a single field inside nested Services -> Floors -> Areas -> Products. */
export const applyNestedServiceFieldChange = (
  prevServices,
  {
    serviceIndex,
    floorIndex = null,
    areaIndex = null,
    productIndex = null,
    field,
    value,
    resolvePrice = null,
    clearProductsOnServiceChange = true,
  }
) =>
  (prevServices || []).map((srv, sIdx) => {
    if (sIdx !== serviceIndex) return srv;

    if (productIndex !== null) {
      return {
        ...srv,
        floors: srv.floors.map((flr, fIdx) => {
          if (fIdx !== floorIndex) return flr;
          return {
            ...flr,
            areas: flr.areas.map((area, aIdx) => {
              if (aIdx !== areaIndex) return area;
              return {
                ...area,
                products: area.products.map((prod, pIdx) => {
                  if (pIdx !== productIndex) return prod;
                  const nextProd = { ...prod, [field]: value };
                  if (field === "productId" && typeof resolvePrice === "function") {
                    const price = resolvePrice(value);
                    if (price !== undefined && price !== null) {
                      nextProd.price = price;
                    }
                  }
                  return nextProd;
                }),
              };
            }),
          };
        }),
      };
    }

    if (areaIndex !== null) {
      return {
        ...srv,
        floors: srv.floors.map((flr, fIdx) => {
          if (fIdx !== floorIndex) return flr;
          return {
            ...flr,
            areas: flr.areas.map((area, aIdx) =>
              aIdx === areaIndex ? { ...area, areaId: value } : area
            ),
          };
        }),
      };
    }

    if (floorIndex !== null) {
      return {
        ...srv,
        floors: srv.floors.map((flr, fIdx) =>
          fIdx === floorIndex ? { ...flr, floorId: value } : flr
        ),
      };
    }

    return {
      ...srv,
      serviceId: value,
      floors: clearProductsOnServiceChange
        ? srv.floors.map((flr) => ({
            ...flr,
            areas: flr.areas.map((area) => ({
              ...area,
              products: area.products.map((prod) => ({
                ...prod,
                productId: "",
                price: 0,
              })),
            })),
          }))
        : srv.floors,
    };
  });

/** Compare submitted subs count against API-returned subs (when the response includes them). */
export const verifySavedSubsIntegrity = (sentSubs = [], response) => {
  const payload = response?.data?.data || response?.data || response;
  const returnedSubs = Array.isArray(payload?.subs) ? payload.subs : null;
  if (!returnedSubs) return { ok: true, sentCount: sentSubs.length, returnedCount: null };
  return {
    ok: returnedSubs.length >= sentSubs.length,
    sentCount: sentSubs.length,
    returnedCount: returnedSubs.length,
  };
};

const productRowHasData = (product) =>
  Boolean(product.productId) ||
  Boolean(product.notes) ||
  Number(product.price) > 0 ||
  Number(product.quantity) !== 1;

const areaHasData = (area) =>
  Boolean(area.areaId) || area.products.some(productRowHasData);

const floorHasData = (floor) =>
  Boolean(floor.floorId) || floor.areas.some(areaHasData);

const serviceHasData = (srv) =>
  Boolean(srv.serviceId) || srv.floors.some(floorHasData);

const serviceHasCompleteProduct = (srv) =>
  srv.floors.some(
    (floor) =>
      Boolean(floor.floorId) &&
      floor.areas.some(
        (area) =>
          Boolean(area.areaId) &&
          area.products.some((product) => Boolean(product.productId))
      )
  );

const cloneArea = (area) => ({
  ...area,
  products: area.products.map((product) => ({ ...product })),
});

const cloneFloor = (floor) => ({
  ...floor,
  areas: floor.areas.map(cloneArea),
});

const cloneService = (srv) => ({
  ...srv,
  floors: srv.floors.map(cloneFloor),
});

export const sanitizeServicesState = (servicesList) => {
  return servicesList
    .filter((srv) => Boolean(srv.serviceId))
    .map((srv) => ({
      ...srv,
      floors: srv.floors
        .filter((floor) => Boolean(floor.floorId))
        .map((floor) => ({
          ...floor,
          areas: floor.areas
            .filter((area) => Boolean(area.areaId))
            .map((area) => ({
              ...area,
              products: area.products.filter((product) =>
                Boolean(product.productId)
              ),
            }))
            .filter((area) => area.products.length > 0),
        }))
        .filter((floor) => floor.areas.length > 0),
    }))
    .filter((srv) => srv.floors.length > 0);
};

export const extractIncompleteServices = (servicesList) => {
  return (servicesList || [])
    .map((srv) => {
      if (!serviceHasData(srv)) return null;
      if (!srv.serviceId || !serviceHasCompleteProduct(srv)) return srv;

      const floors = srv.floors
        .map((floor) => {
          if (!floor.floorId) return floorHasData(floor) ? floor : null;

          const hasSavedProducts = floor.areas.some(
            (area) =>
              Boolean(area.areaId) &&
              area.products.some((product) => Boolean(product.productId))
          );
          if (!hasSavedProducts) return floorHasData(floor) ? floor : null;

          const areas = floor.areas
            .map((area) => {
              if (!area.areaId) return areaHasData(area) ? area : null;

              const hasSavedRows = area.products.some(
                (product) => product.productId
              );
              if (!hasSavedRows) return areaHasData(area) ? area : null;

              const pendingProducts = area.products.filter(
                (product) => !product.productId && productRowHasData(product)
              );
              return pendingProducts.length > 0
                ? { ...area, products: pendingProducts }
                : null;
            })
            .filter(Boolean);

          return areas.length > 0 ? { ...floor, areas } : null;
        })
        .filter(Boolean);

      return floors.length > 0 ? { ...srv, floors } : null;
    })
    .filter(Boolean);
};

export const hasIncompleteServicesEntries = (servicesList) =>
  extractIncompleteServices(servicesList).length > 0;

export const hasAnyServiceData = (servicesList) =>
  (servicesList || []).some(serviceHasData);

export const mergePendingServiceBlocks = (baseServices, pendingServices) => {
  const merged = (baseServices || []).map(cloneService);

  (pendingServices || []).forEach((pendingSrv) => {
    const targetSrv = pendingSrv.serviceId
      ? merged.find((srv) => srv.serviceId === pendingSrv.serviceId)
      : null;

    if (!targetSrv) {
      merged.push(cloneService(pendingSrv));
      return;
    }

    pendingSrv.floors.forEach((pendingFloor) => {
      const targetFloor = pendingFloor.floorId
        ? targetSrv.floors.find(
            (floor) => floor.floorId === pendingFloor.floorId
          )
        : null;

      if (!targetFloor) {
        targetSrv.floors.push(cloneFloor(pendingFloor));
        return;
      }

      pendingFloor.areas.forEach((pendingArea) => {
        const targetArea = pendingArea.areaId
          ? targetFloor.areas.find(
              (area) => area.areaId === pendingArea.areaId
            )
          : null;

        if (!targetArea) {
          targetFloor.areas.push(cloneArea(pendingArea));
          return;
        }

        targetArea.products.push(
          ...pendingArea.products.map((product) => ({ ...product }))
        );
      });
    });
  });

  return merged;
};

export const savePendingServiceBlocks = (key, servicesState) => {
  if (!key) return;
  try {
    const services = extractIncompleteServices(servicesState);
    if (services.length === 0) {
      localStorage.removeItem(key);
      return;
    }
    localStorage.setItem(
      key,
      JSON.stringify({ savedAt: Date.now(), services })
    );
  } catch {
    return;
  }
};

export const loadPendingServiceBlocks = (key) => {
  if (!key) return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed?.services) ? parsed.services : null;
  } catch {
    return null;
  }
};

export const clearPendingServiceBlocks = (key) => {
  if (!key) return;
  try {
    localStorage.removeItem(key);
  } catch {
    return;
  }
};

/**
 * Finds the first missing required selection in `servicesState` and returns
 * `{ field, message }` so the form can scroll, highlight, and focus it directly.
 */
export const findFirstIncompleteServiceField = (
  servicesState = [],
  emptyMessage = "Please add at least one complete Service, Floor, Area, and Product item before saving."
) => {
  for (let s = 0; s < (servicesState || []).length; s++) {
    const srv = servicesState[s];
    if (!srv?.serviceId) {
      return {
        field: `service-${s}`,
        message: `Please select a Service in Service block #${s + 1}`,
      };
    }
    for (let f = 0; f < (srv.floors || []).length; f++) {
      const floor = srv.floors[f];
      if (!floor?.floorId) {
        return {
          field: `floor-${s}-${f}`,
          message: `Please select a Floor under Service block #${s + 1}, floor block #${f + 1}`,
        };
      }
      for (let a = 0; a < (floor.areas || []).length; a++) {
        const area = floor.areas[a];
        if (!area?.areaId) {
          return {
            field: `area-${s}-${f}-${a}`,
            message: `Please select an Area under Service block #${s + 1}, Floor block #${f + 1}, area block #${a + 1}`,
          };
        }
        for (let p = 0; p < (area.products || []).length; p++) {
          const prod = area.products[p];
          if (!prod?.productId) {
            return {
              field: `product-${s}-${f}-${a}-${p}`,
              message: `Please select a Product under Service #${s + 1} ➔ Floor #${f + 1} ➔ Area #${a + 1}, product #${p + 1}`,
            };
          }
        }
      }
    }
  }
  return {
    field: "line-items",
    message: emptyMessage,
  };
};

/**
 * Translates raw backend sub validation errors (such as "At least one Sub is Required.")
 * into an actionable field-level message and target `data-error-field` to focus.
 */
export const getFriendlySaveError = (error, servicesState, fallback) => {
  const rawMsg = error?.response?.data?.message || error?.message || fallback;
  if (typeof rawMsg === "string" && /\bsub\b/i.test(rawMsg)) {
    const issue = findFirstIncompleteServiceField(servicesState);
    return { message: issue.message, focusField: issue.field };
  }
  return { message: rawMsg || fallback, focusField: null };
};

const buildLineSignature = (srv, floor, area, prod) =>
  JSON.stringify([
    srv?.serviceId?.toString() || "",
    floor?.floorId?.toString() || "",
    area?.areaId?.toString() || "",
    prod?.productId?.toString() || "",
    Number(prod?.price) || 0,
    Number(prod?.quantity) || 0,
    (prod?.notes || "").trim(),
  ]);

/** Indexes server-confirmed line items from `initialSnapshot` for Orange vs Green row status. */
export const buildSavedLineLookup = (initialSnapshot) => {
  const byId = new Map();
  const byUid = new Map();
  const signatures = new Set();
  if (!initialSnapshot) return { byId, byUid, signatures };
  try {
    const parsed =
      typeof initialSnapshot === "string"
        ? JSON.parse(initialSnapshot)
        : initialSnapshot;
    const services = Array.isArray(parsed?.servicesState)
      ? parsed.servicesState
      : [];
    services.forEach((srv) => {
      (srv?.floors || []).forEach((floor) => {
        (floor?.areas || []).forEach((area) => {
          (area?.products || []).forEach((prod) => {
            if (!srv?.serviceId || !floor?.floorId || !area?.areaId || !prod?.productId) {
              return;
            }
            const sig = buildLineSignature(srv, floor, area, prod);
            if (prod.id !== null && prod.id !== undefined && prod.id !== "") {
              byId.set(String(prod.id), sig);
            }
            if (prod._uid) {
              byUid.set(String(prod._uid), sig);
            }
            signatures.add(sig);
          });
        });
      });
    });
  } catch {
    /* ignore malformed snapshot */
  }
  return { byId, byUid, signatures };
};

/** Returns true (Green) only when the line item is complete and matches the last CRM-saved baseline. */
export const isLineItemSavedInCrm = ({
  isEdit = true,
  savedLookup,
  srv,
  floor,
  area,
  prod,
}) => {
  if (!isEdit) return false;
  if (!savedLookup) return false;
  if (!srv?.serviceId || !floor?.floorId || !area?.areaId || !prod?.productId) {
    return false;
  }
  const currentSig = buildLineSignature(srv, floor, area, prod);
  if (prod.id !== null && prod.id !== undefined && prod.id !== "") {
    if (savedLookup.byId.has(String(prod.id))) {
      return savedLookup.byId.get(String(prod.id)) === currentSig;
    }
  }
  if (prod._uid && savedLookup.byUid.has(String(prod._uid))) {
    return savedLookup.byUid.get(String(prod._uid)) === currentSig;
  }
  return Boolean(savedLookup.signatures?.has(currentSig));
};

export const extractSubsFromResponse = (response) => {
  const payload = response?.data?.data || response?.data || response;
  return Array.isArray(payload?.subs) ? payload.subs : null;
};

/**
 * Matches server-returned `subs` back onto newly-saved product rows (without `id`)
 * using their `(serviceId, floorId, areaId, productId)` signature + `_uid` so
 * incomplete rows or concurrent edits typed during the request stay untouched.
 */
export const patchMissingSubIdsByUid = (sanitizedServices = [], serverSubs = []) => {
  const claimedIds = new Set();
  (sanitizedServices || []).forEach((srv) =>
    (srv.floors || []).forEach((flr) =>
      (flr.areas || []).forEach((area) =>
        (area.products || []).forEach((p) => {
          if (p.id !== null && p.id !== undefined && p.id !== "") {
            claimedIds.add(String(p.id));
          }
        })
      )
    )
  );

  const uidToDbId = new Map();
  const pickServerSubId = (srv, flr, area, prod) => {
    const sId = srv?.serviceId?.toString() || "";
    const fId = flr?.floorId?.toString() || "";
    const aId = area?.areaId?.toString() || "";
    const pId = prod?.productId?.toString() || "";
    for (const sub of serverSubs || []) {
      const dbId = sub?.id;
      if (!dbId || claimedIds.has(String(dbId))) continue;
      const subS = (sub.quotation_sub_service_id ?? sub.project_sub_service_id ?? sub.sub_service_id ?? sub.service_id)?.toString() || "";
      const subF = (sub.quotation_sub_floor_id ?? sub.project_sub_floor_id ?? sub.sub_floor_id ?? sub.floor_id)?.toString() || "";
      const subA = (sub.quotation_sub_area_id ?? sub.project_sub_area_id ?? sub.sub_area_id ?? sub.area_id)?.toString() || "";
      const subP = (sub.quotation_sub_product_id ?? sub.project_sub_product_id ?? sub.sub_product_id ?? sub.product_id)?.toString() || "";
      if (subS === sId && subF === fId && subA === aId && subP === pId) {
        claimedIds.add(String(dbId));
        return dbId;
      }
    }
    return null;
  };

  const patchedSanitized = (sanitizedServices || []).map((srv) => ({
    ...srv,
    floors: (srv.floors || []).map((flr) => ({
      ...flr,
      areas: (flr.areas || []).map((area) => ({
        ...area,
        products: (area.products || []).map((prod) => {
          if (prod.id !== null && prod.id !== undefined && prod.id !== "") {
            return prod;
          }
          const dbId = pickServerSubId(srv, flr, area, prod);
          if (dbId && prod._uid) {
            uidToDbId.set(String(prod._uid), dbId);
            return { ...prod, id: dbId };
          }
          return prod;
        }),
      })),
    })),
  }));

  const mergeIntoLatest = (latestServices = []) => {
    if (uidToDbId.size === 0) return latestServices;
    let changed = false;
    const next = (latestServices || []).map((srv) => ({
      ...srv,
      floors: (srv.floors || []).map((flr) => ({
        ...flr,
        areas: (flr.areas || []).map((area) => ({
          ...area,
          products: (area.products || []).map((prod) => {
            if (!prod._uid || prod.id) return prod;
            const dbId = uidToDbId.get(String(prod._uid));
            if (!dbId) return prod;
            changed = true;
            return { ...prod, id: dbId };
          }),
        })),
      })),
    }));
    return changed ? next : latestServices;
  };

  return { patchedSanitized, mergeIntoLatest };
};
