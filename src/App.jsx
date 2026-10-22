import { Routes, Route, Navigate } from "react-router-dom";

import Civicos from "./pages/civicos/civicos";
import Home from "./pages/Home/Home";
import Register from "./pages/Register/Register";
import Login from "./pages/Login/login";
import Dashboard from "./pages/Dashborad/Dashboard.jsx";
import GovernmentForm from "./pages/GovernmentForm/GovernmentForm.jsx";
import AdminReports from "./pages/AdminReports/AdminReports.jsx";
import ApiTest from "./components/ApiTest.jsx";
import AdminLogin from "./pages/AdminLogin/AdminLogin.jsx";
import CityForm from "./pages/CityForm/CityForm.jsx";
import AdminTenants from "./pages/AdminTenants/AdminTenants.jsx";

// Second Register
import SecondRegister from "./pages/SecondRegister/SecondRegister.jsx";

// Authority GIS Map
import AuthorityMap from "./pages/AuthorityMap/AuthorityMap.jsx";


const App = () => {
  return (
    <Routes>

      {/* Civicos Page */}
      <Route
        path="/civicos"
        element={<Civicos />}
      />


      {/* Authority GIS Map Page */}
      <Route
        path="/authority-map"
        element={<AuthorityMap />}
      />


      {/* Home Page */}
      <Route
        path="/home"
        element={<Home />}
      />


      {/* Register Page */}
      <Route
        path="/register"
        element={<Register />}
      />


      {/* Second Register Page */}
      <Route
        path="/second-register"
        element={<SecondRegister />}
      />


      {/* Login Page */}
      <Route
        path="/login"
        element={<Login />}
      />


      {/* Dashboard Page */}
      <Route
        path="/dashboard"
        element={<Dashboard />}
      />


      {/* Government Authority Form */}
      <Route
        path="/government-form"
        element={<GovernmentForm />}
      />

      {/* Admin Reports Page */}
      <Route
        path="/admin-reports"
        element={<AdminReports />}
      />

      {/* Admin Login Page */}
      <Route
        path="/admin-login"
        element={<AdminLogin />}
      />

      {/* Admin Tenants Page */}
      <Route
        path="/admin-tenants"
        element={<AdminTenants />}
      />

      {/* API Test Page */}
      <Route
        path="/api-test"
        element={<ApiTest />}
      />

      {/* City Form */}
      <Route
        path="/city-form"
        element={<CityForm />}
      />


      {/* Default Page */}
      <Route
        path="/"
        element={<Navigate to="/dashboard" replace />}
      />

    </Routes>
  );
};


export default App;