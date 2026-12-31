import React, { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { supabase } from "../config/supabaseClient";

type GuardStatus = "loading" | "authorized" | "unauthorized";

export const ProtectedAdminRoute: React.FC = () => {
  const [status, setStatus] = useState<GuardStatus>("loading");

  useEffect(() => {
    let isMounted = true;

    const verifyAdmin = async () => {
      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError || !session?.user) {
          if (isMounted) setStatus("unauthorized");
          return;
        }

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", session.user.id)
          .single();

        if (profileError || profile?.role !== "ADMIN") {
          await supabase.auth.signOut();
          if (isMounted) setStatus("unauthorized");
          return;
        }

        if (isMounted) setStatus("authorized");
      } catch {
        if (isMounted) setStatus("unauthorized");
      }
    };

    verifyAdmin();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (event === "SIGNED_OUT" || !session) {
          if (isMounted) setStatus("unauthorized");
        } else if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
          verifyAdmin();
        }
      },
    );

    return () => {
      isMounted = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  if (status === "loading") {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "system-ui, sans-serif",
          color: "#334155",
        }}
      >
        Weryfikacja uprawnień administratora...
      </div>
    );
  }

  if (status === "unauthorized") {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
};
