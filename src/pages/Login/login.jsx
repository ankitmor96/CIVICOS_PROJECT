import { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import "./Login.css";

const Login = () => {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  // Custom Alert
  const [alert, setAlert] = useState({
    show: false,
    type: "",
    message: "",
  });

  const handleSubmit = async (e) => {
    e.preventDefault();

    setLoading(true);

    try {
      const response = await axios.post(
        "http://localhost:8000/api/v1/auth/login",
        {
          email: email.trim(),
          password: password,
        }
      );

      const data = response.data;

      // Save login information
      localStorage.setItem(
        "access_token",
        data.access_token
      );

      localStorage.setItem(
        "token_type",
        data.token_type
      );

      localStorage.setItem(
        "expires_in",
        data.expires_in
      );

      localStorage.setItem(
        "user",
        JSON.stringify(data.user)
      );

      localStorage.setItem(
        "isLoggedIn",
        "true"
      );

      setAlert({
        show: true,
        type: "success",
        message:
          "You have been securely authenticated.",
      });

    } catch (error) {
      console.error("Login Error:", error);

      let errorMessage =
        "Unable to connect to the server. Please try again.";

      if (error.response) {
        errorMessage =
          error.response.data?.detail ||
          "The email or password you entered is incorrect.";
      }

      setAlert({
        show: true,
        type: "error",
        message: errorMessage,
      });

    } finally {
      setLoading(false);
    }
  };

  const closeAlert = () => {
    const alertType = alert.type;

    setAlert({
      show: false,
      type: "",
      message: "",
    });

    if (alertType === "success") {
      navigate("/home");
    }
  };

  return (
    <div className="auth-page">

      <div className="auth-card">

        <h1>Welcome Back</h1>

        <p className="subtitle">
          Login to your account
        </p>

        <form onSubmit={handleSubmit}>

          {/* Email */}
          <div className="input-group">

            <label>Email</label>

            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) =>
                setEmail(e.target.value)
              }
              required
              disabled={loading}
            />

          </div>

          {/* Password */}
          <div className="input-group">

            <label>Password</label>

            <input
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) =>
                setPassword(e.target.value)
              }
              required
              disabled={loading}
            />

          </div>

          {/* Login Button */}
          <button
            className="auth-btn"
            type="submit"
            disabled={loading}
          >
            {loading
              ? "Authenticating..."
              : "Login"}
          </button>

        </form>

        {/* Register */}
        <p className="bottom-text">

          Don't have an account?

          <span
            onClick={() =>
              navigate("/register")
            }
          >
            Register
          </span>

        </p>

      </div>


      {/* =================================
          SECURITY ALERT
      ================================= */}

      {alert.show && (
        <div className="custom-alert-overlay">

          <div
            className={`custom-alert ${alert.type}`}
          >

            <div className="alert-icon">

              {alert.type === "success" && "🔐"}

              {alert.type === "error" && "🔒"}

              {alert.type === "account" && "👤"}

            </div>

            <div className="security-line">
              CIVIC GOVERNMENT PORTAL
            </div>

            <h2>

              {alert.type === "success" &&
                "Secure Login Successful"}

              {alert.type === "error" &&
                "Authentication Failed"}

              {alert.type === "account" &&
                "Account Not Found"}

            </h2>

            <p>
              {alert.message}
            </p>

            <button
              className="alert-btn"
              onClick={closeAlert}
            >
              {alert.type === "success"
                ? "Continue"
                : "Try Again"}
            </button>

          </div>

        </div>
      )}

    </div>
  );
};

export default Login;