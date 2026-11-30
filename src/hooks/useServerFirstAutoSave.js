import { useCallback, useEffect, useRef, useState } from "react";
import {
  extractSubsFromResponse,
  hasIncompleteServicesEntries,
  patchMissingSubIdsByUid,
} from "@/modules/quotation/utils/quotationPendingServices";

const stripUids = (value) => {
  try {
    const obj = typeof value === "string" ? JSON.parse(value) : value;
    return JSON.stringify(obj, (k, v) => (k === "_uid" ? undefined : v));
  } catch {
    return typeof value === "string" ? value : "";
  }
};

/** Handles every common create-response shape so the new record ID is never lost. */
const pickRecordId = (res) => {
  const candidates = [
    res?.__createdId,
    res?.createdId,
    res?.data?.data?.id,
    res?.data?.id,
    res?.id,
    res?.data?.data?.quotation?.id,
    res?.data?.quotation?.id,
    res?.quotation?.id,
    res?.data?.data?.project?.id,
    res?.data?.project?.id,
    res?.project?.id,
  ];
  const found = candidates.find(
    (value) => value !== null && value !== undefined && value !== ""
  );
  return found !== undefined ? found.toString() : "";
};

/**
 * Server-first line-by-line auto-save with localStorage as 2nd fallback.
 *
 * Priority 1 (Server): As soon as header + >= 1 complete line item exist and user
 * stops typing briefly (`debounceMs`), sends sanitized completed lines to backend via
 * a single-flight serialized queue (creating once on first save, updating thereafter).
 * Confirmed rows immediately reflect in `initialSnapshot` (turning UI dots Green).
 *
 * Priority 2 (Client fallback): Every change already persists rapidly to localStorage
 * via `useFormAutosaveDraft`. If the server is offline, returns an error, or entries
 * are still incomplete, `onFallbackPersist()` ensures nothing is lost locally.
 */
export function useServerFirstAutoSave({
  enabled = true,
  isBusy = false,
  recordId = "",
  formData,
  servicesState,
  initialSnapshot,
  setInitialSnapshot,
  setServicesState,
  canSyncToServer,
  buildSyncPayload,
  syncCreate,
  syncUpdate,
  fetchFreshById,
  resolveCreatedId,
  onRecordCreated,
  onFallbackPersist,
  onServerSynced,
  getPendingReason,
  debounceMs = 400,
}) {
  const [serverStatus, setServerStatus] = useState("idle"); // 'idle' | 'saving' | 'saved' | 'fallback' | 'waiting'
  const [serverSavedAt, setServerSavedAt] = useState(null);
  const [serverError, setServerError] = useState("");

  const inFlightRef = useRef(false);
  const queuedRef = useRef(false);
  const createdRecordRef = useRef(false);
  const effectiveIdRef = useRef(recordId?.toString() || "");
  const pausedByResetRef = useRef(false);

  effectiveIdRef.current = recordId?.toString() || effectiveIdRef.current || "";
  if (recordId) {
    effectiveIdRef.current = recordId.toString();
  }

  const latestRef = useRef({
    enabled,
    isBusy,
    formData,
    servicesState,
    initialSnapshot,
    canSyncToServer,
    buildSyncPayload,
    syncCreate,
    syncUpdate,
    fetchFreshById,
    resolveCreatedId,
    onRecordCreated,
    onFallbackPersist,
    onServerSynced,
    setInitialSnapshot,
    setServicesState,
    getPendingReason,
  });
  latestRef.current = {
    enabled,
    isBusy,
    formData,
    servicesState,
    initialSnapshot,
    canSyncToServer,
    buildSyncPayload,
    syncCreate,
    syncUpdate,
    fetchFreshById,
    resolveCreatedId,
    onRecordCreated,
    onFallbackPersist,
    onServerSynced,
    setInitialSnapshot,
    setServicesState,
    getPendingReason,
  };

  const resetAutoSaveState = useCallback((nextRecordId = "") => {
    pausedByResetRef.current = true;
    queuedRef.current = false;
    createdRecordRef.current = false;
    effectiveIdRef.current = nextRecordId ? nextRecordId.toString() : "";
    setServerStatus("idle");
    setServerSavedAt(null);
    setServerError("");
  }, []);

  const runServerSync = useCallback(async () => {
    const ctx = latestRef.current;
    if (!ctx.enabled || ctx.isBusy || pausedByResetRef.current) return false;

    const prepared = ctx.buildSyncPayload?.();
    if (!prepared || !prepared.payload?.subs?.length) {
      // Incomplete line items or unmet server preconditions -> keep safe locally
      ctx.onFallbackPersist?.();
      const reason = ctx.getPendingReason?.("subs") || "Add 1 complete Product item to save to server (saved locally)";
      setServerStatus("waiting");
      setServerError(reason);
      return false;
    }

    if (typeof ctx.canSyncToServer === "function" && !ctx.canSyncToServer()) {
      ctx.onFallbackPersist?.();
      const reason = ctx.getPendingReason?.("header") || "Complete required top details to save to server (saved locally)";
      setServerStatus("waiting");
      setServerError(reason);
      return false;
    }

    const { payload, sanitizedServices, formSnapshot } = prepared;
    const sentComparable = stripUids({
      formData: formSnapshot,
      servicesState: sanitizedServices,
    });
    if (sentComparable && sentComparable === stripUids(ctx.initialSnapshot)) {
      if (hasIncompleteServicesEntries(ctx.servicesState)) {
        const reason =
          ctx.getPendingReason?.("subs") ||
          "Complete product details to auto-save to server (saved locally)";
        setServerStatus("waiting");
        setServerError(reason);
      }
      return false;
    }

    if (inFlightRef.current) {
      queuedRef.current = true;
      return false;
    }

    inFlightRef.current = true;
    setServerStatus("saving");
    setServerError("");

    try {
      const currentId = effectiveIdRef.current;
      let savedId = currentId;
      let res;

      if (currentId) {
        res = await ctx.syncUpdate(currentId, payload);
      } else {
        if (createdRecordRef.current) {
          // A create already succeeded in this session but its ID could not be
          // confirmed. Never fire a second POST (that was creating duplicate
          // quotations/revisions on every added product). Keep the work local.
          ctx.onFallbackPersist?.();
          setServerStatus("fallback");
          setServerError(
            "Record was already created — open it from the list to continue editing. Changes saved locally."
          );
          return false;
        }

        res = await ctx.syncCreate(payload);
        createdRecordRef.current = true;

        savedId = pickRecordId(res);
        if (!savedId && typeof ctx.resolveCreatedId === "function") {
          try {
            savedId = (await ctx.resolveCreatedId(res))?.toString() || "";
          } catch {
            savedId = "";
          }
        }
        if (savedId) {
          effectiveIdRef.current = savedId;
          ctx.onRecordCreated?.(savedId);
        } else {
          // The POST succeeded but the ID is unknown — never create again.
          ctx.onFallbackPersist?.();
          setServerStatus("fallback");
          setServerError(
            "Record was created but its ID could not be confirmed. Open it from the list to continue — changes saved locally."
          );
          return false;
        }
      }

      // Attach real DB sub.ids onto newly saved rows without touching newer user edits
      let serverSubs = extractSubsFromResponse(res);
      if (!serverSubs && savedId && typeof ctx.fetchFreshById === "function") {
        try {
          const fresh = await ctx.fetchFreshById(savedId);
          serverSubs = extractSubsFromResponse(fresh);
        } catch {
          /* non-fatal if GET fails; baseline snapshot still updates */
        }
      }

      let syncedServices = sanitizedServices;
      if (Array.isArray(serverSubs) && serverSubs.length > 0) {
        const { patchedSanitized, mergeIntoLatest } = patchMissingSubIdsByUid(
          sanitizedServices,
          serverSubs
        );
        syncedServices = patchedSanitized;
        ctx.setServicesState?.((prev) => mergeIntoLatest(prev));
      }

      ctx.setInitialSnapshot?.(
        JSON.stringify({
          formData: formSnapshot,
          servicesState: syncedServices,
        })
      );

      setServerStatus("saved");
      setServerSavedAt(Date.now());
      setServerError("");
      ctx.onServerSynced?.({ savedId, wasCreate: !currentId });
      return true;
    } catch (err) {
      // Server failed / offline -> fall back cleanly to client-side localStorage
      ctx.onFallbackPersist?.();
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Server unreachable — saved locally as fallback";
      setServerStatus("fallback");
      setServerError(msg);
      return false;
    } finally {
      inFlightRef.current = false;
      if (queuedRef.current) {
        queuedRef.current = false;
        window.setTimeout(() => {
          runServerSync();
        }, 120);
      }
    }
  }, []);

  useEffect(() => {
    if (!enabled || !initialSnapshot) return;
    pausedByResetRef.current = false;

    if (
      stripUids({ formData, servicesState }) === stripUids(initialSnapshot)
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      runServerSync();
    }, debounceMs);

    return () => window.clearTimeout(timer);
  }, [
    enabled,
    initialSnapshot,
    formData,
    servicesState,
    debounceMs,
    runServerSync,
  ]);

  return {
    serverStatus,
    serverSavedAt,
    serverError,
    resetAutoSaveState,
    triggerServerSync: runServerSync,
  };
}

export default useServerFirstAutoSave;
