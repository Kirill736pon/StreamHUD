import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getOverlayRequest, type OverlayData } from "../api/client";

function formatTimer(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(
    2,
    "0"
  )}`;
}

function OverlayPreview() {
  const { matchId } = useParams();
  const apiMatchId = matchId || "match-1";

  const [overlayData, setOverlayData] = useState<OverlayData | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let isCancelled = false;

    async function loadOverlay() {
      try {
        const data = await getOverlayRequest(apiMatchId);

        if (!isCancelled) {
          setOverlayData(data);
          setErrorMessage("");
        }
      } catch {
        if (!isCancelled) {
          setErrorMessage(
            "Не удалось загрузить overlay с backend. Проверь, что backend запущен."
          );
        }
      }
    }

    loadOverlay();

    const intervalId = window.setInterval(loadOverlay, 2000);

    return () => {
      isCancelled = true;
      window.clearInterval(intervalId);
    };
  }, [apiMatchId]);

  const match = overlayData?.match;
  const firstPlayer = overlayData?.player_stats[0];

  return (
    <main
      style={{
        minHeight: "100vh",
        padding: "40px",
        background:
          "radial-gradient(circle at top left, rgba(0, 209, 255, 0.14), transparent 32%), radial-gradient(circle at bottom right, rgba(255, 120, 40, 0.1), transparent 34%), linear-gradient(135deg, #020814 0%, #041225 45%, #081626 72%, #15111c 100%)",
        color: "#fff",
      }}
    >
      <Link to={`/match-control/${apiMatchId}`}>← Назад к матчу</Link>

      <h1>Overlay Preview</h1>
      <p>Предпросмотр плашки для трансляции.</p>

      {errorMessage && (
        <p style={{ color: "#ff9b44", fontWeight: 800 }}>{errorMessage}</p>
      )}

      <section
        style={{
          marginTop: "32px",
          maxWidth: "920px",
          padding: "32px",
          borderRadius: "24px",
          background: "rgba(7, 17, 31, 0.82)",
          border: "1px solid rgba(0, 220, 255, 0.28)",
          boxShadow: "0 24px 54px rgba(0, 0, 0, 0.32)",
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr auto 1fr",
            alignItems: "center",
            gap: "24px",
          }}
        >
          <strong style={{ color: "#16d8ff", fontSize: "26px" }}>
            {match?.home_team || "Innopolis Falcons"}
          </strong>

          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: "58px", fontWeight: 950 }}>
              {match ? `${match.home_score} : ${match.away_score}` : "0 : 0"}
            </div>

            <div style={{ color: "rgba(255,255,255,0.66)", fontWeight: 800 }}>
              {match ? formatTimer(match.timer_seconds) : "45:00"}
            </div>
          </div>

          <strong
            style={{
              color: "#ff8725",
              fontSize: "26px",
              textAlign: "right",
            }}
          >
            {match?.away_team || "KFU Wolves"}
          </strong>
        </div>
      </section>

      <section
        style={{
          marginTop: "24px",
          maxWidth: "520px",
          padding: "24px",
          borderRadius: "22px",
          background: "rgba(255, 255, 255, 0.06)",
          border: "1px solid rgba(255, 255, 255, 0.1)",
        }}
      >
        <p
          style={{
            margin: "0 0 10px",
            color: "rgba(255,255,255,0.56)",
            textTransform: "uppercase",
            letterSpacing: "1px",
            fontSize: "12px",
            fontWeight: 900,
          }}
        >
          Player stats
        </p>

        <h2 style={{ margin: "0 0 10px" }}>
          {firstPlayer?.player_name || "Алексей Морозов"}
        </h2>

        <p style={{ margin: 0, color: "rgba(255,255,255,0.72)" }}>
          Goals: {firstPlayer?.goals ?? 1} | Assists:{" "}
          {firstPlayer?.assists ?? 2} | Shots: {firstPlayer?.shots ?? 4}
        </p>
      </section>
    </main>
  );
}

export default OverlayPreview;