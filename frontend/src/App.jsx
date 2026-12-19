
import { useEffect, useState } from "react";
import "./App.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const categories = [
  "ID Card",
  "Bag",
  "Bottle",
  "Watch",
  "Charger",
  "Electronics",
  "Books",
  "Keys",
  "Wallet",
  "Clothing",
  "Other",
];

function getTokenUserId(token) {
  try {
    const payload = JSON.parse(
      window.atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))
    );
    return payload.id || "";
  } catch {
    return "";
  }
}

function formatDate(date) {
  return new Date(date).toLocaleDateString();
}

function App() {
  const [items, setItems] = useState([]);
  const [category, setCategory] = useState("");
  const [mode, setMode] = useState("login");
  const [activeView, setActiveView] = useState("browse");
  const [token, setToken] = useState(
    () => localStorage.getItem("token") || ""
  );

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [myClaims, setMyClaims] = useState([]);
  const [receivedClaims, setReceivedClaims] = useState([]);
  const [claimsLoading, setClaimsLoading] = useState(false);
  const [claimsError, setClaimsError] = useState("");
  const [claimContacts, setClaimContacts] = useState({});
  const [contactLoadingId, setContactLoadingId] = useState("");
  const [selectedItem, setSelectedItem] = useState(null);
  const [claimMessage, setClaimMessage] = useState("");
  const [claimSubmitting, setClaimSubmitting] = useState(false);
  const [reviewingClaimId, setReviewingClaimId] = useState("");
  const tokenUserId = getTokenUserId(token);

  const [auth, setAuth] = useState({
    name: "",
    email: "",
    password: "",
  });

  const [item, setItem] = useState({
    title: "",
    description: "",
    category: "Bag",
    location: "",
    imgUrl: "",
    contactInfo: "",
    status: "lost",
  });

 
  async function loadItems(selectedCategory = category) {
    try {
      const query = selectedCategory
        ? `?category=${encodeURIComponent(selectedCategory)}`
        : "";

      const response = await fetch(`${API}/items${query}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load items");
      }

      setItems(data.filterItem || []);
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function loadClaims(view = activeView) {
    if (!token || !["my", "received"].includes(view)) {
      return;
    }

    setClaimsLoading(true);
    setClaimsError("");
    try {
      const endpoint = view === "my" ? "/claims/mine" : "/claims/received";
      const response = await fetch(`${API}${endpoint}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load claims");
      }

      if (view === "my") {
        setMyClaims(data.myclaims || []);
      } else {
        setReceivedClaims(data.myclaims || []);
      }
    } catch (error) {
      setClaimsError(error.message);
    } finally {
      setClaimsLoading(false);
    }
  }

  async function loadClaimContact(claimId) {
    setContactLoadingId(claimId);
    setMessage("");
    try {
      const response = await fetch(`${API}/claims/${claimId}/contact`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load contact details");
      }

      setClaimContacts((existingContacts) => ({
        ...existingContacts,
        [claimId]: data.contactInfo,
      }));
    } catch (error) {
      setMessage(error.message);
    } finally {
      setContactLoadingId("");
    }
  }


  useEffect(() => {
    loadItems("");
  }, []);

  
  async function handleAuth(event) {
    event.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      const endpoint =
        mode === "login" ? "/users/login" : "/users/register";

      const response = await fetch(`${API}${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(auth),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data === "string"
            ? data
            : data.message || "Authentication failed"
        );
      }

      if (mode === "login") {
        localStorage.setItem("token", data.token);
        setToken(data.token);
        setMessage("Login successful!");
      } else {
        setMessage("Registration successful! Please log in.");
        setMode("login");
        setAuth({ name: "", email: auth.email, password: "" });
      }
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleReport(event) {
    event.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      const response = await fetch(`${API}/items`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(item),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data === "string"
            ? data
            : data.message || "Could not report item"
        );
      }

      setMessage("Item reported successfully!");
      setItem({
        title: "",
        description: "",
        category: "Bag",
        location: "",
        imgUrl: "",
        contactInfo: "",
        status: "lost",
      });

      await loadItems(category);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleClaimSubmit(event) {
    event.preventDefault();
    if (!selectedItem || claimSubmitting) {
      return;
    }
    setMessage("");
    setClaimSubmitting(true);

    try {
      const response = await fetch(`${API}/claims/${selectedItem._id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message: claimMessage }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not submit claim");
      }

      setMyClaims((existingClaims) => [data.claim, ...existingClaims]);
      setSelectedItem(null);
      setClaimMessage("");
      setMessage(data.message || "Claim request submitted successfully.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setClaimSubmitting(false);
    }
  }

  async function handleReviewClaim(claimId, status) {
    const action = status === "approved" ? "approve" : "reject";
    const confirmation =
      status === "approved"
        ? "Approve this claim? Other pending claims for the item will be rejected."
        : "Reject this claim?";
    if (!window.confirm(confirmation)) {
      return;
    }

    setReviewingClaimId(claimId);
    setMessage("");
    try {
      const response = await fetch(`${API}/claims/${claimId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || `Could not ${action} claim`);
      }

      setMessage(data.message || `Claim ${status}.`);
      await loadClaims("received");
      await loadItems(category);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setReviewingClaimId("");
    }
  }

  function logout() {
    localStorage.removeItem("token");
    setToken("");
    setActiveView("browse");
    setMyClaims([]);
    setReceivedClaims([]);
    setClaimContacts({});
    setMessage("You have logged out.");
  }

  return (
    <div className="app" data-view={activeView}>
      <header className="navbar">
        <a className="brand" href="#home">
          <span className="brand-icon">LF</span>
          Lost & Found
        </a>

        <nav>
          <button
            className={activeView === "browse" ? "nav-link active" : "nav-link"}
            onClick={() => setActiveView("browse")}
          >
            Browse Items
          </button>
          <a href="#report" onClick={() => setActiveView("browse")}>
            Report Item
          </a>

          {token ? (
            <>
              <button
                className={activeView === "my" ? "nav-link active" : "nav-link"}
                onClick={() => {
                  setActiveView("my");
                  loadClaims("my");
                }}
              >
                My Claims
              </button>
              <button
                className={
                  activeView === "received" ? "nav-link active" : "nav-link"
                }
                onClick={() => {
                  setActiveView("received");
                  loadClaims("received");
                }}
              >
                Received Claims
              </button>
              <button className="nav-button" onClick={logout}>
                Logout
              </button>
            </>
          ) : (
            <a href="#account" className="nav-button">
              Get Started
            </a>
          )}
        </nav>
      </header>

      <main>
        <section className="hero" id="home">
          <span className="eyebrow">LOST SOMETHING? FOUND SOMETHING?</span>

          <h1>
            Lost it? <span>Let's find it.</span>
          </h1>

          <p>
            A simple place to report lost belongings and help
            others find what they have misplaced.
          </p>

          <a className="primary-button" href="#report">
            Report an Item →
          </a>
        </section>

        {message && (
          <div className="notice" role="status">
            {message}
            <button
              type="button"
              onClick={() => setMessage("")}
              aria-label="Dismiss message"
            >
              ×
            </button>
          </div>
        )}

        <section className="section" id="items">
          <div className="section-heading">
            <div>
              <span className="eyebrow">COMMUNITY BOARD</span>
              <h2>Recently reported items</h2>
              <p>Browse items reported by the community.</p>
            </div>

            <select
              aria-label="Filter by category"
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                loadItems(event.target.value);
              }}
            >
              <option value="">All categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="item-grid">
            {items.map((foundItem) => (
              <article className="item-card" key={foundItem._id}>
                <img
                  src={foundItem.imgUrl}
                  alt={foundItem.title}
                  onError={(event) => {
                    event.currentTarget.style.display = "none";
                  }}
                />

                <div className="item-content">
                  <div className="item-tags">
                    <span className="tag">
                      {foundItem.category}
                    </span>
                    <span
                      className={`status ${foundItem.status}`}
                    >
                      {foundItem.status}
                    </span>
                  </div>

                  <h3>{foundItem.title}</h3>
                  <p>{foundItem.description}</p>

                  <p className="item-location">
                    <span aria-hidden="true">⌖ </span>
                    {foundItem.location}
                  </p>

                  {foundItem.status === "found" &&
                    (token ? (
                      String(foundItem.reportedId) === String(tokenUserId) ? (
                        <p className="claim-note">Your found item</p>
                      ) : myClaims.some(
                          (claim) =>
                            String(claim.itemId?._id || claim.itemId) ===
                              String(foundItem._id) &&
                            claim.status === "pending"
                        ) ? (
                        <p className="claim-note">Claim pending</p>
                      ) : (
                        <button
                          className="primary-button full-width"
                          onClick={() => setSelectedItem(foundItem)}
                        >
                          Claim item
                        </button>
                      )
                    ) : (
                      <a className="primary-button full-width" href="#account">
                        Log in to claim
                      </a>
                    ))}
                </div>
              </article>
            ))}
          </div>

          {items.length === 0 && (
            <div className="empty-state">
              <h3>No items found</h3>
              <p>Try another category or report an item.</p>
            </div>
          )}

          <button
            className="secondary-button"
            onClick={() => loadItems(category)}
          >
            Refresh items
          </button>
        </section>

        <section className="section form-section" id="report">
          <div className="form-intro">
            <span className="eyebrow">HELP YOUR COMMUNITY</span>
            <h2>Report a lost or found item</h2>
            <p>
              Provide the details so the owner can identify
              the item and contact you.
            </p>
          </div>

          {!token ? (
            <div className="login-prompt">
              <p>Please log in before reporting an item.</p>
              <a href="#account" className="primary-button">
                Log in to continue
              </a>
            </div>
          ) : (
            <form className="form-card" onSubmit={handleReport}>
              <label>
                Item title
                <input
                  required
                  value={item.title}
                  onChange={(e) =>
                    setItem({ ...item, title: e.target.value })
                  }
                  placeholder="e.g. Black college backpack"
                />
              </label>

              <label>
                Description
                <textarea
                  required
                  value={item.description}
                  onChange={(e) =>
                    setItem({
                      ...item,
                      description: e.target.value,
                    })
                  }
                  placeholder="Describe the item..."
                />
              </label>

              <label>
                Category
                <select
                  value={item.category}
                  onChange={(e) =>
                    setItem({ ...item, category: e.target.value })
                  }
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Location
                <input
                  required
                  value={item.location}
                  onChange={(e) =>
                    setItem({ ...item, location: e.target.value })
                  }
                  placeholder="e.g. College library"
                />
              </label>

              <label>
                Item status
                <select
                  value={item.status}
                  onChange={(e) =>
                    setItem({ ...item, status: e.target.value })
                  }
                >
                  <option value="lost">Lost</option>
                  <option value="found">Found</option>
                </select>
              </label>

              <label>
                Image URL
                <input
                  type="url"
                  required
                  value={item.imgUrl}
                  onChange={(e) =>
                    setItem({ ...item, imgUrl: e.target.value })
                  }
                  placeholder="https://example.com/item.jpg"
                />
              </label>

              <label>
                Contact information
                <input
                  required
                  value={item.contactInfo}
                  onChange={(e) =>
                    setItem({
                      ...item,
                      contactInfo: e.target.value,
                    })
                  }
                  placeholder="Email or phone number"
                />
              </label>

              <button
                className="primary-button full-width"
                disabled={loading}
              >
                {loading ? "Submitting..." : "Submit report"}
              </button>
            </form>
          )}
        </section>

        <section className="section account-section" id="account">
          <div className="form-intro">
            <span className="eyebrow">YOUR ACCOUNT</span>
            <h2>{mode === "login" ? "Welcome back" : "Create an account"}</h2>
            <p>
              {mode === "login"
                ? "Log in to report an item."
                : "Register to join the community."}
            </p>
          </div>

          {token ? (
            <div className="login-prompt">
              <p>You are logged in and can report an item.</p>
              <button className="secondary-button" onClick={logout}>
                Logout
              </button>
            </div>
          ) : (
            <>
              <div className="mode-switch">
                <button
                  className={mode === "login" ? "active" : ""}
                  onClick={() => setMode("login")}
                >
                  Login
                </button>
                <button
                  className={mode === "register" ? "active" : ""}
                  onClick={() => setMode("register")}
                >
                  Register
                </button>
              </div>

              <form className="form-card" onSubmit={handleAuth}>
                {mode === "register" && (
                  <label>
                    Full name
                    <input
                      required
                      value={auth.name}
                      onChange={(e) =>
                        setAuth({ ...auth, name: e.target.value })
                      }
                      placeholder="Your name"
                    />
                  </label>
                )}

                <label>
                  Email
                  <input
                    required
                    type="email"
                    value={auth.email}
                    onChange={(e) =>
                      setAuth({ ...auth, email: e.target.value })
                    }
                    placeholder="you@example.com"
                  />
                </label>

                <label>
                  Password
                  <input
                    required
                    type="password"
                    value={auth.password}
                    onChange={(e) =>
                      setAuth({ ...auth, password: e.target.value })
                    }
                    placeholder="Enter your password"
                  />
                </label>

                <button
                  className="primary-button full-width"
                  disabled={loading}
                >
                  {loading
                    ? "Please wait..."
                    : mode === "login"
                      ? "Login"
                      : "Create account"}
                </button>
              </form>
            </>
          )}
        </section>

        {activeView === "my" && (
          <section className="section claims-page" id="my-claims">
            <div className="section-heading">
              <div>
                <span className="eyebrow">YOUR REQUESTS</span>
                <h2>My Claims</h2>
                <p>Track the requests you submitted for found items.</p>
              </div>
              <button
                className="secondary-button"
                onClick={() => loadClaims("my")}
                disabled={claimsLoading}
              >
                Refresh claims
              </button>
            </div>

            {claimsLoading && <p className="claims-feedback">Loading claims...</p>}
            {claimsError && (
              <p className="claims-feedback error" role="alert">
                {claimsError}
              </p>
            )}
            {!claimsLoading && !claimsError && myClaims.length === 0 && (
              <div className="empty-state">
                <h3>No claims yet</h3>
                <p>Claims you submit will appear here.</p>
              </div>
            )}

            <div className="claim-grid">
              {myClaims.map((claim) => (
                <article className="claim-card" key={claim._id}>
                  {claim.itemId?.imgUrl && (
                    <img src={claim.itemId.imgUrl} alt={claim.itemId.title} />
                  )}
                  <div className="claim-card-content">
                    <div className="item-tags">
                      <span className="tag">
                        {claim.itemId?.category || "Item"}
                      </span>
                      <span className={`status ${claim.status}`}>
                        {claim.status}
                      </span>
                    </div>
                    <h3>{claim.itemId?.title || "Item unavailable"}</h3>
                    {claim.itemId?.location && (
                      <p className="item-location">{claim.itemId.location}</p>
                    )}
                    <p>{claim.message}</p>
                    <p className="claim-date">
                      Submitted {formatDate(claim.createdAt)}
                    </p>
                    {claim.status === "approved" && (
                      <div className="claim-contact">
                        {claimContacts[claim._id] ? (
                          <p>
                            Contact: {claimContacts[claim._id]}
                          </p>
                        ) : (
                          <button
                            className="secondary-button"
                            onClick={() => loadClaimContact(claim._id)}
                            disabled={contactLoadingId === claim._id}
                          >
                            {contactLoadingId === claim._id
                              ? "Loading..."
                              : "View contact details"}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {activeView === "received" && (
          <section className="section claims-page" id="received-claims">
            <div className="section-heading">
              <div>
                <span className="eyebrow">ITEM REPORTS</span>
                <h2>Received Claims</h2>
                <p>Review ownership requests for items you reported found.</p>
              </div>
              <button
                className="secondary-button"
                onClick={() => loadClaims("received")}
                disabled={claimsLoading}
              >
                Refresh claims
              </button>
            </div>

            {claimsLoading && <p className="claims-feedback">Loading claims...</p>}
            {claimsError && (
              <p className="claims-feedback error" role="alert">
                {claimsError}
              </p>
            )}
            {!claimsLoading && !claimsError && receivedClaims.length === 0 && (
              <div className="empty-state">
                <h3>No claims received</h3>
                <p>Requests for items you reported will appear here.</p>
              </div>
            )}

            <div className="claim-grid">
              {receivedClaims.map((claim) => (
                <article className="claim-card" key={claim._id}>
                  {claim.itemId?.imgUrl && (
                    <img src={claim.itemId.imgUrl} alt={claim.itemId.title} />
                  )}
                  <div className="claim-card-content">
                    <div className="item-tags">
                      <span className="tag">
                        {claim.itemId?.category || "Item"}
                      </span>
                      <span className={`status ${claim.status}`}>
                        {claim.status}
                      </span>
                    </div>
                    <h3>{claim.itemId?.title || "Item unavailable"}</h3>
                    <p className="claimant-name">
                      Claimant: {claim.claimantId?.name || "Unknown"}
                    </p>
                    {claim.itemId?.location && (
                      <p className="item-location">{claim.itemId.location}</p>
                    )}
                    <p>{claim.message}</p>
                    <p className="claim-date">
                      Submitted {formatDate(claim.createdAt)}
                    </p>
                    {claim.status === "approved" && (
                      <div className="claim-contact">
                        {claimContacts[claim._id] ? (
                          <p>
                            Contact: {claimContacts[claim._id]}
                          </p>
                        ) : (
                          <button
                            className="secondary-button"
                            onClick={() => loadClaimContact(claim._id)}
                            disabled={contactLoadingId === claim._id}
                          >
                            {contactLoadingId === claim._id
                              ? "Loading..."
                              : "View contact details"}
                          </button>
                        )}
                      </div>
                    )}
                    {claim.status === "pending" && (
                      <div className="claim-actions">
                        <button
                          className="primary-button"
                          onClick={() =>
                            handleReviewClaim(claim._id, "approved")
                          }
                          disabled={Boolean(reviewingClaimId)}
                        >
                          {reviewingClaimId === claim._id
                            ? "Processing..."
                            : "Approve"}
                        </button>
                        <button
                          className="secondary-button reject-button"
                          onClick={() =>
                            handleReviewClaim(claim._id, "rejected")
                          }
                          disabled={Boolean(reviewingClaimId)}
                        >
                          {reviewingClaimId === claim._id
                            ? "Processing..."
                            : "Reject"}
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>

      {selectedItem && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !claimSubmitting) {
              setSelectedItem(null);
              setClaimMessage("");
            }
          }}
        >
          <section
            className="claim-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="claim-modal-title"
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => {
                setSelectedItem(null);
                setClaimMessage("");
              }}
              disabled={claimSubmitting}
              aria-label="Close claim form"
            >
              ×
            </button>
            <span className="eyebrow">PROVE IT'S YOURS</span>
            <h2 id="claim-modal-title">Claim {selectedItem.title}</h2>
            <p className="modal-item-details">
              {selectedItem.category} · {selectedItem.location}
            </p>
            <form className="form-card" onSubmit={handleClaimSubmit}>
              <label>
                Ownership explanation
                <textarea
                  required
                  minLength={10}
                  maxLength={500}
                  value={claimMessage}
                  onChange={(event) => setClaimMessage(event.target.value)}
                  placeholder="Describe identifying details that help verify this item belongs to you."
                />
              </label>
              <p className="character-count">
                {claimMessage.trim().length}/500 characters (minimum 10)
              </p>
              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => {
                    setSelectedItem(null);
                    setClaimMessage("");
                  }}
                  disabled={claimSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={
                    claimSubmitting ||
                    claimMessage.trim().length < 10 ||
                    claimMessage.trim().length > 500
                  }
                >
                  {claimSubmitting ? "Submitting..." : "Submit claim"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      <footer>
        <a className="brand" href="#home">Lost & Found</a>
        <p>Built to bring lost belongings back home.</p>
      </footer>
    </div>
  );
}

export default App;
