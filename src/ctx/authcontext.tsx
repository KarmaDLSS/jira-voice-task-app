import React, { createContext, useContext, useEffect, useState } from "react";
import { AppState, AppStateStatus } from "react-native";
import * as SecureStore from "expo-secure-store";
import { router, useSegments } from "expo-router";
// @ts-ignore
import { encode } from "base-64";

// 1. Define the actual Atlassian Session structure
export interface JiraSession {
  authType: 'basic' | 'oauth';
  domain?: string;
  email?: string;
  apiToken?: string;
  accessToken?: string;
  cloudId?: string;
}

export interface JiraApiConfig {
  baseUrl: string;
  headers: Record<string, string>;
}

interface AuthState {
  session: JiraSession | null;
  isLoading: boolean;
  signIn: (sessionData: JiraSession) => Promise<void>;
  signOut: () => Promise<void>;
  getApiConfig: () => JiraApiConfig | null;
}

// 2. Create the Context
const AuthContext = createContext<AuthState>({
  session: null,
  isLoading: true,
  signIn: async () => { },
  signOut: async () => { },
  getApiConfig: () => null,
});

// 3. Custom Hook for easy access
export function useAuth() {
  return useContext(AuthContext);
}

// Configuration: 30 minutes in milliseconds
const AUTO_LOGOUT_THRESHOLD = 30 * 60 * 1000;

// 4. The Provider Component
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<JiraSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const segments = useSegments();

  // Boot up: Check SecureStore for credentials
  useEffect(() => {
    async function loadSession() {
      try {
        const storedSession = await SecureStore.getItemAsync("jira_session");
        if (storedSession) {
          const parsed = JSON.parse(storedSession);
          setSession({
            authType: parsed.authType || 'basic',
            domain: parsed.domain,
            email: parsed.email,
            apiToken: parsed.apiToken || parsed.token || "",
            accessToken: parsed.accessToken,
            cloudId: parsed.cloudId,
          });
        }
      } catch (error) {
        console.error("Failed to load session", error);
      } finally {
        setIsLoading(false);
      }
    }
    loadSession();
  }, []);

  // Auto-Logout Logic via AppState
  useEffect(() => {
    const handleAppStateChange = async (nextAppState: AppStateStatus) => {
      if (nextAppState === "background") {
        await SecureStore.setItemAsync("last_active_time", Date.now().toString());
      } else if (nextAppState === "active") {
        const lastActive = await SecureStore.getItemAsync("last_active_time");
        if (lastActive) {
          const timeAway = Date.now() - parseInt(lastActive, 10);
          if (timeAway > AUTO_LOGOUT_THRESHOLD) {
            console.log("Session expired due to inactivity. Logging out.");
            await SecureStore.deleteItemAsync("jira_session");
            await SecureStore.deleteItemAsync("last_active_time");
            setSession(null);
          }
        }
      }
    };

    const subscription = AppState.addEventListener("change", handleAppStateChange);
    return () => subscription.remove();
  }, []);

  // Router Guard
  useEffect(() => {
    if (isLoading) return;
    const inAuthGroup = segments[0] === "(app)";

    if (!session && inAuthGroup) {
      router.replace("/");
    } else if (session && !inAuthGroup) {
      router.replace("/(app)/home");
    }
  }, [session, segments, isLoading]);

  // Login Action
  const signIn = async (sessionData: JiraSession) => {
    await SecureStore.setItemAsync("jira_session", JSON.stringify(sessionData));
    await SecureStore.setItemAsync("last_active_time", Date.now().toString());
    setSession(sessionData);
  };

  // Logout Action
  const signOut = async () => {
    await SecureStore.deleteItemAsync("jira_session");
    await SecureStore.deleteItemAsync("last_active_time");
    setSession(null);
  };

  const getApiConfig = (): JiraApiConfig | null => {
    if (!session) return null;

    if (session.authType === 'oauth') {
      return {
        baseUrl: `https://api.atlassian.com/ex/jira/${session.cloudId}/rest/api/3`,
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          Accept: "application/json",
        },
      };
    } else {
      const authHeader = `Basic ${encode(`${session.email}:${session.apiToken}`)}`;
      return {
        baseUrl: `https://${session.domain}/rest/api/3`,
        headers: {
          Authorization: authHeader,
          Accept: "application/json",
        },
      };
    }
  };

  return (
    <AuthContext.Provider value={{ session, isLoading, signIn, signOut, getApiConfig }}>
      {children}
    </AuthContext.Provider>
  );
}

