import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User, Session } from "@supabase/supabase-js";
import { toast } from "sonner";

export type AuthStatus = "loading" | "unauthenticated" | "unauthorized" | "authorized";

const AARAV_AUTH_CACHE_KEY = "aarav_traders_verified_member_id";

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  // Keep initial SSR & client hydration state identical ("loading") to avoid React hydration mismatches,
  // and guarantee supabase.auth.getSession() resolves/refreshes the JWT before enabling data queries.
  const [authStatus, setAuthStatus] = useState<AuthStatus>("loading");
  const [isFirmMember, setIsFirmMember] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;
    let verifiedUserId: string | null = null;

    async function verifyMembershipWithRetry(userId: string) {
      let lastError: unknown = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        const { data, error } = await supabase
          .from("firm_members")
          .select("id, role")
          .eq("user_id", userId)
          .maybeSingle();

        if (!error) {
          return { data, error: null };
        }
        lastError = error;
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        }
      }
      return { data: null, error: lastError };
    }

    async function checkUserMembership(currentUser: User | null, isTokenRefresh = false) {
      if (!currentUser) {
        verifiedUserId = null;
        if (mounted) {
          try {
            localStorage.removeItem(AARAV_AUTH_CACHE_KEY);
          } catch {
            // ignore storage errors
          }
          setSession(null);
          setUser(null);
          setIsFirmMember(false);
          setAuthStatus("unauthenticated");
        }
        return;
      }

      // Skip redundant re-checks on silent token refresh for an already-verified partner
      if (isTokenRefresh && verifiedUserId === currentUser.id) {
        if (mounted) setUser(currentUser);
        return;
      }

      // Check for locally cached authorized partner status for instant, permanent session resume
      // (Safe because getSession() has already resolved & refreshed the JWT token)
      let hasCachedAuth = false;
      try {
        hasCachedAuth = localStorage.getItem(AARAV_AUTH_CACHE_KEY) === currentUser.id;
      } catch {
        // ignore storage errors
      }

      if (hasCachedAuth && mounted) {
        verifiedUserId = currentUser.id;
        setUser(currentUser);
        setIsFirmMember(true);
        setAuthStatus("authorized");
      }

      try {
        const { data, error } = await verifyMembershipWithRetry(currentUser.id);

        if (error) {
          // Network issue or offline: if user was previously authorized, keep them authorized
          if (hasCachedAuth && mounted) {
            setUser(currentUser);
            setIsFirmMember(true);
            setAuthStatus("authorized");
            return;
          }
          if (mounted) {
            verifiedUserId = null;
            setUser(currentUser);
            setIsFirmMember(false);
            setAuthStatus("unauthorized");
          }
          return;
        }

        if (!data) {
          // Explicitly not a firm member in database
          verifiedUserId = null;
          try {
            localStorage.removeItem(AARAV_AUTH_CACHE_KEY);
          } catch {
            // ignore
          }
          if (mounted) {
            setUser(currentUser);
            setIsFirmMember(false);
            setAuthStatus("unauthorized");
          }
        } else {
          // User is verified authorized partner
          verifiedUserId = currentUser.id;
          try {
            localStorage.setItem(AARAV_AUTH_CACHE_KEY, currentUser.id);
          } catch {
            // ignore
          }
          if (mounted) {
            setUser(currentUser);
            setIsFirmMember(true);
            setAuthStatus("authorized");
          }
        }
      } catch (err) {
        console.error("Failed to verify firm membership from database:", err);
        if (hasCachedAuth && mounted) {
          setUser(currentUser);
          setIsFirmMember(true);
          setAuthStatus("authorized");
        } else if (mounted) {
          verifiedUserId = null;
          setUser(currentUser);
          setIsFirmMember(false);
          setAuthStatus("unauthorized");
        }
      }
    }

    // 1. Initial Session Check (stays signed in via persistent session)
    supabase.auth
      .getSession()
      .then(({ data: { session: initialSession } }) => {
        if (!mounted) return;
        setSession(initialSession);
        checkUserMembership(initialSession?.user ?? null);
      })
      .catch(() => {
        if (!mounted) return;
        setSession(null);
        setUser(null);
        setIsFirmMember(false);
        setAuthStatus("unauthenticated");
      });

    // 2. Auth State Change Listener
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      checkUserMembership(nextSession?.user ?? null, event === "TOKEN_REFRESHED");
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Shared Email + Password Sign In (no signup/create account)
  const signInWithPassword = async (email: string, password: string) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        const msg = error.message.toLowerCase();
        if (
          msg.includes("invalid login credentials") ||
          msg.includes("invalid_grant") ||
          msg.includes("email not confirmed") ||
          msg.includes("user not found") ||
          msg.includes("wrong")
        ) {
          throw new Error("Wrong email or password");
        }
        if (
          msg.includes("fetch") ||
          msg.includes("network") ||
          msg.includes("connection") ||
          msg.includes("failed to fetch")
        ) {
          throw new Error("Can't reach the server");
        }
        throw new Error(error.message);
      }

      toast.success("Signed in successfully!");
      return data;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      if (
        message.toLowerCase().includes("failed to fetch") ||
        message.toLowerCase().includes("network")
      ) {
        throw new Error("Can't reach the server");
      }
      throw err;
    }
  };

  // Sign Out
  const signOut = async () => {
    try {
      localStorage.removeItem(AARAV_AUTH_CACHE_KEY);
    } catch {
      // ignore
    }
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setIsFirmMember(false);
    setAuthStatus("unauthenticated");
    toast.info("Signed out successfully.");
  };

  return {
    session,
    user,
    authStatus,
    isFirmMember,
    signInWithPassword,
    signOut,
  };
}
