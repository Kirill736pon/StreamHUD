import { type FormEvent, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./Login.css";

type LocationState = {
  from?: {
    pathname: string;
  };
};

function Login() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const locationState = location.state as LocationState | null;
  const from = locationState?.from?.pathname || "/";

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setIsSubmitting(true);
    setErrorMessage("");

    const isLoginSuccessful = await login(username.trim(), password);

    setIsSubmitting(false);

    if (!isLoginSuccessful) {
      setErrorMessage("Неверный логин или пароль");
      return;
    }

    navigate(from, { replace: true });
  };

  return (
    <div className="login-page">
      <div className="login-decor login-decor-top" />
      <div className="login-decor login-decor-bottom" />

      <form className="login-card" onSubmit={handleSubmit}>
        <div className="login-ball" aria-label="Футбольный мяч">
          ⚽
        </div>

        <div className="login-header">
          <h1>STREAMHUD</h1>
          <p>Вход для администратора</p>
        </div>

        <label className="login-field">
          <span>Логин</span>
          <input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="Введите логин"
            autoComplete="username"
          />
        </label>

        <label className="login-field">
          <span>Пароль</span>
          <input
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Введите пароль"
            type="password"
            autoComplete="current-password"
          />
        </label>

        {errorMessage && <p className="login-error">{errorMessage}</p>}

        <button type="submit" className="login-submit" disabled={isSubmitting}>
          {isSubmitting ? "ВХОД..." : "ВОЙТИ"}
        </button>

        <button type="button" className="login-forgot">
          Забыли пароль?
        </button>

        <p className="login-demo-hint">Тестовый вход: admin / admin123</p>
      </form>
    </div>
  );
}

export default Login;