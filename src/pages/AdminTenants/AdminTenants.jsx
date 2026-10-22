import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import Swal from "sweetalert2";
import "./AdminTenants.css";

const API_URL = "http://localhost:8000/api/v1";

const AdminTenants = () => {
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // =========================
  // GET ALL TENANTS
  // =========================
  const fetchTenants = async () => {
    try {
      setLoading(true);

      const token = localStorage.getItem("token");

      const response = await axios.get(`${API_URL}/tenants`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setTenants(response.data);
    } catch (error) {
      console.error("Fetch Tenants Error:", error);

      Swal.fire({
        icon: "error",
        title: "Unable to Load Tenants",
        text:
          error.response?.data?.detail ||
          "Something went wrong while loading tenant data.",
        confirmButtonText: "OK",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTenants();
  }, []);

  // =========================
  // UPDATE STATUS
  // =========================
  const updateStatus = async (tenant, newStatus) => {
    const statusName =
      newStatus === "active"
        ? "Active"
        : newStatus === "pending"
        ? "Pending"
        : "Deactive";

    const result = await Swal.fire({
      icon: "question",
      title: `Change Status?`,
      html: `
        <p>
          Are you sure you want to change
          <strong>${tenant.name}</strong>'s status to
          <strong>${statusName}</strong>?
        </p>
      `,
      showCancelButton: true,
      confirmButtonText: "Yes, Change",
      cancelButtonText: "Cancel",
      reverseButtons: true,
    });

    if (!result.isConfirmed) return;

    try {
      const token = localStorage.getItem("token");

      await axios.patch(
        `${API_URL}/tenants/${tenant.id}/status`,
        {
          status: newStatus,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      // Update UI immediately
      setTenants((prev) =>
        prev.map((item) =>
          item.id === tenant.id
            ? { ...item, status: newStatus }
            : item
        )
      );

      Swal.fire({
        icon: "success",
        title: "Status Updated",
        text: `${tenant.name} is now ${statusName}.`,
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (error) {
      console.error("Status Update Error:", error);

      Swal.fire({
        icon: "error",
        title: "Update Failed",
        text:
          error.response?.data?.detail ||
          "Unable to update tenant status.",
        confirmButtonText: "OK",
      });
    }
  };

  // =========================
  // SEARCH + FILTER
  // =========================
  const filteredTenants = useMemo(() => {
    return tenants.filter((tenant) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        tenant.name?.toLowerCase().includes(searchText) ||
        tenant.code?.toLowerCase().includes(searchText) ||
        tenant.city?.toLowerCase().includes(searchText) ||
        tenant.email?.toLowerCase().includes(searchText);

      const matchesStatus =
        statusFilter === "all" ||
        tenant.status?.toLowerCase() === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [tenants, search, statusFilter]);

  // =========================
  // FORMAT DATE
  // =========================
  const formatDate = (date) => {
    if (!date) return "-";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  // =========================
  // STATUS CLASS
  // =========================
  const getStatusClass = (status) => {
    switch (status?.toLowerCase()) {
      case "active":
        return "status-badge status-active";

      case "pending":
        return "status-badge status-pending";

      case "deactive":
      case "inactive":
        return "status-badge status-deactive";

      default:
        return "status-badge";
    }
  };

  return (
    <div className="admin-tenants-page">

      {/* ================= HEADER ================= */}
      <div className="tenants-header">

        <div>
          <div className="page-breadcrumb">
            Administration / Tenants
          </div>

          <h1>Tenant Management</h1>

          <p>
            Manage registered government agencies, municipalities and
            individual tenants.
          </p>
        </div>

        <div className="tenant-total">
          <span>Total Tenants</span>
          <strong>{tenants.length}</strong>
        </div>

      </div>

      {/* ================= FILTER BAR ================= */}
      <div className="tenant-toolbar">

        <div className="search-box">
          <span>⌕</span>

          <input
            type="text"
            placeholder="Search by name, code, city or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="filter-box">
          <label>Status</label>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="pending">Pending</option>
            <option value="deactive">Deactive</option>
          </select>
        </div>

        <button
          className="refresh-btn"
          onClick={fetchTenants}
          title="Refresh"
        >
          ↻ Refresh
        </button>

      </div>

      {/* ================= TABLE ================= */}
      <div className="tenant-card">

        <div className="table-top">

          <div>
            <h2>Registered Tenants</h2>

            <p>
              Showing{" "}
              <strong>{filteredTenants.length}</strong>{" "}
              of{" "}
              <strong>{tenants.length}</strong> tenants
            </p>
          </div>

        </div>

        {loading ? (
          <div className="table-loading">

            <div className="loader"></div>

            <p>Loading tenant information...</p>

          </div>
        ) : filteredTenants.length === 0 ? (

          <div className="empty-state">

            <div className="empty-icon">⌕</div>

            <h3>No Tenants Found</h3>

            <p>
              No tenant records match your search or filter.
            </p>

          </div>

        ) : (

          <div className="table-wrapper">

            <table className="tenant-table">

              <thead>
                <tr>

                  <th>#</th>

                  <th>Tenant</th>

                  <th>Code</th>

                  <th>City</th>

                  <th>Type</th>

                  <th>Email</th>

                  <th>Status</th>

                  <th>Created</th>

                  <th>Actions</th>

                </tr>
              </thead>

              <tbody>

                {filteredTenants.map((tenant, index) => (

                  <tr key={tenant.id}>

                    <td className="index-cell">
                      {index + 1}
                    </td>

                    {/* TENANT */}
                    <td>

                      <div className="tenant-info">

                        <div className="tenant-avatar">
                          {tenant.name
                            ?.charAt(0)
                            ?.toUpperCase() || "T"}
                        </div>

                        <div>

                          <strong>
                            {tenant.name || "-"}
                          </strong>

                          <small>
                            ID: {tenant.id || "-"}
                          </small>

                        </div>

                      </div>

                    </td>

                    {/* CODE */}
                    <td>
                      <span className="tenant-code">
                        {tenant.code || "-"}
                      </span>
                    </td>

                    {/* CITY */}
                    <td>
                      {tenant.city || "-"}
                    </td>

                    {/* TYPE */}
                    <td>

                      <span className="type-badge">
                        {tenant.type === "government_agency"
                          ? "Government Agency"
                          : tenant.type === "municipality"
                          ? "Municipality"
                          : tenant.type === "individual"
                          ? "Individual"
                          : tenant.type || "-"}
                      </span>

                    </td>

                    {/* EMAIL */}
                    <td>
                      <span className="email-text">
                        {tenant.email || "-"}
                      </span>
                    </td>

                    {/* STATUS */}
                    <td>

                      <span
                        className={getStatusClass(
                          tenant.status
                        )}
                      >
                        <span className="status-dot"></span>

                        {tenant.status || "Unknown"}
                      </span>

                    </td>

                    {/* CREATED */}
                    <td>
                      {formatDate(
                        tenant.created_at
                      )}
                    </td>

                    {/* ACTIONS */}
                    <td>

                      <div className="action-buttons">

                        <button
                          className="action-active"
                          onClick={() =>
                            updateStatus(
                              tenant,
                              "active"
                            )
                          }
                        >
                          Active
                        </button>

                        <button
                          className="action-pending"
                          onClick={() =>
                            updateStatus(
                              tenant,
                              "pending"
                            )
                          }
                        >
                          Pending
                        </button>

                        <button
                          className="action-deactive"
                          onClick={() =>
                            updateStatus(
                              tenant,
                              "deactive"
                            )
                          }
                        >
                          Deactive
                        </button>

                      </div>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}

      </div>

    </div>
  );
};

export default AdminTenants;