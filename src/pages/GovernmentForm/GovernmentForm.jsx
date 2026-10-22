import { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "./GovernmentForm.css";

const GovernmentForm = () => {
    const navigate = useNavigate();

    // =================================
    // Form State
    // =================================

    const [formData, setFormData] = useState({
        name: "",
        code: "",
        city: "",
        type: "",
        status: "pending",
    });

    // =================================
    // City State
    // =================================

    const [cities, setCities] = useState([]);
    const [citySearch, setCitySearch] = useState("");
    const [selectedCity, setSelectedCity] = useState(null);
    const [cityLoading, setCityLoading] = useState(false);
    const [showCitySuggestions, setShowCitySuggestions] =
        useState(false);

    // =================================
    // Error State
    // =================================

    const [errors, setErrors] = useState({});

    // =================================
    // Alert State
    // =================================

    const [showAlert, setShowAlert] = useState(false);

    // =================================
    // Loading State
    // =================================

    const [loading, setLoading] = useState(false);
    const [apiError, setApiError] = useState("");

    // =================================
    // GET ALL CITIES API
    // =================================

    useEffect(() => {
        const fetchCities = async () => {
            try {
                setCityLoading(true);
                setApiError("");

                const response = await axios.get(
                    "http://localhost:8000/api/v1/cities"
                );

                console.log(
                    "GET Cities API Response:",
                    response.data
                );

                let cityData = [];

                if (Array.isArray(response.data)) {
                    cityData = response.data;
                } else if (
                    Array.isArray(response.data?.cities)
                ) {
                    cityData = response.data.cities;
                } else if (
                    Array.isArray(response.data?.data)
                ) {
                    cityData = response.data.data;
                }

                console.log(
                    "Cities Array:",
                    cityData
                );

                setCities(cityData);
            } catch (error) {
                console.error(
                    "GET Cities API Error:",
                    error
                );

                setCities([]);

                setApiError(
                    "Unable to load cities. Please try again."
                );
            } finally {
                setCityLoading(false);
            }
        };

        fetchCities();
    }, []);

    // =================================
    // FILTER CITY SUGGESTIONS
    // =================================

    const filteredCities = cities.filter((city) =>
        city?.name
            ?.toLowerCase()
            .includes(citySearch.toLowerCase())
    );

    // =================================
    // Handle Normal Input Change
    // =================================

    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));

        setErrors((prev) => ({
            ...prev,
            [name]: "",
        }));

        setApiError("");
    };

    // =================================
    // Handle City Change
    // =================================

    const handleCityChange = (e) => {
        const value = e.target.value;

        setCitySearch(value);

        // User is searching again
        setSelectedCity(null);

        setFormData((prev) => ({
            ...prev,
            city: "",
        }));

        setShowCitySuggestions(true);

        setErrors((prev) => ({
            ...prev,
            city: "",
        }));

        setApiError("");
    };

    // =================================
    // Handle City Focus
    // =================================

    const handleCityFocus = () => {
        setShowCitySuggestions(true);
    };

    // =================================
    // Select City
    // =================================

    const handleCitySelect = (city) => {
        console.log(
            "========== SELECTED CITY =========="
        );

        console.log(
            "Selected City Object:",
            city
        );

        console.log(
            "CITY ID:",
            city?.id
        );

        console.log(
            "CITY NAME:",
            city?.name
        );

        console.log(
            "==================================="
        );

        // City API uses city.id
        const cityId = city?.id;

        // Check valid city ID
        if (!cityId) {
            console.error(
                "City ID not found:",
                city
            );

            setApiError(
                "Selected city does not have a valid ID."
            );

            return;
        }

        // Store selected city
        setSelectedCity({
            ...city,
            id: cityId,
        });

        // Show city name in input
        setCitySearch(city.name);

        // Keep city name for UI
        setFormData((prev) => ({
            ...prev,
            city: city.name,
        }));

        setShowCitySuggestions(false);

        setErrors((prev) => ({
            ...prev,
            city: "",
        }));

        setApiError("");
    };

    // =================================
    // Form Validation
    // =================================

    const validateForm = () => {
        const newErrors = {};

        // Name
        if (!formData.name.trim()) {
            newErrors.name =
                "Name is required.";
        } else if (
            /\d/.test(formData.name)
        ) {
            newErrors.name =
                "Name must not contain numbers.";
        }

        // Code
        if (!formData.code.trim()) {
            newErrors.code =
                "Code is required.";
        }

        // City
        if (!selectedCity?.id) {
            newErrors.city =
                "Please select a city.";
        }

        // Type
        const validTypes = [
            "Individual",
            "Government Agency",
            "Municipality",
        ];

        if (!formData.type) {
            newErrors.type =
                "Please select a type.";
        } else if (
            !validTypes.includes(
                formData.type
            )
        ) {
            newErrors.type =
                "Please select a valid type.";
        }

        // Status
        const validStatuses = [
            "pending",
            "active",
            "deactive",
        ];

        if (!formData.status) {
            newErrors.status =
                "Please select a status.";
        } else if (
            !validStatuses.includes(
                formData.status
            )
        ) {
            newErrors.status =
                "Please select a valid status.";
        }

        setErrors(newErrors);

        return (
            Object.keys(newErrors).length === 0
        );
    };

    // =================================
    // Submit Form
    // =================================

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!validateForm()) {
            return;
        }

        // =================================
        // Get Selected City ID
        // =================================

        const cityId =
            selectedCity?.id;

        console.log(
            "========== CITY DEBUG =========="
        );

        console.log(
            "Selected City:",
            selectedCity
        );

        console.log(
            "City Name:",
            selectedCity?.name
        );

        console.log(
            "City ID:",
            cityId
        );

        console.log(
            "================================"
        );

        // =================================
        // Validate City ID
        // =================================

        if (!cityId) {
            setApiError(
                "Please select a valid city."
            );

            return;
        }

        setLoading(true);
        setApiError("");

        // =================================
        // Convert Type
        // =================================

        let backendType = "";

        if (
            formData.type ===
            "Individual"
        ) {
            backendType = "individual";
        } else if (
            formData.type ===
            "Government Agency"
        ) {
            backendType =
                "government_agency";
        } else if (
            formData.type ===
            "Municipality"
        ) {
            backendType =
                "municipality";
        }

        // =================================
        // API Request Data
        // =================================

        const requestData = {
            name: formData.name.trim(),

            code: formData.code.trim(),

            // Send City ID
            city_id: cityId,

            type: backendType,

            status: formData.status,
        };

        // =================================
        // FINAL REQUEST DEBUG
        // =================================

        console.log(
            "========== FINAL REQUEST DATA =========="
        );

        console.log(
            requestData
        );

        console.log(
            "City ID being sent:",
            requestData.city_id
        );

        console.log(
            "City ID Type:",
            typeof requestData.city_id
        );

        console.log(
            "========================================="
        );

        // =================================
        // POST API
        // =================================

        try {
            const response =
                await axios.post(
                    "http://localhost:8000/api/v1/tenants/register",
                    requestData
                );

            console.log(
                "Government Authority Registered:",
                response.data
            );

            // =================================
            // Save Tenant ID
            // =================================

            if (response.data?.id) {
                localStorage.setItem(
                    "tenant_id",
                    response.data.id
                );
            }

            // =================================
            // Show Success Alert
            // =================================

            setShowAlert(true);

            // =================================
            // Clear Form
            // =================================

            setFormData({
                name: "",
                code: "",
                city: "",
                type: "",
                status: "pending",
            });

            setCitySearch("");

            setSelectedCity(null);

            setShowCitySuggestions(false);

            setErrors({});
        } catch (error) {
            console.error(
                "API Error:",
                error
            );

            console.error(
                "API Response:",
                error.response?.data
            );

            console.error(
                "API Status:",
                error.response?.status
            );

            let message =
                "Something went wrong.";

            // =================================
            // FastAPI Detail Error
            // =================================

            if (
                error.response?.data
                    ?.detail
            ) {
                const detail =
                    error.response.data
                        .detail;

                if (
                    Array.isArray(detail)
                ) {
                    message =
                        detail
                            .map(
                                (item) =>
                                    item.msg ||
                                    "Invalid input."
                            )
                            .join(", ");
                } else if (
                    typeof detail ===
                    "string"
                ) {
                    message = detail;
                } else {
                    message =
                        "Invalid data. Please check the form.";
                }
            }

            // =================================
            // Normal API Message
            // =================================

            else if (
                error.response?.data
                    ?.message
            ) {
                message =
                    error.response.data
                        .message;
            }

            // =================================
            // Axios Error
            // =================================

            else if (error.message) {
                message =
                    error.message;
            }

            setApiError(message);
        } finally {
            setLoading(false);
        }
    };

    // =================================
    // Close Alert
    // =================================

    const closeAlert = () => {
        setShowAlert(false);

        navigate("/register");
    };

    // =================================
    // JSX
    // =================================

    return (
        <div className="government-wrapper">

            {/* =================================
                Header
            ================================= */}

            <header className="government-header">

                <div className="government-brand">

                    <div className="government-emblem">

                        <img
                            src="/assets/government-emblem.png"
                            alt="Government of India Emblem"
                        />

                    </div>

                    <div className="brand-content">

                        <h1>
                            CIVICOS
                        </h1>

                        <p>
                            Government Digital Services
                        </p>

                    </div>

                </div>

                <nav className="government-nav">

                    <a href="/home">
                        Home
                    </a>

                    <a href="/dashboard">
                        Services
                    </a>

                    <a
                        href="/government-form"
                        className="active"
                    >
                        Government Authority
                    </a>

                </nav>

            </header>


            {/* =================================
                Main
            ================================= */}

            <main className="government-page">

                {/* Government Information */}

                <div className="government-info">

                    <div className="government-icon">
                        🏛️
                    </div>

                    <h2>
                        Government Authority
                    </h2>

                    <p>
                        Secure and trusted digital services
                        for citizens and government agencies.
                    </p>

                    <div className="government-features">

                        <span>
                            Service
                        </span>

                        <span>
                            •
                        </span>

                        <span>
                            Transparency
                        </span>

                        <span>
                            •
                        </span>

                        <span>
                            Progress
                        </span>

                    </div>

                </div>


                {/* =================================
                    Form Card
                ================================= */}

                <div className="government-form-card">

                    <div className="form-header">

                        <div className="form-icon">
                            👤
                        </div>

                        <div>

                            <h2>
                                Registration Form
                            </h2>

                            <p>
                                Please fill in the details to continue.
                            </p>

                        </div>

                    </div>


                    {/* API Error */}

                    {apiError && (
                        <div className="api-error-message">
                            ⚠ {apiError}
                        </div>
                    )}


                    <form
                        onSubmit={handleSubmit}
                    >

                        {/* Name */}

                        <div className="form-group">

                            <label htmlFor="name">
                                Name{" "}
                                <span>*</span>
                            </label>

                            <input
                                id="name"
                                type="text"
                                name="name"
                                placeholder="Enter government authority name"
                                value={
                                    formData.name
                                }
                                onChange={
                                    handleChange
                                }
                                disabled={loading}
                            />

                            {errors.name && (
                                <p className="error-message">
                                    ⚠{" "}
                                    {
                                        errors.name
                                    }
                                </p>
                            )}

                        </div>


                        {/* Code */}

                        <div className="form-group">

                            <label htmlFor="code">
                                Code{" "}
                                <span>*</span>
                            </label>

                            <input
                                id="code"
                                type="text"
                                name="code"
                                placeholder="Enter authority code"
                                value={
                                    formData.code
                                }
                                onChange={
                                    handleChange
                                }
                                disabled={loading}
                            />

                            {errors.code && (
                                <p className="error-message">
                                    ⚠{" "}
                                    {
                                        errors.code
                                    }
                                </p>
                            )}

                        </div>


                        {/* City */}

                        <div className="form-group">

                            <label htmlFor="city">
                                City{" "}
                                <span>*</span>
                            </label>

                            <div className="city-search-container">

                                <input
                                    id="city"
                                    type="text"
                                    placeholder={
                                        cityLoading
                                            ? "Loading cities..."
                                            : "Select or search city"
                                    }
                                    value={
                                        citySearch
                                    }
                                    disabled={
                                        loading ||
                                        cityLoading
                                    }
                                    autoComplete="off"
                                    onFocus={
                                        handleCityFocus
                                    }
                                    onChange={
                                        handleCityChange
                                    }
                                />

                                {/* City Suggestions */}

                                {showCitySuggestions && (

                                    <div className="city-suggestions">

                                        {cityLoading ? (

                                            <div className="no-city">
                                                Loading cities...
                                            </div>

                                        ) : filteredCities.length > 0 ? (

                                            filteredCities.map(
                                                (city) => {

                                                    // City API uses city.id

                                                    const cityId =
                                                        city?.id;

                                                    return (
                                                        <div
                                                            key={cityId}
                                                            className="city-suggestion"
                                                            onMouseDown={(e) => {
                                                                e.preventDefault();

                                                                handleCitySelect(
                                                                    city
                                                                );
                                                            }}
                                                        >
                                                            {
                                                                city.name
                                                            }
                                                        </div>
                                                    );
                                                }
                                            )

                                        ) : (

                                            <div className="no-city">
                                                No city found
                                            </div>

                                        )}

                                    </div>

                                )}

                            </div>

                            {errors.city && (
                                <p className="error-message">
                                    ⚠{" "}
                                    {
                                        errors.city
                                    }
                                </p>
                            )}

                        </div>


                        {/* Type */}

                        <div className="form-group">

                            <label htmlFor="type">
                                Type{" "}
                                <span>*</span>
                            </label>

                            <select
                                id="type"
                                name="type"
                                value={
                                    formData.type
                                }
                                onChange={
                                    handleChange
                                }
                                disabled={loading}
                            >

                                <option value="">
                                    Select Type
                                </option>

                                <option value="Individual">
                                    Individual
                                </option>

                                <option value="Government Agency">
                                    Government Agency
                                </option>

                                <option value="Municipality">
                                    Municipality
                                </option>

                            </select>

                            {errors.type && (
                                <p className="error-message">
                                    ⚠{" "}
                                    {
                                        errors.type
                                    }
                                </p>
                            )}

                        </div>


                        {/* Register Button */}

                        <button
                            type="submit"
                            className="register-button"
                            disabled={loading}
                        >

                            {loading
                                ? "Registering..."
                                : "Register"}

                        </button>

                    </form>

                </div>

            </main>


            {/* =================================
                Success Alert
            ================================= */}

            {showAlert && (

                <div className="government-alert-overlay">

                    <div className="government-alert">

                        <div className="government-alert-icon">
                            🏛️
                        </div>

                        <div className="government-alert-label">
                            CIVICOS GOVERNMENT PORTAL
                        </div>

                        <h2>
                            Government Authority Registered
                        </h2>

                        <p>
                            The government authority has been
                            successfully registered in the
                            CIVICOS digital governance system.
                        </p>

                        <button
                            className="government-alert-btn"
                            onClick={closeAlert}
                        >
                            Continue
                        </button>

                    </div>

                </div>

            )}

        </div>
    );
};

export default GovernmentForm;