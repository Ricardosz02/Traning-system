import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "../config/supabaseClient";
import {
  deleteUserAccount,
  exportUserDataJson,
  getUsersWithStats,
  updateUserRole,
  type UserWithStats,
} from "../services/userService";
import type { UserRole } from "../types/database.types";
import { normalizeSearch } from "../constants/muscles";

export const Users: React.FC = () => {
  const [users, setUsers] = useState<UserWithStats[]>([]);
  const [currentAdminId, setCurrentAdminId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<UserRole | "">("");

  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserWithStats | null>(null);
  const [confirmEmailInput, setConfirmEmailInput] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    Promise.all([getUsersWithStats(), supabase.auth.getUser()])
      .then(([list, authRes]) => {
        if (!cancelled) {
          setUsers(list);
          setCurrentAdminId(authRes.data.user?.id ?? null);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Nie udało się pobrać listy użytkowników.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
  };

  const filteredUsers = useMemo(() => {
    const query = normalizeSearch(search.trim());
    return users.filter((u) => {
      if (roleFilter && u.role !== roleFilter) return false;
      if (query) {
        const hayEmail = normalizeSearch(u.email);
        const hayName = normalizeSearch(u.display_name ?? "");
        const hayId = u.id.toLowerCase();
        if (
          !hayEmail.includes(query) &&
          !hayName.includes(query) &&
          !hayId.includes(query)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [users, search, roleFilter]);

  const handleRoleChange = async (user: UserWithStats, nextRole: UserRole) => {
    if (user.id === currentAdminId) return;
    setFeedback(null);

    const confirmed = window.confirm(
      `Czy na pewno chcesz zmienić rolę użytkownika ${user.email} z ${user.role} na ${nextRole}?`,
    );
    if (!confirmed) return;

    setBusyUserId(user.id);
    try {
      await updateUserRole(user.id, nextRole);
      setUsers((prev) =>
        prev.map((item) =>
          item.id === user.id ? { ...item, role: nextRole } : item,
        ),
      );
      setFeedback({
        type: "success",
        text: `Zmieniono rolę użytkownika ${user.email} na ${nextRole}.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Nie udało się zaktualizować roli.",
      });
    } finally {
      setBusyUserId(null);
    }
  };

  const handleExportGdpr = async (user: UserWithStats) => {
    setFeedback(null);
    setBusyUserId(user.id);
    try {
      const payload = await exportUserDataJson(user);
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const safeName = user.email.replace(/[^a-zA-Z0-9._-]/g, "_");
      const dateStr = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `rodo-export_${safeName}_${dateStr}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setFeedback({
        type: "success",
        text: `Wygenerowano i pobrano eksport danych RODO (JSON) dla konta ${user.email}.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Nie udało się wyeksportować danych użytkownika.",
      });
    } finally {
      setBusyUserId(null);
    }
  };

  const openDeleteModal = (user: UserWithStats) => {
    if (user.id === currentAdminId) return;
    setFeedback(null);
    setDeleteTarget(user);
    setConfirmEmailInput("");
  };

  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTarget) return;
    if (confirmEmailInput.trim() !== deleteTarget.email) return;

    setDeleting(true);
    try {
      await deleteUserAccount(deleteTarget.id);
      setUsers((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setFeedback({
        type: "success",
        text: `Konto ${deleteTarget.email} oraz powiązane z nim dane zostały trwale usunięte (art. 17 RODO).`,
      });
      setDeleteTarget(null);
      setConfirmEmailInput("");
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Nie udało się usunąć konta użytkownika.",
      });
    } finally {
      setDeleting(false);
    }
  };

  const hasActiveFilters = Boolean(search.trim() || roleFilter);

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Zarządzanie użytkownikami i RODO</h2>
          <p className="page-subtitle">
            Kontrola uprawnień kont, eksport danych osobowych (art. 20 RODO)
            oraz prawo do bycia zapomnianym (art. 17 RODO). Łącznie kont:{" "}
            {users.length}.
          </p>
        </div>
      </div>

      {/* Pasek filtrów */}
      <div className="card" style={styles.filtersBar}>
        <div style={{ flex: "2 1 260px" }}>
          <label htmlFor="search-users" className="label">
            Szukaj po adresie e-mail, nazwie wyświetlanej lub UUID
          </label>
          <input
            id="search-users"
            type="text"
            className="input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="np. jan.kowalski@..., Tester67..."
          />
        </div>

        <div style={{ flex: "1 1 180px" }}>
          <label htmlFor="filter-role" className="label">
            Rola w systemie
          </label>
          <select
            id="filter-role"
            className="select"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as UserRole | "")}
          >
            <option value="">Wszystkie role</option>
            <option value="USER">USER (Użytkownik)</option>
            <option value="ADMIN">ADMIN (Administrator)</option>
          </select>
        </div>

        {hasActiveFilters && (
          <div style={{ alignSelf: "flex-end" }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setSearch("");
                setRoleFilter("");
              }}
            >
              Wyczyść filtry
            </button>
          </div>
        )}
      </div>

      {feedback && (
        <div
          className={
            feedback.type === "success" ? "alert-success" : "alert-error"
          }
          style={{ marginBottom: "16px" }}
        >
          {feedback.text}
        </div>
      )}

      {loading ? (
        <div className="card">Ładowanie listy użytkowników...</div>
      ) : error ? (
        <div
          className="card"
          style={{ display: "flex", flexDirection: "column", gap: "12px" }}
        >
          <div className="alert-error">{error}</div>
          <div>
            <button className="btn btn-primary" onClick={handleRetry}>
              Ponów pobieranie
            </button>
          </div>
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "32px" }}>
          <p style={{ margin: 0, color: "#475569" }}>
            {hasActiveFilters
              ? "Żaden użytkownik nie spełnia podanych kryteriów wyszukiwania."
              : "Brak zarejestrowanych użytkowników w bazie danych."}
          </p>
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>Użytkownik</th>
                <th>Rola</th>
                <th>Sesje treningowe</th>
                <th>Data rejestracji</th>
                <th style={{ textAlign: "right" }}>Akcje i RODO</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((user) => {
                const isSelf = user.id === currentAdminId;
                const isBusy = busyUserId === user.id;

                return (
                  <tr key={user.id}>
                    <td>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <strong>{user.email}</strong>
                        {isSelf && (
                          <span className="badge badge-blue">Twoje konto</span>
                        )}
                      </div>
                      <div style={styles.metaText}>
                        {user.display_name ? `${user.display_name} • ` : ""}
                        <span style={{ fontFamily: "monospace" }}>
                          {user.id}
                        </span>
                      </div>
                    </td>

                    <td>
                      <span
                        className={
                          user.role === "ADMIN"
                            ? "badge badge-red"
                            : "badge badge-slate"
                        }
                      >
                        {user.role}
                      </span>
                    </td>

                    <td>
                      <strong>{user.workouts_count}</strong>
                    </td>

                    <td>
                      {new Date(user.created_at).toLocaleString("pl-PL", {
                        year: "numeric",
                        month: "2-digit",
                        day: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>

                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ marginRight: "6px" }}
                        disabled={isBusy}
                        onClick={() => handleExportGdpr(user)}
                        title="Pobierz wszystkie dane użytkownika w formacie JSON (art. 20 RODO)"
                      >
                        Eksport JSON
                      </button>

                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ marginRight: "6px" }}
                        disabled={isSelf || isBusy}
                        title={
                          isSelf
                            ? "Nie można zmienić uprawnień własnego konta"
                            : "Przełącz rolę USER / ADMIN"
                        }
                        onClick={() =>
                          handleRoleChange(
                            user,
                            user.role === "ADMIN" ? "USER" : "ADMIN",
                          )
                        }
                      >
                        {user.role === "ADMIN"
                          ? "Odbierz ADMIN"
                          : "Nadaj ADMIN"}
                      </button>

                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={isSelf || isBusy}
                        title={
                          isSelf
                            ? "Nie można usunąć aktualnie zalogowanego konta"
                            : "Trwale usuń konto i dane (art. 17 RODO)"
                        }
                        onClick={() => openDeleteModal(user)}
                      >
                        Usuń konto
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {deleteTarget && (
        <div
          style={styles.modalBackdrop}
          onClick={() => !deleting && setDeleteTarget(null)}
        >
          <div
            className="card"
            style={styles.modalContent}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: "0 0 8px 0", color: "#991b1b" }}>
              Trwałe usunięcie konta (art. 17 RODO)
            </h3>
            <p
              style={{
                margin: "0 0 14px 0",
                fontSize: "14px",
                color: "#334155",
              }}
            >
              Ta operacja jest <strong>nieodwracalna</strong>. Spowoduje trwałe
              usunięcie konta uwierzytelniającego, profilu, planów treningowych,
              historii sesji, serii oraz pomiarów ciała użytkownika{" "}
              <strong>{deleteTarget.email}</strong>.
            </p>

            <form
              onSubmit={handleConfirmDelete}
              style={{ display: "flex", flexDirection: "column", gap: "12px" }}
            >
              <div>
                <label htmlFor="confirm-delete-email" className="label">
                  Aby potwierdzić, wpisz dokładnie adres e-mail konta:{" "}
                  <code>{deleteTarget.email}</code>
                </label>
                <input
                  id="confirm-delete-email"
                  type="text"
                  className="input"
                  value={confirmEmailInput}
                  onChange={(e) => setConfirmEmailInput(e.target.value)}
                  placeholder={deleteTarget.email}
                  autoFocus
                  disabled={deleting}
                />
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "10px",
                  marginTop: "6px",
                }}
              >
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  className="btn btn-danger"
                  disabled={
                    deleting || confirmEmailInput.trim() !== deleteTarget.email
                  }
                >
                  {deleting ? "Usuwanie..." : "Usuń trwale konto i dane"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  filtersBar: {
    display: "flex",
    flexWrap: "wrap",
    gap: "14px",
    marginBottom: "18px",
  },
  metaText: {
    fontSize: "12px",
    color: "#64748b",
    marginTop: "3px",
  },
  modalBackdrop: {
    position: "fixed",
    inset: 0,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    zIndex: 1000,
  },
  modalContent: {
    width: "100%",
    maxWidth: "500px",
  },
};
