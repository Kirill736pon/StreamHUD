import { Route, Routes } from "react-router-dom";
import Login from "./pages/Login";
import ProtectedRoute from "./components/ProtectedRoute";
import { useAuth } from "./context/AuthContext";

function AdminHome() {
  const { username, logout } = useAuth();

  return (
    <div>
      <h1>StreamHUD Admin Panel</h1>
      <p>Вы вошли как: {username}</p>
      <button type="button" onClick={logout}>
        Выйти
      </button>
    </div>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<AdminHome />} />
      </Route>
    </Routes>
  );
}

export default App;