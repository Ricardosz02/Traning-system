import React, { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { supabase } from "../config/supabaseClient";

const navItems = [
  { to: "/dashboard", label: "Pulpit i statystyki" },
  { to: "/exercises", label: "Baza ćwiczeń" },
  { to: "/add-exercise", label: "Dodaj ćwiczenie" },
  { to: "/plans", label: "Szablony planów" },
  { to: "/users", label: "Użytkownicy i RODO" },
];

export const AdminLayout: React.FC = () => {
  const navigate = useNavigate();
  const [adminEmail, setAdminEmail] = useState<string>("");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) {
        setAdminEmail(data.user.email);
      }
    });
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/login", { replace: true });
  };

  return (
    <div style={styles.wrapper}>
      <aside style={styles.sidebar}>
        <div>
          <h1 style={styles.brand}>Panel Admina</h1>
          <p style={styles.subtitle}>System Treningowy</p>

          <nav style={styles.nav}>
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                style={({ isActive }) => ({
                  ...styles.navLink,
                  ...(isActive ? styles.navLinkActive : {}),
                })}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div style={styles.footer}>
          {adminEmail && <div style={styles.email}>{adminEmail}</div>}
          <button onClick={handleLogout} style={styles.logoutBtn}>
            Wyloguj się
          </button>
        </div>
      </aside>

      <main style={styles.main}>
        <Outlet />
      </main>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  wrapper: {
    display: "flex",
    minHeight: "100vh",
    backgroundColor: "#f1f5f9",
    fontFamily: "system-ui, -apple-system, sans-serif",
  },
  sidebar: {
    width: "250px",
    flexShrink: 0,
    backgroundColor: "#0f172a",
    color: "#f8fafc",
    padding: "24px 16px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
  },
  brand: {
    margin: 0,
    fontSize: "20px",
    fontWeight: 700,
    color: "#f8fafc",
  },
  subtitle: {
    margin: "4px 0 24px 0",
    fontSize: "12px",
    color: "#94a3b8",
  },
  nav: {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
  },
  navLink: {
    display: "block",
    padding: "10px 12px",
    borderRadius: "8px",
    color: "#cbd5e1",
    textDecoration: "none",
    fontSize: "14px",
    fontWeight: 500,
  },
  navLinkActive: {
    backgroundColor: "#1e3a8a",
    color: "#ffffff",
  },
  footer: {
    borderTop: "1px solid #1e293b",
    paddingTop: "16px",
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  },
  email: {
    fontSize: "12px",
    color: "#94a3b8",
    wordBreak: "break-all",
  },
  logoutBtn: {
    width: "100%",
    padding: "9px 12px",
    borderRadius: "6px",
    border: "1px solid #334155",
    backgroundColor: "transparent",
    color: "#f8fafc",
    cursor: "pointer",
    fontSize: "14px",
  },
  main: {
    flex: 1,
    padding: "24px 32px",
    overflowX: "auto",
  },
};
