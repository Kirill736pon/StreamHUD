import { Link } from "react-router-dom";

function MatchControl() {
  return (
    <main style={{ minHeight: "100vh", padding: "40px", background: "#07111f", color: "#fff" }}>
      <Link to="/">← Назад к турнирам</Link>

      <h1>Управление матчем</h1>
      <p>Здесь позже будет экран управления счётом, таймером и игроками.</p>

      <Link to="/overlay-preview">Открыть оверлей</Link>
    </main>
  );
}

export default MatchControl;