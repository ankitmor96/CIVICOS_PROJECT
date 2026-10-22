import { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import "./Register.css";

const Register = () => {
    const navigate = useNavigate();

    // =================================
    // Form State
    // =================================

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [role, setRole] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    // =================================
    // Error State
    // =================================

    const [errors, setErrors] = useState({});

    // =================================
    // Alert State
    // =================================

    const [alert, setAlert] = useState({
        show: false,
        type: "",
        message: "",
    });

    // =================================
    // Loading State
    // =================================

    const [loading, setLoading] = useState(false);

    // =================================
    // Form Validation
    // =================================

    const validateForm = () => {
        const newErrors = {};

        // Name validation

        if (!name.trim()) {
            newErrors.name = "Name is required";
        } else if (name.trim().length < 2) {
            newErrors.name =
                "Name must be at least 2 characters";
        } else if (/\d/.test(name)) {
            newErrors.name =
                "Name cannot contain numbers";
        }

        // Email validation

        if (!email.trim()) {
            newErrors.email = "Email is required";
        } else if (
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ) {
            newErrors.email =
                "Enter a valid email address";
        }

        // Role validation

        if (!role.trim()) {
            newErrors.role = "Role is required";
        } else if (role.trim().length < 2) {
            newErrors.role =
                "Role must be at least 2 characters";
        }

        // Password validation

        if (!password) {
            newErrors.password =
                "Password is required";
        } else if (password.length < 8) {
            newErrors.password =
                "Password must be at least 8 characters";
        }

        // Confirm password validation

        if (!confirmPassword) {
            newErrors.confirmPassword =
                "Confirm password is required";
        } else if (password !== confirmPassword) {
            newErrors.confirmPassword =
                "Password does not match";
        }

        setErrors(newErrors);

        return Object.keys(newErrors).length === 0;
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
        // Get Tenant ID
        // =================================

        const tenantId =
            localStorage.getItem("tenant_id");

        console.log("Tenant ID:", tenantId);

        if (!tenantId) {
            setAlert({
                show: true,
                type: "error",
                message:
                    "Tenant ID is missing. Please register the government authority first.",
            });

            return;
        }

        try {
            setLoading(true);

            // =================================
            // User Register API
            // =================================

            const response = await axios.post(
                "http://localhost:8000/api/v1/users/register",
                {
                    tenant_id: tenantId,
                    name: name.trim(),
                    email: email.trim(),
                    password: password,
                    role: role.trim(),
                }
            );

            // =================================
            // Success Response
            // =================================

            console.log(
                "User Registered Successfully:",
                response.data
            );

            setAlert({
                show: true,
                type: "success",
                message: "Registration Successful!",
            });

            // =================================
            // Clear Form
            // =================================

            setName("");
            setEmail("");
            setRole("");
            setPassword("");
            setConfirmPassword("");

            setErrors({});
        } catch (error) {
            console.error(
                "Registration API Error:",
                error
            );

            console.log(
                "Backend Error:",
                error.response?.data
            );

            let message =
                "Registration failed. Please try again.";

            // =================================
            // Backend Error Handling
            // =================================

            if (
                Array.isArray(
                    error.response?.data?.detail
                )
            ) {
                message =
                    error.response.data.detail
                        .map((item) => item.msg)
                        .join(", ");
            } else if (
                typeof error.response?.data?.detail ===
                "string"
            ) {
                message =
                    error.response.data.detail;
            }

            setAlert({
                show: true,
                type: "error",
                message: message,
            });
        } finally {
            setLoading(false);
        }
    };

    // =================================
    // Close Alert
    // =================================

    const closeAlert = () => {
        const alertType = alert.type;

        setAlert({
            show: false,
            type: "",
            message: "",
        });

        if (alertType === "success") {
            navigate("/login");
        }
    };

    // =================================
    // JSX
    // =================================

    return (
        <div className="auth-container">

            <div className="auth-card">

                {/* Header */}

                <div className="auth-header">

                    <h1>
                        Create Account
                    </h1>

                    <p>
                        Register your account
                    </p>

                </div>


                {/* Form */}

                <form onSubmit={handleSubmit}>

                    {/* Name */}

                    <div className="form-group">

                        <label>
                            Name
                        </label>

                        <input
                            type="text"
                            placeholder="Enter your name"
                            value={name}
                            onChange={(e) => {
                                setName(
                                    e.target.value
                                );

                                if (errors.name) {
                                    setErrors({
                                        ...errors,
                                        name: "",
                                    });
                                }
                            }}
                            disabled={loading}
                        />

                        {errors.name && (
                            <p className="field-error">
                                {errors.name}
                            </p>
                        )}

                    </div>


                    {/* Email */}

                    <div className="form-group">

                        <label>
                            Email
                        </label>

                        <input
                            type="email"
                            placeholder="Enter your email"
                            value={email}
                            onChange={(e) => {
                                setEmail(
                                    e.target.value
                                );

                                if (errors.email) {
                                    setErrors({
                                        ...errors,
                                        email: "",
                                    });
                                }
                            }}
                            disabled={loading}
                        />

                        {errors.email && (
                            <p className="field-error">
                                {errors.email}
                            </p>
                        )}

                    </div>


                    {/* Role */}

                    <div className="form-group">

                        <label>
                            Role
                        </label>

                        <input
                            type="text"
                            placeholder="Enter your role"
                            value={role}
                            onChange={(e) => {
                                setRole(
                                    e.target.value
                                );

                                if (errors.role) {
                                    setErrors({
                                        ...errors,
                                        role: "",
                                    });
                                }
                            }}
                            disabled={loading}
                        />

                        {errors.role && (
                            <p className="field-error">
                                {errors.role}
                            </p>
                        )}

                    </div>


                    {/* Password */}

                    <div className="form-group">

                        <label>
                            Password
                        </label>

                        <input
                            type="password"
                            placeholder="Enter password"
                            value={password}
                            onChange={(e) => {
                                setPassword(
                                    e.target.value
                                );

                                if (errors.password) {
                                    setErrors({
                                        ...errors,
                                        password: "",
                                    });
                                }
                            }}
                            disabled={loading}
                        />

                        {errors.password && (
                            <p className="field-error">
                                {errors.password}
                            </p>
                        )}

                    </div>


                    {/* Confirm Password */}

                    <div className="form-group">

                        <label>
                            Confirm Password
                        </label>

                        <input
                            type="password"
                            placeholder="Confirm password"
                            value={confirmPassword}
                            onChange={(e) => {
                                setConfirmPassword(
                                    e.target.value
                                );

                                if (
                                    errors.confirmPassword
                                ) {
                                    setErrors({
                                        ...errors,
                                        confirmPassword: "",
                                    });
                                }
                            }}
                            disabled={loading}
                        />

                        {errors.confirmPassword && (
                            <p className="field-error">
                                {
                                    errors.confirmPassword
                                }
                            </p>
                        )}

                    </div>


                    {/* Register Button */}

                    <button
                        type="submit"
                        className="auth-btn"
                        disabled={loading}
                    >
                        {loading
                            ? "Registering..."
                            : "Create Account"}
                    </button>

                </form>

            </div>


            {/* Custom Alert */}

            {alert.show && (

                <div className="custom-alert-overlay">

                    <div
                        className={`custom-alert ${alert.type}`}
                    >

                        <div className="alert-icon">

                            {alert.type === "success"
                                ? "✓"
                                : "!"}

                        </div>

                        <h2>

                            {alert.type === "success"
                                ? "Success"
                                : "Error"}

                        </h2>

                        <p>
                            {alert.message}
                        </p>

                        <button
                            className="alert-btn"
                            onClick={closeAlert}
                        >
                            OK
                        </button>

                    </div>

                </div>

            )}

        </div>
    );
};

export default Register;