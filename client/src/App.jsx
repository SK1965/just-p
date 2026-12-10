import { useEffect, useState } from "react";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:8000";
const FLAVOURS = ["Meetha", "Khajur Imli", "Pudina", "Hing", "Lemon"];
const FLAVOUR_COLORS = {
  Meetha: "#f59e0b",
  "Khajur Imli": "#8b5cf6",
  Pudina: "#10b981",
  Hing: "#ec4899",
  Lemon: "#eab308",
};

const FLAVOUR_FIELDS = [
  { label: "Meetha", countKey: "meetha_count", statusKey: "meetha_status" },
  {
    label: "Khajur Imli",
    countKey: "khajur_imli_count",
    statusKey: "khajur_imli_status",
  },
  { label: "Pudina", countKey: "pudina_count", statusKey: "pudina_status" },
  { label: "Hing", countKey: "hing_count", statusKey: "hing_status" },
  { label: "Lemon", countKey: "lemon_count", statusKey: "lemon_status" },
];

const parseErrorDetail = async (res, fallback) => {
  try {
    const data = await res.json();
    if (typeof data?.detail === "string" && data.detail.trim()) {
      return data.detail;
    }
  } catch {
    // Ignore non-JSON error responses
  }
  return fallback;
};

const createInitialEntries = () =>
  Object.fromEntries(FLAVOURS.map((f) => [f, { count: "", liked: true }]));

export default function App() {
  const [entries, setEntries] = useState(createInitialEntries);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const statsRes = await fetch(`${API_BASE}/puris`);
      if (!statsRes.ok) {
        const msg = await parseErrorDetail(
          statsRes,
          "Unable to load data from backend.",
        );
        setStats(null);
        setError(msg);
        return;
      }
      setStats(await statsRes.json());
      setError("");
    } catch {
      setStats(null);
      setError(
        "Backend server is unreachable. Please check that the API is running.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/puris`)
      .then(async (statsRes) => {
        if (!active) return;
        if (!statsRes.ok) {
          const msg = await parseErrorDetail(
            statsRes,
            "Unable to load data from backend.",
          );
          if (!active) return;
          setStats(null);
          setError(msg);
          setLoading(false);
          return;
        }
        const statsData = await statsRes.json();
        if (!active) return;
        setStats(statsData);
        setError("");
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setStats(null);
        setError(
          "Backend server is unreachable. Please check that the API is running.",
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const updateEntry = (flavour, patch) => {
    setEntries((prev) => ({
      ...prev,
      [flavour]: { ...prev[flavour], ...patch },
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {};
    let totalCount = 0;

    for (const { label, countKey, statusKey } of FLAVOUR_FIELDS) {
      const count = Number(entries[label].count) || 0;
      totalCount += count;
      payload[countKey] = count;
      payload[statusKey] = count > 0 ? entries[label].liked : null;
    }

    if (totalCount === 0) {
      setStats(null);
      setError("Please enter at least 1 puri count before submitting.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/puris`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const msg = await parseErrorDetail(
          res,
          "Failed to save entry. Please check backend & database.",
        );
        setStats(null);
        setError(msg);
        return;
      }
      setEntries(createInitialEntries());
      await fetchData();
    } catch {
      setStats(null);
      setError("Backend server is unreachable. Could not save entry.");
    } finally {
      setSubmitting(false);
    }
  };

  const totalEntries = stats?.total_entries ?? 0;
  const maxPuris = Math.max(
    1,
    ...(stats?.flavour_stats?.map((item) => item.total_consumed) ?? [1]),
  );
  const maxVoteCount = Math.max(
    1,
    ...(stats?.flavour_stats?.flatMap((item) => [
      item.likes,
      item.dislikes,
    ]) ?? [1]),
  );
  const sizeBuckets = stats?.plate_size_distribution ?? [];
  const maxBucketCount = Math.max(1, ...sizeBuckets.map((b) => b.count));

  return (
    <div
      style={{
        width: "100%",
        maxWidth: "1340px",
        margin: "20px auto",
        fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
        padding: "0 20px 28px",
        boxSizing: "border-box",
        textAlign: "left",
        color: "#0f172a",
      }}
    >
      <h1
        style={{
          fontSize: "28px",
          fontWeight: "700",
          margin: "0 0 16px",
          textAlign: "center",
          color: "#0f172a",
          letterSpacing: "-0.3px",
        }}
      >
        how many panipuri&apos;s you had yesterday?
      </h1>

      {/* INPUT FORM */}
      <form
        onSubmit={handleSubmit}
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "14px",
          padding: "18px",
          background: "#ffffff",
          border: "1px solid #e2e8f0",
          borderRadius: "12px",
          boxShadow: "0 4px 14px rgba(15, 23, 42, 0.06)",
        }}
      >
        <div
          style={{
            width: "100%",
            display: "grid",
            gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
            gap: "14px",
          }}
        >
          {FLAVOURS.map((f) => {
            const entry = entries[f];
            const accent = FLAVOUR_COLORS[f] || "#3b82f6";
            return (
              <div
                key={f}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "10px",
                  padding: "14px 10px",
                  background: "#f8fafc",
                  borderRadius: "10px",
                  border: "1px solid #e2e8f0",
                  borderTop: `4px solid ${accent}`,
                }}
              >
                <label
                  htmlFor={`count-${f}`}
                  style={{
                    fontWeight: "700",
                    fontSize: "16px",
                    textAlign: "center",
                    whiteSpace: "nowrap",
                    color: "#0f172a",
                  }}
                >
                  {f}
                </label>

                <input
                  id={`count-${f}`}
                  type="number"
                  min="0"
                  max="100"
                  value={entry.count}
                  onChange={(e) => updateEntry(f, { count: e.target.value })}
                  placeholder="0"
                  style={{
                    width: "84px",
                    boxSizing: "border-box",
                    padding: "7px 8px",
                    textAlign: "center",
                    fontSize: "16px",
                    fontWeight: "600",
                    border: "1px solid #cbd5e1",
                    borderRadius: "6px",
                    background: "#ffffff",
                    color: "#0f172a",
                  }}
                />

                <div
                  style={{
                    display: "flex",
                    gap: "6px",
                    width: "100%",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => updateEntry(f, { liked: true })}
                    style={{
                      flex: 1,
                      padding: "6px 4px",
                      fontSize: "13px",
                      fontWeight: "600",
                      background: entry.liked ? "#16a34a" : "#ffffff",
                      color: entry.liked ? "#ffffff" : "#334155",
                      border: entry.liked
                        ? "1px solid #16a34a"
                        : "1px solid #cbd5e1",
                      borderRadius: "6px",
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    👍 Like
                  </button>
                  <button
                    type="button"
                    onClick={() => updateEntry(f, { liked: false })}
                    style={{
                      flex: 1,
                      padding: "6px 4px",
                      fontSize: "13px",
                      fontWeight: "600",
                      background: !entry.liked ? "#dc2626" : "#ffffff",
                      color: !entry.liked ? "#ffffff" : "#334155",
                      border: !entry.liked
                        ? "1px solid #dc2626"
                        : "1px solid #cbd5e1",
                      borderRadius: "6px",
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    👎 Dislike
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="submit"
          disabled={submitting}
          style={{
            padding: "9px 28px",
            background: submitting
              ? "#94a3b8"
              : "linear-gradient(135deg, #2563eb, #1d4ed8)",
            color: "#ffffff",
            border: "none",
            borderRadius: "8px",
            cursor: submitting ? "not-allowed" : "pointer",
            fontWeight: "700",
            fontSize: "15px",
            boxShadow: "0 2px 8px rgba(37, 99, 235, 0.25)",
          }}
        >
          {submitting ? "Submitting..." : "Submit"}
        </button>
      </form>

      {/* ERROR OR LOADING STATE (NO DASHBOARD GRAPHS SHOWN ON ERROR) */}
      {error && (
        <div
          role="alert"
          style={{
            marginTop: "20px",
            padding: "18px 20px",
            background: "#fef2f2",
            border: "1px solid #fecaca",
            borderRadius: "12px",
            color: "#991b1b",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <span style={{ fontSize: "15px", fontWeight: "600" }}>
            ⚠️ {error}
          </span>
          <button
            type="button"
            onClick={fetchData}
            style={{
              padding: "7px 16px",
              background: "#dc2626",
              color: "#ffffff",
              border: "none",
              borderRadius: "6px",
              cursor: "pointer",
              fontWeight: "600",
              fontSize: "13px",
            }}
          >
            Retry
          </button>
        </div>
      )}

      {!error && loading && (
        <div
          style={{
            marginTop: "20px",
            padding: "20px",
            textAlign: "center",
            color: "#475569",
            fontSize: "15px",
            fontWeight: "600",
          }}
        >
          Loading dashboard...
        </div>
      )}

      {/* UNIVERSAL STATS & SUB-GRAPHS */}
      {!error && stats && (
        <div style={{ marginTop: "20px" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "10px",
            }}
          >
            <h3 style={{ margin: 0, fontSize: "18px", color: "#0f172a" }}>
              Overview
            </h3>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
              gap: "12px",
              marginBottom: "18px",
            }}
          >
            <div
              style={{
                padding: "14px",
                background: "#eef2ff",
                border: "1px solid #c7d2fe",
                borderRadius: "10px",
                textAlign: "center",
                color: "#1e1b4b",
              }}
            >
              <div style={{ fontSize: "14px", fontWeight: "600" }}>
                Total Entries
              </div>
              <div
                style={{
                  fontSize: "26px",
                  fontWeight: "800",
                  marginTop: "2px",
                }}
              >
                {totalEntries}
              </div>
            </div>
            <div
              style={{
                padding: "14px",
                background: "#fef3c7",
                border: "1px solid #fde68a",
                borderRadius: "10px",
                textAlign: "center",
                color: "#78350f",
              }}
            >
              <div style={{ fontSize: "14px", fontWeight: "600" }}>
                Total Puris
              </div>
              <div
                style={{
                  fontSize: "26px",
                  fontWeight: "800",
                  marginTop: "2px",
                }}
              >
                {stats.total_puris}
              </div>
            </div>
            <div
              style={{
                padding: "14px",
                background: "#dcfce7",
                border: "1px solid #bbf7d0",
                borderRadius: "10px",
                textAlign: "center",
                color: "#14532d",
              }}
            >
              <div style={{ fontSize: "14px", fontWeight: "600" }}>
                Highest Consumed
              </div>
              <div
                style={{
                  fontSize: "19px",
                  fontWeight: "800",
                  marginTop: "4px",
                }}
              >
                {stats.highest_consumed
                  ? `${stats.highest_consumed.flavour} (${stats.highest_consumed.total_consumed})`
                  : "-"}
              </div>
            </div>
            <div
              style={{
                padding: "14px",
                background: "#fee2e2",
                border: "1px solid #fecaca",
                borderRadius: "10px",
                textAlign: "center",
                color: "#7f1d1d",
              }}
            >
              <div style={{ fontSize: "14px", fontWeight: "600" }}>
                Lowest Consumed
              </div>
              <div
                style={{
                  fontSize: "19px",
                  fontWeight: "800",
                  marginTop: "4px",
                }}
              >
                {stats.lowest_consumed
                  ? `${stats.lowest_consumed.flavour} (${stats.lowest_consumed.total_consumed})`
                  : "-"}
              </div>
            </div>
          </div>

          {/* 3 GRAPHS IN ONE WIDE LAPTOP-FRIENDLY ROW */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
              gap: "16px",
              marginBottom: "20px",
            }}
          >
            {/* GRAPH 1: HISTOGRAM OF EACH PANIPURI FLAVOUR */}
            <div
              style={{
                padding: "16px",
                background: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "12px",
                boxShadow: "0 2px 10px rgba(15, 23, 42, 0.05)",
                color: "#0f172a",
              }}
            >
              <h3
                style={{
                  margin: "0 0 12px",
                  fontSize: "16px",
                  fontWeight: "700",
                }}
              >
                Puris Histogram by Flavour
              </h3>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
                  gap: "8px",
                  alignItems: "end",
                  height: "185px",
                  padding: "8px 4px 0",
                  borderBottom: "2px solid #cbd5e1",
                  backgroundImage:
                    "repeating-linear-gradient(to top, transparent, transparent 44px, #f1f5f9 44px, #f1f5f9 45px)",
                }}
              >
                {stats.flavour_stats.map((item) => {
                  const barPx =
                    item.total_consumed > 0
                      ? Math.max(
                          12,
                          Math.round((item.total_consumed / maxPuris) * 150),
                        )
                      : 0;
                  return (
                    <div
                      key={item.flavour}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "flex-end",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "13px",
                          fontWeight: "700",
                          marginBottom: "4px",
                        }}
                      >
                        {item.total_consumed}
                      </span>
                      <div
                        title={`${item.flavour}: ${item.total_consumed} puris`}
                        style={{
                          width: "42px",
                          maxWidth: "82%",
                          height: `${barPx}px`,
                          background: FLAVOUR_COLORS[item.flavour] || "#3b82f6",
                          borderRadius: "6px 6px 0 0",
                          boxShadow: "0 2px 4px rgba(0, 0, 0, 0.08)",
                        }}
                      />
                    </div>
                  );
                })}
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
                  gap: "8px",
                  marginTop: "8px",
                  textAlign: "center",
                  fontSize: "12px",
                }}
              >
                {stats.flavour_stats.map((item) => (
                  <div key={item.flavour}>
                    <div style={{ fontWeight: "700" }}>{item.flavour}</div>
                    <div style={{ color: "#64748b", fontSize: "11px" }}>
                      {item.entries ?? 0} entries
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* GRAPH 2: LIKES VS DISLIKES HISTOGRAM */}
            <div
              style={{
                padding: "16px",
                background: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "12px",
                boxShadow: "0 2px 10px rgba(15, 23, 42, 0.05)",
                color: "#0f172a",
              }}
            >
              <h3
                style={{
                  margin: "0 0 12px",
                  fontSize: "16px",
                  fontWeight: "700",
                }}
              >
                Likes vs Dislikes by Flavour
              </h3>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
                  gap: "8px",
                  alignItems: "end",
                  height: "185px",
                  padding: "8px 4px 0",
                  borderBottom: "2px solid #cbd5e1",
                  backgroundImage:
                    "repeating-linear-gradient(to top, transparent, transparent 44px, #f1f5f9 44px, #f1f5f9 45px)",
                }}
              >
                {stats.flavour_stats.map((item) => {
                  const likePx =
                    item.likes > 0
                      ? Math.max(
                          12,
                          Math.round((item.likes / maxVoteCount) * 150),
                        )
                      : 0;
                  const dislikePx =
                    item.dislikes > 0
                      ? Math.max(
                          12,
                          Math.round((item.dislikes / maxVoteCount) * 150),
                        )
                      : 0;
                  return (
                    <div
                      key={item.flavour}
                      style={{
                        display: "flex",
                        alignItems: "flex-end",
                        justifyContent: "center",
                        gap: "4px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                        }}
                      >
                        <span
                          style={{
                            fontSize: "12px",
                            fontWeight: "700",
                            marginBottom: "3px",
                          }}
                        >
                          {item.likes}
                        </span>
                        <div
                          style={{
                            width: "18px",
                            height: `${likePx}px`,
                            background: "#22c55e",
                            borderRadius: "4px 4px 0 0",
                          }}
                        />
                      </div>
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                        }}
                      >
                        <span
                          style={{
                            fontSize: "12px",
                            fontWeight: "700",
                            marginBottom: "3px",
                          }}
                        >
                          {item.dislikes}
                        </span>
                        <div
                          style={{
                            width: "18px",
                            height: `${dislikePx}px`,
                            background: "#ef4444",
                            borderRadius: "4px 4px 0 0",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
                  gap: "8px",
                  marginTop: "8px",
                  textAlign: "center",
                  fontSize: "12px",
                  fontWeight: "700",
                }}
              >
                {stats.flavour_stats.map((item) => (
                  <div key={item.flavour}>{item.flavour}</div>
                ))}
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  gap: "16px",
                  marginTop: "8px",
                  fontSize: "12px",
                  color: "#475569",
                  fontWeight: "600",
                }}
              >
                <span>🟩 Like</span>
                <span>🟥 Dislike</span>
              </div>
            </div>

            {/* GRAPH 3: PLATE SIZE DISTRIBUTION HISTOGRAM */}
            <div
              style={{
                padding: "16px",
                background: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "12px",
                boxShadow: "0 2px 10px rgba(15, 23, 42, 0.05)",
                color: "#0f172a",
              }}
            >
              <h3
                style={{
                  margin: "0 0 12px",
                  fontSize: "16px",
                  fontWeight: "700",
                }}
              >
                Plate Size Histogram (Puris / Entry)
              </h3>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                  gap: "10px",
                  alignItems: "end",
                  height: "185px",
                  padding: "8px 4px 0",
                  borderBottom: "2px solid #cbd5e1",
                  backgroundImage:
                    "repeating-linear-gradient(to top, transparent, transparent 44px, #f1f5f9 44px, #f1f5f9 45px)",
                }}
              >
                {sizeBuckets.map((bucket) => {
                  const barPx =
                    bucket.count > 0
                      ? Math.max(
                          12,
                          Math.round((bucket.count / maxBucketCount) * 150),
                        )
                      : 0;
                  return (
                    <div
                      key={bucket.label}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "flex-end",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "13px",
                          fontWeight: "700",
                          marginBottom: "4px",
                        }}
                      >
                        {bucket.count}
                      </span>
                      <div
                        style={{
                          width: "42px",
                          maxWidth: "82%",
                          height: `${barPx}px`,
                          background: "#3b82f6",
                          borderRadius: "6px 6px 0 0",
                          boxShadow: "0 2px 4px rgba(0, 0, 0, 0.08)",
                        }}
                      />
                    </div>
                  );
                })}
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                  gap: "10px",
                  marginTop: "8px",
                  textAlign: "center",
                  fontSize: "12px",
                  fontWeight: "700",
                }}
              >
                {sizeBuckets.map((bucket) => (
                  <div key={bucket.label}>{bucket.label} puris</div>
                ))}
              </div>
              <div
                style={{
                  textAlign: "center",
                  marginTop: "8px",
                  fontSize: "12px",
                  color: "#475569",
                  fontWeight: "500",
                }}
              >
                Number of entries per plate size
              </div>
            </div>
          </div>

          <h3
            style={{ margin: "0 0 10px", fontSize: "17px", color: "#0f172a" }}
          >
            Flavour Breakdown
          </h3>
          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "10px",
              overflow: "hidden",
              boxShadow: "0 2px 8px rgba(15, 23, 42, 0.04)",
            }}
          >
            <table
              width="100%"
              cellPadding="10"
              style={{
                borderCollapse: "collapse",
                textAlign: "left",
                fontSize: "14px",
                color: "#0f172a",
              }}
            >
              <thead>
                <tr
                  style={{
                    background: "#f1f5f9",
                    borderBottom: "1px solid #e2e8f0",
                  }}
                >
                  <th>Flavour</th>
                  <th>Total Consumed</th>
                  <th>👍 Likes</th>
                  <th>👎 Dislikes</th>
                </tr>
              </thead>
              <tbody>
                {stats.flavour_stats.map((item) => (
                  <tr
                    key={item.flavour}
                    style={{ borderBottom: "1px solid #f1f5f9" }}
                  >
                    <td>
                      <strong>{item.flavour}</strong>
                    </td>
                    <td>{item.total_consumed}</td>
                    <td>{item.likes}</td>
                    <td>{item.dislikes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
