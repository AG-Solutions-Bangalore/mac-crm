
import { configureStore, combineReducers } from "@reduxjs/toolkit";
import { persistStore, persistReducer } from "redux-persist";
import sessionStorage from "redux-persist/lib/storage/session";
import { encryptTransform } from "redux-persist-transform-encrypt";
import authReducer from "./auth/authSlice";
import versionReducer from "./auth/versionSlice";
import companyReducer from "./auth/companySlice";
import uiReducer from "./ui/uiSlice";

const secretKey = import.meta.env.VITE_SECRET_KEY;

let transforms = [];

if (!secretKey) {
  console.warn(
    "❌ Missing SECRET_KEY — AppInitializer will handle redirection."
  );
} else {
  transforms.push(
    encryptTransform({
      secretKey,
      onError: (error) => console.error("Encryption Error:", error),
    })
  );
}

const UNLOAD_MARKER_KEY = "mac_crm_unload_at";

// Clear any legacy persisted auth token left in localStorage so sessions never survive browser/tab close.
// Also clear sessionStorage auth if the previous tab/browser session was closed and restored
// (e.g. Ctrl+Shift+T or "Continue where you left off") rather than refreshed via F5/Reload.
if (typeof window !== "undefined") {
  try {
    window.localStorage.removeItem("persist:root-aia");
  } catch {
    /* ignore */
  }

  try {
    const unloadAt = window.sessionStorage.getItem(UNLOAD_MARKER_KEY);
    if (unloadAt !== null) {
      window.sessionStorage.removeItem(UNLOAD_MARKER_KEY);
      const navEntries = window.performance?.getEntriesByType?.("navigation");
      const navType = navEntries?.[0]?.type;
      const elapsed = Date.now() - Number(unloadAt);
      if (navType !== "reload" || !Number.isFinite(elapsed) || elapsed > 5000) {
        window.sessionStorage.removeItem("persist:root-aia");
      }
    }
  } catch {
    /* ignore */
  }

  window.addEventListener("pagehide", () => {
    try {
      if (window.sessionStorage.getItem("persist:root-aia")) {
        window.sessionStorage.setItem(UNLOAD_MARKER_KEY, String(Date.now()));
      }
    } catch {
      /* ignore */
    }
  });
}

let appStore = null;

// Only persist to sessionStorage while authenticated; when logged out,
// keep "persist:root-aia" removed so no empty state key lingers in DevTools.
const authAwareSessionStorage = {
  getItem: (key) => sessionStorage.getItem(key),
  setItem: (key, value) => {
    const state = appStore?.getState?.();
    if (state?._persist?.rehydrated && !state?.auth?.token) {
      return sessionStorage.removeItem(key);
    }
    return sessionStorage.setItem(key, value);
  },
  removeItem: (key) => sessionStorage.removeItem(key),
};

const persistConfig = {
  key: "root-aia",
  storage: authAwareSessionStorage,
  whitelist: ["auth", "company", "version", "ui"],
  transforms,
};

const rootReducer = combineReducers({
  auth: authReducer,
  version: versionReducer,
  company: companyReducer,
  ui: uiReducer,
});

const persistedReducer = persistReducer(persistConfig, rootReducer);

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [
          "persist/PERSIST",
          "persist/REHYDRATE",
          "persist/PAUSE",
          "persist/FLUSH",
          "persist/PURGE",
          "persist/REGISTER",
        ],
      },
    }),
});

appStore = store;

export const persistor = persistStore(store);
