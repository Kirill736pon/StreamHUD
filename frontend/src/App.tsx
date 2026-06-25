import { Navigate, Route, Routes } from "react-router-dom";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import MatchList from "./pages/MatchList";
import MatchControl from "./pages/MatchControl";
import OverlayPreview from "./pages/OverlayPreview";
import TournamentOverlay from "./pages/TournamentOverlay";
import PlayerProfile from "./pages/PlayerProfile";
import ProtectedRoute from "./components/ProtectedRoute";

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      {/* Чистый HUD для OBS */}
      <Route path="/overlay/:matchId" element={<OverlayPreview />} />
      <Route
        path="/overlay/tournaments/:tournamentId/bracket"
        element={<TournamentOverlay mode="bracket" />}
      />
      <Route
        path="/overlay/tournaments/:tournamentId/schedule"
        element={<TournamentOverlay mode="schedule" />}
      />
      <Route
        path="/overlay/tournaments/:tournamentId/standings"
        element={<TournamentOverlay mode="standings" />}
      />

      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/tournaments/:tournamentId/matches" element={<MatchList />} />
        <Route
          path="/tournaments/:tournamentId/overlay/bracket"
          element={<TournamentOverlay mode="bracket" />}
        />
        <Route
          path="/tournaments/:tournamentId/overlay/schedule"
          element={<TournamentOverlay mode="schedule" />}
        />
        <Route
          path="/tournaments/:tournamentId/overlay/standings"
          element={<TournamentOverlay mode="standings" />}
        />
        <Route path="/match-control/:matchId" element={<MatchControl />} />
        <Route path="/overlay-preview/:matchId" element={<OverlayPreview />} />
        <Route
          path="/matches/:matchId/players/:playerId"
          element={<PlayerProfile />}
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
