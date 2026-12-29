import { useState } from "react";
import { createPortal } from "react-dom";
import { Navigate, useNavigate } from "react-router-dom";
import { PiEyeBold, PiEyeSlashBold } from "react-icons/pi";
import { useAuth } from "../context/AuthContext";
import { login, register, getMe } from "../services/api";
import PlanetMark from "../components/ui/PlanetMark";
import Planetarium from "../components/planetarium/Planetarium";
import "./login.css";

const errorText = (err, isRegister) => {
  const status = err?.response?.status;
  const detail = err?.response?.data?.detail;
  if (!err?.response) return "The server isn't answering. Check that it's running and try again.";
  if (status === 401) return "Wrong username or password.";
  if (status === 422) return Array.isArray(detail) ? detail[0]?.msg?.replace(/^Value error, /, "") : "Fill in both fields.";
  if (status === 429) return "Too many attempts. Wait a minute and try again.";
  if (status === 400) return typeof detail === "string" ? detail : `Couldn't ${isRegister ? "create the account" : "sign in"}.`;
  return "Something went wrong on the server. Try again.";
};

const LoginPage = () => {
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible]   = useState(false);
  const [error, setError]       = useState("");
  const [loading, setLoading]   = useState(false);
  const { token, login: authLogin } = useAuth();
  const navigate = useNavigate();

  if (token) return <Navigate to="/" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (isRegister) await register(username, password);
      const data = await login(username, password);
      const userInfo = await getMe(data.access_token);
      authLogin(data.access_token, userInfo);
      navigate("/");
    } catch (err) {
      setError(errorText(err, isRegister));
      setLoading(false);
    }
  };

  const switchTo = (next) => { setIsRegister(next); setError(""); };

  return createPortal(
    <div className="login">
      <div className="login-scene"><Planetarium sunLabel="You" /></div>
      <main className="login-card">
        <div className="login-brand"><PlanetMark size={40} /><h1>Web Diary</h1></div>
        <p className="login-lead">Everything you've played, read and watched, kept in one place.</p>

        <div className="login-switch" role="group" aria-label="Account">
          <button type="button" aria-pressed={!isRegister} onClick={() => switchTo(false)}>Sign in</button>
          <button type="button" aria-pressed={isRegister} onClick={() => switchTo(true)}>Create account</button>
        </div>

        <form onSubmit={handleSubmit}>
          <label className="ui-field">
            <span>Username</span>
            <input className="ui-input" name="username" autoComplete="username" value={username} required
              onChange={(e) => setUsername(e.target.value)} />
          </label>
          <label className="ui-field">
            <span>Password</span>
            <span className="login-pass">
              <input className="ui-input" name="password" type={visible ? "text" : "password"} value={password} required
                minLength={isRegister ? 4 : undefined} autoComplete={isRegister ? "new-password" : "current-password"}
                onChange={(e) => setPassword(e.target.value)} />
              <button type="button" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible((v) => !v)}>
                {visible ? <PiEyeSlashBold /> : <PiEyeBold />}
              </button>
            </span>
            {isRegister && <small>At least 4 characters.</small>}
          </label>
          {error && <p className="ui-error" role="alert">{error}</p>}
          <button type="submit" className="ui-btn is-primary" disabled={loading}>
            {loading ? "One moment" : isRegister ? "Create account" : "Sign in"}
          </button>
        </form>
      </main>
    </div>,
    document.body,
  );
};

export default LoginPage;
