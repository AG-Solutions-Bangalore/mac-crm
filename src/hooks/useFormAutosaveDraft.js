import { useCallback, useEffect, useRef, useState } from "react";

const DRAFT_PREFIX = "mac-crm:form-autosave:";
const DRAFT_VERSION = 1;

/** Strip ephemeral client-only `_uid` keys so baseline comparisons survive re-hydration. */
const stripUidsJson = (value) => {
  try {
    const obj = typeof value === "string" ? JSON.parse(value) : value;
    return JSON.stringify(obj, (key, val) => (key === "_uid" ? undefined : val));
  } catch {
    return typeof value === "string" ? value : "";
  }
};

export const formAutosaveKey = (scope, id, userId) =>
  `${DRAFT_PREFIX}${userId ?? "anon"}:${scope}:${id ?? "new"}`;

export const readFormAutosaveDraft = (storageKey) => {
  if (!storageKey) return null;
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed?.version !== DRAFT_VERSION ||
      !parsed?.formData ||
      typeof parsed.formData !== "object" ||
      !Array.isArray(parsed?.servicesState)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

export const writeFormAutosaveDraft = (
  storageKey,
  { baseSnapshot, formData, servicesState }
) => {
  if (!storageKey) return false;
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({
        version: DRAFT_VERSION,
        savedAt: Date.now(),
        baseSnapshot,
        formData,
        servicesState,
      })
    );
    return true;
  } catch {
    return false;
  }
};

export const clearFormAutosaveDraft = (storageKey) => {
  if (!storageKey) return;
  try {
    localStorage.removeItem(storageKey);
  } catch {
    /* ignore */
  }
};

/**
 * Keeps a local draft of the form in sync as the user types/adds line items.
 * The draft survives reloads, tab close and the 401 logout redirect.
 *
 * Restore rules:
 *  - edit mode: only restore when the draft was based on the same server
 *    snapshot (`initialSnapshot`), so newer server data is never overwritten.
 *  - create mode: restore whenever a draft exists for this user/scope.
 */
export const useFormAutosaveDraft = ({
  storageKey,
  formData,
  servicesState,
  initialSnapshot,
  onRestore,
  enabled = true,
  requireMatchingBaseline = true,
  debounceMs = 150,
}) => {
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [hasDraft, setHasDraft] = useState(() => Boolean(readFormAutosaveDraft(storageKey)));
  const restoredRef = useRef(false);
  const suppressRef = useRef(false);
  const onRestoreRef = useRef(onRestore);
  const latestRef = useRef({
    storageKey,
    formData,
    servicesState,
    initialSnapshot,
  });

  onRestoreRef.current = onRestore;
  latestRef.current = { storageKey, formData, servicesState, initialSnapshot };

  useEffect(() => {
    restoredRef.current = false;
    suppressRef.current = false;
    setHasDraft(Boolean(readFormAutosaveDraft(storageKey)));
  }, [storageKey]);

  const clearDraft = useCallback(() => {
    suppressRef.current = true;
    clearFormAutosaveDraft(storageKey);
    setHasDraft(false);
    setLastSavedAt(null);
  }, [storageKey]);

  const flushDraft = useCallback(() => {
    if (suppressRef.current) return false;
    const latest = latestRef.current;
    if (!latest.storageKey || !latest.initialSnapshot) return false;
    const normalizedCurrent = stripUidsJson({
      formData: latest.formData,
      servicesState: latest.servicesState,
    });
    if (normalizedCurrent === stripUidsJson(latest.initialSnapshot)) {
      return false;
    }
    const saved = writeFormAutosaveDraft(latest.storageKey, {
      baseSnapshot: latest.initialSnapshot,
      formData: latest.formData,
      servicesState: latest.servicesState,
    });
    if (saved) {
      const now = Date.now();
      setLastSavedAt(now);
      setHasDraft(true);
    }
    return saved;
  }, []);

  useEffect(() => {
    if (!enabled || !storageKey || !initialSnapshot) return;
    if (restoredRef.current) return;

    const draft = readFormAutosaveDraft(storageKey);
    if (!draft) {
      restoredRef.current = true;
      return;
    }

    const normalizedBaseline = stripUidsJson(initialSnapshot);
    if (
      requireMatchingBaseline &&
      draft.baseSnapshot &&
      stripUidsJson(draft.baseSnapshot) !== normalizedBaseline
    ) {
      // Server data changed since this draft was written. Never clobber it.
      return;
    }

    const draftSnapshot = stripUidsJson({
      formData: draft.formData,
      servicesState: draft.servicesState,
    });
    const currentSnapshot = stripUidsJson({
      formData: latestRef.current.formData,
      servicesState: latestRef.current.servicesState,
    });

    if (
      draftSnapshot === normalizedBaseline ||
      draftSnapshot === currentSnapshot
    ) {
      clearFormAutosaveDraft(storageKey);
      restoredRef.current = true;
      return;
    }

    try {
      onRestoreRef.current?.(draft);
      setLastSavedAt(draft.savedAt || Date.now());
      setHasDraft(true);
    } catch {
      /* keep the form usable even if the draft is malformed */
      return;
    }
    restoredRef.current = true;
  }, [enabled, storageKey, initialSnapshot, requireMatchingBaseline]);

  useEffect(() => {
    if (!enabled || !storageKey || !initialSnapshot) return;
    if (
      stripUidsJson({ formData, servicesState }) ===
      stripUidsJson(initialSnapshot)
    ) {
      return;
    }

    suppressRef.current = false;

    const timer = setTimeout(() => {
      if (suppressRef.current) return;
      const saved = writeFormAutosaveDraft(storageKey, {
        baseSnapshot: initialSnapshot,
        formData,
        servicesState,
      });
      if (saved) {
        setLastSavedAt(Date.now());
        setHasDraft(true);
      }
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [
    enabled,
    storageKey,
    initialSnapshot,
    formData,
    servicesState,
    debounceMs,
  ]);

  useEffect(() => {
    if (!enabled || !storageKey) return;

    const flush = () => {
      flushDraft();
    };

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };

    window.addEventListener("beforeunload", flush);
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      // Flush on route unmount as well unless clearDraft() suppressed it after Save/Reset
      flush();
      window.removeEventListener("beforeunload", flush);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [enabled, storageKey, flushDraft]);

  return { lastSavedAt, hasDraft, clearDraft, flushDraft };
};

export default useFormAutosaveDraft;
