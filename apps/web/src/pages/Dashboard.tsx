import React, { useEffect, useState } from "react";
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  type ChartOptions,
} from "chart.js";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import {
  getAnalyticsData,
  type AnalyticsData,
  type StatsPeriod,
} from "../services/analyticsService";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
);

const PERIOD_OPTIONS: Array<{ value: StatsPeriod; label: string }> = [
  { value: "7d", label: "Ostatnie 7 dni" },
  { value: "30d", label: "Ostatnie 30 dni" },
  { value: "all", label: "Cały okres" },
];

export const Dashboard: React.FC = () => {
  const [period, setPeriod] = useState<StatsPeriod>("30d");
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getAnalyticsData(period)
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Nie udało się pobrać statystyk systemu.",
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
  }, [period, reloadKey]);

  const handlePeriodChange = (nextPeriod: StatsPeriod) => {
    if (nextPeriod === period) return;
    setPeriod(nextPeriod);
    setLoading(true);
    setError(null);
  };

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
  };

  const lineOptions: ChartOptions<"line"> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => `Sesje treningowe: ${ctx.parsed.y ?? 0}`,
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: { precision: 0 },
      },
    },
  };

  const barOptions: ChartOptions<"bar"> = {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: "y",
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => `Wykonane serie: ${ctx.parsed.x ?? 0}`,
        },
      },
    },
    scales: {
      x: {
        beginAtZero: true,
        ticks: { precision: 0 },
      },
    },
  };

  const doughnutOptions: ChartOptions<"doughnut"> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "bottom",
      },
    },
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Pulpit analityczny i statystyki</h2>
          <p className="page-subtitle">
            Przegląd aktywności treningowej użytkowników oraz struktury bazy
            ćwiczeń.
          </p>
        </div>

        <div style={styles.periodGroup}>
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={
                period === opt.value
                  ? "btn btn-primary btn-sm"
                  : "btn btn-secondary btn-sm"
              }
              onClick={() => handlePeriodChange(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="card">
          Ładowanie statystyk i generowanie wykresów...
        </div>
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
      ) : data ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {/* Kafelki KPI */}
          <div style={styles.kpiGrid}>
            <div className="card">
              <div style={styles.kpiLabel}>Zarejestrowani użytkownicy</div>
              <div style={styles.kpiValue}>{data.totalUsers}</div>
              <div style={styles.kpiMeta}>
                {period === "all"
                  ? "Łącznie w systemie"
                  : `Nowi w okresie: +${data.newUsersInPeriod}`}
              </div>
            </div>

            <div className="card">
              <div style={styles.kpiLabel}>Sesje treningowe</div>
              <div style={styles.kpiValue}>{data.workoutsInPeriod}</div>
              <div style={styles.kpiMeta}>W wybranym przedziale czasu</div>
            </div>

            <div className="card">
              <div style={styles.kpiLabel}>Średni tonaż sesji</div>
              <div style={styles.kpiValue}>
                {data.avgVolumePerWorkout.toLocaleString("pl-PL")} kg
              </div>
              <div style={styles.kpiMeta}>
                Łącznie: {data.totalVolumeInPeriod.toLocaleString("pl-PL")} kg
              </div>
            </div>

            <div className="card">
              <div style={styles.kpiLabel}>Ćwiczenia w katalogu</div>
              <div style={styles.kpiValue}>{data.totalExercises}</div>
              <div style={styles.kpiMeta}>
                Aktywne pozycje w bazie globalnej
              </div>
            </div>
          </div>

          {/* Wykres liniowy na pełną szerokość */}
          <div className="card">
            <h3 style={styles.chartTitle}>
              Liczba zarejestrowanych sesji treningowych w czasie
            </h3>
            {data.workoutsInPeriod === 0 ? (
              <div style={styles.emptyChart}>
                Brak zarejestrowanych sesji treningowych w wybranym okresie.
              </div>
            ) : (
              <div style={{ height: "280px" }}>
                <Line
                  data={{
                    labels: data.sessionsOverTime.labels,
                    datasets: [
                      {
                        label: "Sesje treningowe",
                        data: data.sessionsOverTime.counts,
                        borderColor: "#1e3a8a",
                        backgroundColor: "rgba(30, 58, 138, 0.14)",
                        fill: true,
                        tension: 0.3,
                        pointRadius: 3,
                        pointHoverRadius: 6,
                      },
                    ],
                  }}
                  options={lineOptions}
                />
              </div>
            )}
          </div>

          {/* Dolny rząd: dwa wykresy obok siebie */}
          <div style={styles.bottomCharts}>
            <div className="card">
              <h3 style={styles.chartTitle}>
                Najpopularniejsze ćwiczenia (wg liczby serii)
              </h3>
              {data.topExercises.labels.length === 0 ? (
                <div style={styles.emptyChart}>
                  Brak zapisanych serii treningowych w wybranym okresie.
                </div>
              ) : (
                <div style={{ height: "280px" }}>
                  <Bar
                    data={{
                      labels: data.topExercises.labels,
                      datasets: [
                        {
                          label: "Liczba serii",
                          data: data.topExercises.counts,
                          backgroundColor: "#2563eb",
                          borderRadius: 6,
                        },
                      ],
                    }}
                    options={barOptions}
                  />
                </div>
              )}
            </div>

            <div className="card">
              <h3 style={styles.chartTitle}>
                Struktura katalogu ćwiczeń wg kategorii
              </h3>
              {data.totalExercises === 0 ? (
                <div style={styles.emptyChart}>
                  Brak ćwiczeń w katalogu globalnym.
                </div>
              ) : (
                <div style={{ height: "280px" }}>
                  <Doughnut
                    data={{
                      labels: data.exercisesByCategory.labels,
                      datasets: [
                        {
                          data: data.exercisesByCategory.counts,
                          backgroundColor: ["#1e3a8a", "#16a34a", "#d97706"],
                          borderWidth: 2,
                          borderColor: "#ffffff",
                        },
                      ],
                    }}
                    options={doughnutOptions}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  periodGroup: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
  },
  kpiGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
    gap: "16px",
  },
  kpiLabel: {
    fontSize: "13px",
    fontWeight: 600,
    color: "#64748b",
    marginBottom: "6px",
  },
  kpiValue: {
    fontSize: "28px",
    fontWeight: 700,
    color: "#0f172a",
    lineHeight: 1.2,
  },
  kpiMeta: {
    fontSize: "12px",
    color: "#64748b",
    marginTop: "6px",
  },
  chartTitle: {
    margin: "0 0 16px 0",
    fontSize: "16px",
    fontWeight: 600,
  },
  emptyChart: {
    height: "200px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#64748b",
    fontSize: "14px",
    backgroundColor: "#f8fafc",
    borderRadius: "8px",
    border: "1px dashed #cbd5e1",
  },
  bottomCharts: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
    gap: "20px",
  },
};
