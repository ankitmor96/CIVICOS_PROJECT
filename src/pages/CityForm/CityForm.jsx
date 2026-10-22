import { useState } from "react";
import axios from "axios";

import {
  Building2,
  MapPin,
  Globe,
  Hash,
  CheckCircle,
  AlertCircle,
  X,
} from "lucide-react";

import "./CityForm.css";

const API_URL = "http://localhost:8000/api/v1/cities";

const CityForm = () => {
  const [formData, setFormData] = useState({
    city: "",
    state: "",
    country: "",
    osmId: "",
    status: "active",
  });

  const [alert, setAlert] = useState({
    type: "",
    message: "",
  });

  const [loading, setLoading] = useState(false);

  // ==============================
  // HANDLE INPUT CHANGE
  // ==============================

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    setAlert({
      type: "",
      message: "",
    });
  };

  // ==============================
  // SUBMIT CITY
  // ==============================

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Frontend validation
    if (
      !formData.city.trim() ||
      !formData.state.trim() ||
      !formData.country.trim() ||
      !formData.osmId.trim()
    ) {
      setAlert({
        type: "error",
        message: "Please fill all required fields.",
      });

      return;
    }

    try {
      setLoading(true);

      // ==============================
      // POST API
      // ==============================

      const response = await axios.post(API_URL, {
        name: formData.city.trim(),
        state: formData.state.trim(),
        country: formData.country.trim(),
        osm_id: formData.osmId.trim(),
        is_active: formData.status === "active",
      });

      console.log("City API Response:", response.data);

      // ==============================
      // SUCCESS
      // ==============================

      setAlert({
        type: "success",
        message: "City information saved successfully.",
      });

      // Clear form
      setFormData({
        city: "",
        state: "",
        country: "",
        osmId: "",
        status: "active",
      });
    } catch (error) {
      console.error("City API Error:", error);

      console.log(
        "Backend Error:",
        error.response?.data
      );

      let errorMessage =
        "Unable to save city. Please try again.";

      // FastAPI validation error
      if (Array.isArray(error.response?.data?.detail)) {
        errorMessage = error.response.data.detail
          .map((item) => item.msg)
          .join(", ");
      }

      // FastAPI string error
      else if (
        typeof error.response?.data?.detail === "string"
      ) {
        errorMessage = error.response.data.detail;
      }

      setAlert({
        type: "error",
        message: errorMessage,
      });
    } finally {
      setLoading(false);
    }
  };

  // ==============================
  // CLOSE ALERT
  // ==============================

  const closeAlert = () => {
    setAlert({
      type: "",
      message: "",
    });
  };

  return (
    <div className="city-form-page">

      {/* ================= HEADER ================= */}

      <header className="city-header">

        <div className="city-header-left">

          <div className="city-emblem">
            <img
              src="/assets/government-emblem.png"
              alt="Government of Gujarat Emblem"
            />
          </div>

          <div>
            <h1>Government of Gujarat</h1>

            <p>
              Civicos Digital Services Portal
            </p>
          </div>

        </div>

        <div className="city-brand">

          <strong>CIVICOS</strong>

          <span>
            Digital Governance
          </span>

        </div>

      </header>


      {/* ================= CENTER ALERT ================= */}

      {alert.message && (
        <div
          className={`city-alert ${alert.type}`}
        >

          <div className="city-alert-icon">

            {alert.type === "success" ? (
              <CheckCircle size={24} />
            ) : (
              <AlertCircle size={24} />
            )}

          </div>


          <div className="city-alert-content">

            <strong>
              {alert.type === "success"
                ? "Success"
                : "Error"}
            </strong>

            <span>
              {alert.message}
            </span>

          </div>


          <button
            type="button"
            className="city-alert-close"
            onClick={closeAlert}
          >
            <X size={18} />
          </button>

        </div>
      )}


      {/* ================= MAIN ================= */}

      <main className="city-main">

        <div className="city-card">

          {/* ================= TITLE ================= */}

          <div className="city-title">

            <div className="city-title-icon">
              <Building2 size={27} />
            </div>

            <div>

              <h2>
                City Information
              </h2>

              <p>
                Enter the city details for government
                administration.
              </p>

            </div>

          </div>


          {/* ================= FORM ================= */}

          <form onSubmit={handleSubmit}>

            <div className="city-grid">

              {/* CITY */}

              <div className="city-field">

                <label htmlFor="city">
                  City <span>*</span>
                </label>

                <div className="city-input">

                  <MapPin size={18} />

                  <input
                    id="city"
                    type="text"
                    name="city"
                    placeholder="Enter city name"
                    value={formData.city}
                    onChange={handleChange}
                    disabled={loading}
                  />

                </div>

              </div>


              {/* STATE */}

              <div className="city-field">

                <label htmlFor="state">
                  State <span>*</span>
                </label>

                <div className="city-input">

                  <MapPin size={18} />

                  <input
                    id="state"
                    type="text"
                    name="state"
                    placeholder="Enter state name"
                    value={formData.state}
                    onChange={handleChange}
                    disabled={loading}
                  />

                </div>

              </div>


              {/* COUNTRY */}

              <div className="city-field">

                <label htmlFor="country">
                  Country <span>*</span>
                </label>

                <div className="city-input">

                  <Globe size={18} />

                  <input
                    id="country"
                    type="text"
                    name="country"
                    placeholder="Enter country name"
                    value={formData.country}
                    onChange={handleChange}
                    disabled={loading}
                  />

                </div>

              </div>


              {/* OSM ID */}

              <div className="city-field">

                <label htmlFor="osmId">
                  OSM ID <span>*</span>
                </label>

                <div className="city-input">

                  <Hash size={18} />

                  <input
                    id="osmId"
                    type="text"
                    name="osmId"
                    placeholder="Enter OSM ID"
                    value={formData.osmId}
                    onChange={handleChange}
                    disabled={loading}
                  />

                </div>

              </div>

            </div>


            {/* ================= STATUS ================= */}

            <div className="status-section">

              <label className="status-label">
                Status
              </label>

              <div className="status-options">

                <label className="radio-option">

                  <input
                    type="radio"
                    name="status"
                    value="active"
                    checked={
                      formData.status === "active"
                    }
                    onChange={handleChange}
                    disabled={loading}
                  />

                  <span className="radio-custom"></span>

                  <span>
                    Active
                  </span>

                </label>


                <label className="radio-option">

                  <input
                    type="radio"
                    name="status"
                    value="inactive"
                    checked={
                      formData.status === "inactive"
                    }
                    onChange={handleChange}
                    disabled={loading}
                  />

                  <span className="radio-custom"></span>

                  <span>
                    Inactive
                  </span>

                </label>

              </div>

            </div>


            {/* ================= BUTTON ================= */}

            <div className="city-actions">

              <button
                type="submit"
                className="city-submit"
                disabled={loading}
              >

                <CheckCircle size={18} />

                {loading
                  ? "Saving..."
                  : "Save City"}

              </button>

            </div>

          </form>

        </div>

      </main>


      {/* ================= FOOTER ================= */}

      <footer className="city-footer">

        <span>
          © 2026 Government of Gujarat.
          All Rights Reserved.
        </span>

        <div>

          <span>
            Privacy Policy
          </span>

          <span>
            Terms of Use
          </span>

          <span>
            Help &amp; Support
          </span>

        </div>

      </footer>

    </div>
  );
};

export default CityForm;