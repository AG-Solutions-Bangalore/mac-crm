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
