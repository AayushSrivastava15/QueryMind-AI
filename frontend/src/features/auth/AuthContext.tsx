import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { User } from "firebase/auth";
import { DESKTOP_LOCAL_MODE_KEY, getDesktopBridge, isFirebaseConfigured } from "../../config/env";
import { getFirebaseAuth } from "../../lib/firebase";
import { ApiClientError } from "../../services/apiClient";
import { fetchUserProfile } from "../../services/workspaceApi";
import type { UserProfile } from "../../types/api";

export interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isConfigured: boolean;
  isDesktopLocalAvailable: boolean;
  isLocalSession: boolean;
  authError: string | null;
  getIdToken: () => Promise<string>;
  continueInLocalMode: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithGoogleCredential: (
    googleIdToken: string | null,
    googleAccessToken: string | null,
  ) => Promise<void>;
  authenticateGoogleForDesktopCallback: () => Promise<{
    googleIdToken: string | null;
    googleAccessToken: string | null;
    email: string | null;
    displayName: string | null;
  }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function formatAuthError(err: unknown): string {
  if (err instanceof ApiClientError) {
    return err.message;
  }
  if (err && typeof err === "object" && "code" in err) {
    const code = String((err as { code: unknown }).code);
    switch (code) {
      case "auth/invalid-credential":
      case "auth/wrong-password":
      case "auth/user-not-found":
        return "Invalid email or password.";
      case "auth/email-already-in-use":
        return "An account with this email already exists.";
      case "auth/weak-password":
        return "Password must be at least 6 characters.";
      case "auth/popup-closed-by-user":
        return "Sign-in popup was closed before completing.";
      case "auth/popup-blocked":
        return "Sign-in popup was blocked. Allow popups or sign in with email & password.";
      case "auth/unauthorized-domain":
        return "This local origin is not listed in Firebase Authorized Domains. Add localhost or use Local Mode.";
      case "auth/too-many-requests":
        return "Too many attempts. Please wait a moment and try again.";
      default:
        break;
    }
  }
  if (err instanceof Error) {
    return err.message;
  }
  return "Authentication failed.";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const desktopBridge = getDesktopBridge();
  const isDesktopLocalAvailable = Boolean(desktopBridge?.sessionToken);

  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLocalSession, setIsLocalSession] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(
    isFirebaseConfigured || isDesktopLocalAvailable,
  );
  const [authError, setAuthError] = useState<string | null>(null);

  const LOCAL_MODE_KEY = DESKTOP_LOCAL_MODE_KEY;

  const continueInLocalMode = useCallback(async () => {
    const bridge = getDesktopBridge();
    if (!bridge?.sessionToken) {
      throw new Error("Local desktop mode is only available inside the QueryMind Desktop app.");
    }
    setAuthError(null);
    setLoading(true);
    try {
      const auth = await getFirebaseAuth();
      if (auth?.currentUser) {
        const { signOut: firebaseSignOut } = await import("firebase/auth");
        await firebaseSignOut(auth).catch(() => undefined);
      }
      setUser(null);
      // Enable local mode BEFORE fetching profile so getApiBaseUrl() targets the local H2 sidecar
      try {
        window.localStorage.setItem(LOCAL_MODE_KEY, "true");
      } catch {
        // ignore storage errors
      }
      const loaded = await fetchUserProfile(bridge.sessionToken);
      setProfile(loaded);
      setIsLocalSession(true);
    } catch (err) {
      setIsLocalSession(false);
      setProfile(null);
      try {
        window.localStorage.removeItem(LOCAL_MODE_KEY);
      } catch {
        // ignore storage errors
      }
      const msg = formatAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  const syncBackendProfile = useCallback(async (firebaseUser: User, signal?: AbortSignal) => {
    try {
      const token = await firebaseUser.getIdToken();
      const loaded = await fetchUserProfile(token, signal);
      setProfile(loaded);
      setAuthError(null);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setProfile(null);
      setAuthError(formatAuthError(err));
    }
  }, []);

  useEffect(() => {
    if (desktopBridge?.sessionToken) {
      let preferLocal = false;
      try {
        preferLocal = window.localStorage.getItem(LOCAL_MODE_KEY) === "true";
      } catch {
        preferLocal = false;
      }
      if (preferLocal || !isFirebaseConfigured) {
        void continueInLocalMode().catch(() => {
          setLoading(false);
        });
        return;
      }
    }

    if (!isFirebaseConfigured) {
      setLoading(false);
      return;
    }

    let active = true;
    let unsubscribe: (() => void) | undefined;
    const controller = new AbortController();

    void (async () => {
      const auth = await getFirebaseAuth();
      if (!active || !auth) {
        if (active) setLoading(false);
        return;
      }
      const { onAuthStateChanged } = await import("firebase/auth");
      if (!active) return;

      unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
        setUser(firebaseUser);
        if (!firebaseUser) {
          setProfile(null);
          setAuthError(null);
          setLoading(false);
          return;
        }
        setLoading(true);
        void syncBackendProfile(firebaseUser, controller.signal).finally(() => {
          setLoading(false);
        });
      });
    })();

    return () => {
      active = false;
      controller.abort();
      unsubscribe?.();
    };
  }, [syncBackendProfile]);

  const getIdToken = useCallback(async () => {
    if (isLocalSession) {
      const bridge = getDesktopBridge();
      if (bridge?.sessionToken) {
        return bridge.sessionToken;
      }
    }
    const auth = await getFirebaseAuth();
    const currentUser = auth?.currentUser ?? user;
    if (!currentUser) {
      throw new Error("You must be signed in to perform this action.");
    }
    return currentUser.getIdToken();
  }, [isLocalSession, user]);

  const requireAuthInstance = async () => {
    const auth = await getFirebaseAuth();
    if (!auth) {
      throw new Error(
        "Firebase is not configured. Add VITE_FIREBASE_* variables to frontend/.env.",
      );
    }
    return auth;
  };

  const clearLocalModeFlag = () => {
    setIsLocalSession(false);
    try {
      window.localStorage.removeItem(LOCAL_MODE_KEY);
    } catch {
      // ignore storage errors
    }
  };

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      setAuthError(null);
      try {
        // Clear local mode BEFORE authenticating so getApiBaseUrl() targets the cloud backend immediately
        clearLocalModeFlag();
        const [auth, { signInWithEmailAndPassword }] = await Promise.all([
          requireAuthInstance(),
          import("firebase/auth"),
        ]);
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        setUser(cred.user);
        await syncBackendProfile(cred.user);
      } catch (err) {
        const msg = formatAuthError(err);
        setAuthError(msg);
        throw new Error(msg);
      }
    },
    [syncBackendProfile],
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string) => {
      setAuthError(null);
      try {
        clearLocalModeFlag();
        const [auth, { createUserWithEmailAndPassword }] = await Promise.all([
          requireAuthInstance(),
          import("firebase/auth"),
        ]);
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        setUser(cred.user);
        await syncBackendProfile(cred.user);
      } catch (err) {
        const msg = formatAuthError(err);
        setAuthError(msg);
        throw new Error(msg);
      }
    },
    [syncBackendProfile],
  );

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      clearLocalModeFlag();
      const [auth, { GoogleAuthProvider, signInWithPopup }] = await Promise.all([
        requireAuthInstance(),
        import("firebase/auth"),
      ]);
      const cred = await signInWithPopup(auth, new GoogleAuthProvider());
      setUser(cred.user);
      await syncBackendProfile(cred.user);
    } catch (err) {
      const msg = formatAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  }, [syncBackendProfile]);

  const signInWithGoogleCredential = useCallback(
    async (googleIdToken: string | null, googleAccessToken: string | null) => {
      setAuthError(null);
      try {
        clearLocalModeFlag();
        const [auth, { GoogleAuthProvider, signInWithCredential }] = await Promise.all([
          requireAuthInstance(),
          import("firebase/auth"),
        ]);
        const credential = GoogleAuthProvider.credential(googleIdToken, googleAccessToken);
        const cred = await signInWithCredential(auth, credential);
        setUser(cred.user);
        await syncBackendProfile(cred.user);
      } catch (err) {
        const msg = formatAuthError(err);
        setAuthError(msg);
        throw new Error(msg);
      }
    },
    [syncBackendProfile],
  );

  const authenticateGoogleForDesktopCallback = useCallback(async () => {
    setAuthError(null);
    const [auth, { GoogleAuthProvider, signInWithPopup, signOut: firebaseSignOut }] =
      await Promise.all([requireAuthInstance(), import("firebase/auth")]);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    const result = await signInWithPopup(auth, provider);
    const cred = GoogleAuthProvider.credentialFromResult(result);
    const payload = {
      googleIdToken: cred?.idToken ?? null,
      googleAccessToken: cred?.accessToken ?? null,
      email: result.user.email,
      displayName: result.user.displayName,
    };
    // Sign out the temporary localhost callback tab after extracting the OAuth tokens
    await firebaseSignOut(auth).catch(() => undefined);
    return payload;
  }, []);

  const signOut = useCallback(async () => {
    if (isLocalSession) {
      setIsLocalSession(false);
      setProfile(null);
      setAuthError(null);
      try {
        window.localStorage.removeItem(LOCAL_MODE_KEY);
      } catch {
        // ignore storage errors
      }
      return;
    }
    const auth = await getFirebaseAuth();
    if (auth) {
      const { signOut: firebaseSignOut } = await import("firebase/auth");
      await firebaseSignOut(auth);
    }
    setUser(null);
    setProfile(null);
    setAuthError(null);
  }, [isLocalSession]);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    await syncBackendProfile(user);
  }, [user, syncBackendProfile]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      loading,
      isConfigured: isFirebaseConfigured,
      isDesktopLocalAvailable,
      isLocalSession,
      authError,
      getIdToken,
      continueInLocalMode,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      signInWithGoogleCredential,
      authenticateGoogleForDesktopCallback,
      signOut,
      refreshProfile,
    }),
    [
      user,
      profile,
      loading,
      isDesktopLocalAvailable,
      isLocalSession,
      authError,
      getIdToken,
      continueInLocalMode,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      signInWithGoogleCredential,
      authenticateGoogleForDesktopCallback,
      signOut,
      refreshProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return ctx;
}
