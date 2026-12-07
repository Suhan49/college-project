
import { useEffect, useRef, useState } from "react";
import "./App.css";

// Automatically uses the laptop's IP address during local network testing.
// For deployment, configure VITE_API_URL with your hosted backend URL.
const API_BASE =
  import.meta.env.VITE_API_URL ||
  `http://${window.location.hostname}:5000`;

const categories = [
  "Electronics",
  "Accessories",
  "Books & Stationery",
  "Clothing",
  "Keys & Cards",
  "Other",
];

const today = new Date().toISOString().split("T")[0];

const emptyForm = {
  status: "lost",
  name: "",
  category: "",
  location: "",
  date: today,
  reporter: "",
  contact: "",
  description: "",
  image: "",
};

function App() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [imageFile, setImageFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [fileInputKey, setFileInputKey] = useState(0);

  const formSectionRef = useRef(null);

  // Load reports from MongoDB
  async function loadReports(showError = false) {
    try {
      const response = await fetch(`${API_BASE}/api/reports`);

      if (!response.ok) {
        throw new Error("Could not load reports from the server.");
      }

      const data = await response.json();

      setItems(
        data.map((item) => ({
          ...item,
          id: item._id,
        }))
      );

      return true;
    } catch (error) {
      console.error("Loading reports failed:", error);

      if (showError) {
        setMessage(
          "Unable to connect to the backend. Please check that the server is running."
        );
      }

      return false;
    } finally {
      setLoading(false);
    }
  }

  // Initial load and automatic refresh every 5 seconds
  useEffect(() => {
    let active = true;

    async function refreshReports() {
      try {
        const response = await fetch(`${API_BASE}/api/reports`);

        if (!response.ok) {
          throw new Error("Could not load reports.");
        }

        const data = await response.json();

        if (active) {
          setItems(
            data.map((item) => ({
              ...item,
              id: item._id,
            }))
          );
        }
      } catch (error) {
        console.error("Report refresh failed:", error);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    refreshReports();

    const interval = setInterval(refreshReports, 5000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  // Scroll to report form
  useEffect(() => {
    if (showForm && formSectionRef.current) {
      formSectionRef.current.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  }, [showForm]);

  function openReportForm() {
    setMessage("");
    setShowForm(true);
  }

  function updateForm(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  // Image upload and preview
  function handleImageChange(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setMessage("Please choose a valid image file.");
      setFileInputKey((previous) => previous + 1);
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage("Please choose an image smaller than 5 MB.");
      setFileInputKey((previous) => previous + 1);
      return;
    }

    setImageFile(file);

    const reader = new FileReader();

    reader.onload = () => {
      setForm((previous) => ({
        ...previous,
        image: reader.result,
      }));

      setMessage("");
    };

    reader.onerror = () => {
      setMessage("Could not read the selected image.");
    };

    reader.readAsDataURL(file);
  }

  function removeImage() {
    setImageFile(null);

    setForm((previous) => ({
      ...previous,
      image: "",
    }));

    setFileInputKey((previous) => previous + 1);
  }

  // Submit a new report to MongoDB
  async function submitReport(event) {
    event.preventDefault();

    if (submitting) return;

    setSubmitting(true);
    setMessage("Submitting your report...");

    try {
      const formData = new FormData();

      Object.entries(form).forEach(([key, value]) => {
        if (key !== "image") {
          formData.append(key, value);
        }
      });

      if (imageFile) {
        formData.append("imageFile", imageFile);
      }

      const response = await fetch(`${API_BASE}/api/reports`, {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not submit your report.");
      }

      setItems((previous) => [
        {
          ...data,
          id: data._id,
        },
        ...previous,
      ]);

      setForm({
        ...emptyForm,
        date: today,
      });

      setImageFile(null);
      setFileInputKey((previous) => previous + 1);
      setShowForm(false);
      setMessage("Your report was submitted successfully!");

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } catch (error) {
      console.error("Report submission failed:", error);
      setMessage(error.message || "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  // Update report status in MongoDB
  async function updateItemStatus(id, status) {
    try {
      const response = await fetch(`${API_BASE}/api/reports/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not update report.");
      }

      setItems((previous) =>
        previous.map((item) =>
          item.id === id
            ? {
                ...data,
                id: data._id,
              }
            : item
        )
      );

      setMessage("Report status updated successfully!");
    } catch (error) {
      console.error("Status update failed:", error);
      setMessage(error.message || "Could not update report.");
    }
  }

  function markFound(id) {
    updateItemStatus(id, "found");
  }

  function markReturned(id) {
    updateItemStatus(id, "returned");
  }

  // Delete report from MongoDB
  async function deleteItem(id) {
    if (!window.confirm("Are you sure you want to delete this report?")) {
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/api/reports/${id}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not delete report.");
      }

      setItems((previous) =>
        previous.filter((item) => item.id !== id)
      );

      setMessage("Report deleted successfully!");
    } catch (error) {
      console.error("Delete failed:", error);
      setMessage(error.message || "Could not delete report.");
    }
  }

  function contactReporter(item) {
    alert(
      `Reporter: ${item.reporter}\nContact: ${item.contact}`
    );
  }

  // Search and filter reports
  const filteredItems = items.filter((item) => {
    const text = [
      item.name,
      item.location,
      item.description,
      item.category,
    ]
      .join(" ")
      .toLowerCase();

    return (
      text.includes(search.toLowerCase()) &&
      (statusFilter === "all" || item.status === statusFilter) &&
      (categoryFilter === "all" || item.category === categoryFilter)
    );
  });

  const lostCount = items.filter(
    (item) => item.status === "lost"
  ).length;

  const foundCount = items.filter(
    (item) => item.status === "found"
  ).length;

  const returnedCount = items.filter(
    (item) => item.status === "returned"
  ).length;

  return (
    <div className="app">
      <header className="navbar">
        <a className="logo" href="#">
          Campus<span>Find</span>
        </a>

        <nav>
          <a href="#items">Browse Items</a>

          <button
            className="nav-button"
            type="button"
            onClick={openReportForm}
          >
            Report Item
          </button>
        </nav>
      </header>

      <main>
        <section className="hero">
          <div className="hero-content">
            <span className="eyebrow">CAMPUS COMMUNITY</span>

            <h1>
              Lost something?
              <br />
              Let's find it.
            </h1>

            <p>
              Report lost belongings and help reunite found items with their
              owners.
            </p>

            <button
              type="button"
              className="button primary"
              onClick={openReportForm}
            >
              + Report an Item
            </button>
          </div>

          <div className="hero-icon">🔎</div>
        </section>

        <section className="stats">
          <div>
            <strong>{items.length}</strong>
            <span>Total Reports</span>
          </div>

          <div>
            <strong>{lostCount}</strong>
            <span>Lost Items</span>
          </div>

          <div>
            <strong>{foundCount}</strong>
            <span>Found Items</span>
          </div>

          <div>
            <strong>{returnedCount}</strong>
            <span>Returned</span>
          </div>
        </section>

        <section className="content" id="items">
          <div className="section-heading">
            <div>
              <span className="eyebrow">ITEM DIRECTORY</span>
              <h2>Browse reported items</h2>
            </div>

            <button
              type="button"
              className="button primary"
              onClick={openReportForm}
            >
              + Report Item
            </button>
          </div>

          {message && (
            <div className="success-message" role="status">
              {message}
            </div>
          )}

          <div className="filters">
            <input
              type="search"
              placeholder="Search by name, location..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="all">All Reports</option>
              <option value="lost">Lost Items</option>
              <option value="found">Found Items</option>
              <option value="returned">Returned Items</option>
            </select>

            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
            >
              <option value="all">All Categories</option>

              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>

          <div className="item-grid">
            {loading ? (
              <div className="empty-state">
                <h3>Loading reports...</h3>
                <p>Please wait while we fetch the reports.</p>
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="empty-state">
                <h3>No items found</h3>
                <p>Try another search or report a new item.</p>
              </div>
            ) : (
              filteredItems.map((item) => (
                <article className="item-card" key={item.id}>
                  {item.image && (
                    <img
                      className="item-photo"
                      src={item.image}
                      alt={item.name}
                    />
                  )}

                  <span className={`tag ${item.status}`}>
                    {item.status.toUpperCase()}
                  </span>

                  <h3>{item.name}</h3>

                  <div className="item-meta">
                    📁 {item.category}
                  </div>

                  <div className="item-meta">
                    📍 {item.location}
                  </div>

                  <div className="item-meta">
                    📅 {item.date}
                  </div>

                  <p>{item.description}</p>

                  <p>
                    <strong>Reported by:</strong> {item.reporter}
                  </p>

                  <div className="card-actions">
                    <button
                      type="button"
                      onClick={() => contactReporter(item)}
                    >
                      Contact
                    </button>

                    {item.status === "lost" && (
                      <button
                        type="button"
                        onClick={() => markFound(item.id)}
                      >
                        Mark Found
                      </button>
                    )}

                    {item.status === "found" && (
                      <button
                        type="button"
                        onClick={() => markReturned(item.id)}
                      >
                        Mark Returned
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => deleteItem(item.id)}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        </section>

        {showForm && (
          <section
            className="report-section"
            id="report"
            ref={formSectionRef}
          >
            <div className="report-intro">
              <span className="eyebrow">HELP YOUR COMMUNITY</span>

              <h2>Report an item</h2>

              <p>
                Fill in the details to report a lost or found item.
              </p>
            </div>

            <form onSubmit={submitReport}>
              <div className="form-row">
                <label>
                  Report Type *

                  <select
                    name="status"
                    value={form.status}
                    onChange={updateForm}
                    required
                  >
                    <option value="lost">I lost an item</option>
                    <option value="found">I found an item</option>
                  </select>
                </label>

                <label>
                  Item Name *

                  <input
                    name="name"
                    value={form.name}
                    onChange={updateForm}
                    placeholder="e.g. Blue water bottle"
                    required
                  />
                </label>
              </div>

              <div className="form-row">
                <label>
                  Category *

                  <select
                    name="category"
                    value={form.category}
                    onChange={updateForm}
                    required
                  >
                    <option value="">Select category</option>

                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Location *

                  <input
                    name="location"
                    value={form.location}
                    onChange={updateForm}
                    placeholder="e.g. College library"
                    required
                  />
                </label>
              </div>

              <div className="form-row">
                <label>
                  Date *

                  <input
                    name="date"
                    type="date"
                    value={form.date}
                    onChange={updateForm}
                    required
                  />
                </label>

                <label>
                  Your Name *

                  <input
                    name="reporter"
                    value={form.reporter}
                    onChange={updateForm}
                    required
                  />
                </label>
              </div>

              <label>
                Contact Information *

                <input
                  name="contact"
                  value={form.contact}
                  onChange={updateForm}
                  placeholder="Email or phone number"
                  required
                />
              </label>

              <label>
                Description *

                <textarea
                  name="description"
                  value={form.description}
                  onChange={updateForm}
                  rows="4"
                  placeholder="Describe the item..."
                  required
                />
              </label>

              <label>
                Item Photo (optional)

                <input
                  key={fileInputKey}
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                />
              </label>

              {form.image && (
                <div className="image-preview">
                  <img
                    src={form.image}
                    alt="Preview of the item"
                  />

                  <button
                    type="button"
                    className="remove-image"
                    onClick={removeImage}
                  >
                    Remove photo
                  </button>
                </div>
              )}

              <div className="form-actions">
                <button
                  className="button primary"
                  type="submit"
                  disabled={submitting}
                >
                  {submitting ? "Submitting..." : "Submit Report"}
                </button>

                <button
                  className="button secondary"
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setForm({ ...emptyForm, date: today });
                    setImageFile(null);
                    setFileInputKey((previous) => previous + 1);
                    setMessage("");
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
        )}
      </main>

      <footer>
        <a className="logo" href="#">
          Campus<span>Find</span>
        </a>

        <p>Helping campus communities find what matters.</p>

        <small>
          College project · Lost and Found Management System
        </small>
      </footer>
    </div>
  );
}

export default App;
