import { Link } from "react-router-dom";

function OverlayPreview() {
  return (
    <main style={{ minHeight: "100vh", padding: "40px", background: "#07111f", color: "#fff" }}>
      <Link to="/">← Назад к турнирам</Link>

      <h1>Overlay Preview</h1>
      <p>Здесь позже будет плашка для трансляции.</p>

      <div
        style={{
          marginTop: "32px",
          maxWidth: "720px",
          padding: "24px",
          borderRadius: "20px",
          background: "rgba(255,255,255,0.08)",
          border: "1px solid rgba(255,255,255,0.16)",
        }}
      >
        <strong>Innopolis Falcons</strong>
        <span style={{ margin: "0 24px", fontSize: "32px" }}>2 : 1</span>
        <strong>KFU Wolves</strong>
        <p>45:00</p>
      </div>
    </main>
  );
}

export default OverlayPreview;