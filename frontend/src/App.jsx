
import { useEffect, useMemo, useState } from "react";
import "./App.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const TOKEN_KEY = "banglabiz_supershop_token";

const money = (amount) =>
  new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 2,
  }).format(amount);

export default function App() {
  const [authToken, setAuthToken] = useState(
  () => localStorage.getItem(TOKEN_KEY) || ""
);

const [authUser, setAuthUser] = useState(() => {
  try {
    return JSON.parse(
      localStorage.getItem("banglabiz_supershop_user") || "null"
    );
  } catch {
    return null;
  }
});

const [activeScreen, setActiveScreen] = useState(() => {
  try {
    const savedUser = JSON.parse(
      localStorage.getItem("banglabiz_supershop_user") || "null"
    );

    return savedUser?.role === "ADMIN" ? "dashboard" : "pos";
  } catch {
    return "pos";
  }
});

const [loginUsername, setLoginUsername] = useState("");
const [loginPassword, setLoginPassword] = useState("");
const [loginLoading, setLoginLoading] = useState(false);
const [loginError, setLoginError] = useState("");
const [notice, setNotice] = useState("");

async function handleLogin(event) {
  event.preventDefault();
  setLoginError("");
  setLoginLoading(true);

  try {
    const response = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        username: loginUsername.trim(),
        password: loginPassword,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Login failed.");
    }

    if (
      !data.token ||
      !data.user ||
      !["ADMIN", "CASHIER"].includes(data.user.role)
    ) {
      throw new Error("Invalid login response from server.");
    }

    localStorage.setItem(TOKEN_KEY, data.token);
    localStorage.setItem(
      "banglabiz_supershop_user",
      JSON.stringify(data.user)
    );

    setAuthToken(data.token);
    setAuthUser(data.user);
    setActiveScreen(data.user.role === "ADMIN" ? "dashboard" : "pos");
    setLoginPassword("");
    setNotice(`Welcome, ${data.user.full_name || data.user.username}!`);
  } catch (error) {
    setLoginError(error.message || "Unable to log in.");
  } finally {
    setLoginLoading(false);
  }
}

function handleLogout() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem("banglabiz_supershop_user");

  setAuthToken("");
  setAuthUser(null);
  setActiveScreen("pos");
  setLoginUsername("");
  setLoginPassword("");
  setCart([]);
  setDiscount("0");
  setNotice("");
  setLoginError("");
}

 const [products, setProducts] = useState([]);
 const [productsLoading, setProductsLoading] = useState(true);

 useEffect(() => {
  let cancelled = false;

  async function loadProducts() {
    try {
      const response = await fetch(`${API_URL}/products`);

      if (!response.ok) {
        throw new Error(`Products API returned ${response.status}`);
      }

      const data = await response.json();

      if (!data.success || !Array.isArray(data.products)) {
        throw new Error("Unexpected products API response.");
      }

      const liveProducts = data.products.map((product) => ({
        id: Number(product.product_id),
        name: product.product_name,
        sku: product.sku,
        barcode: product.barcode || "",
        price: Number(product.selling_price),
        taxRate: Number(product.tax_rate),
        taxStatus: product.tax_status,
        stock: Number(product.available_quantity),
        unit: product.unit,
      }));

      if (!cancelled) {
        setProducts(liveProducts);
        setProductsLoading(false);
      }
    } catch (error) {
      console.error("Failed to load products:", error);

      if (!cancelled) {
        setNotice("Could not load live products. Check that the backend is running.");
        setProductsLoading(false);
      }
    }
  }

  loadProducts();

  return () => {
    cancelled = true;
  };
 }, []);

  const [search, setSearch] = useState("");
  const [cart, setCart] = useState([]);
  const [customerMobile, setCustomerMobile] = useState("");
  const [discount, setDiscount] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
   const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return products;
    return products.filter((product) =>
      [product.name, product.sku, product.barcode].some((value) =>
        value.toLowerCase().includes(query)
      )
    );
  }, [products, search]);

  const subtotal = cart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );
  const discountAmount = Math.min(
    subtotal,
    Math.max(0, Number(discount) || 0)
  );
  const total = subtotal - discountAmount;

  function addToCart(product) {
    setNotice("");
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          setNotice("Available demo stock limit reached.");
          return current;
        }
        return current.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      if (product.stock < 1) {
        setNotice("This product is out of stock.");
        return current;
      }
      return [...current, { ...product, quantity: 1 }];
    });
  }

  function changeQuantity(productId, amount) {
    setCart((current) =>
      current
        .map((item) =>
          item.id === productId
            ? { ...item, quantity: Math.min(item.stock, item.quantity + amount) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

async function checkout() {
  if (cart.length === 0) {
    setNotice("Please add a product to the cart first.");
    return;
  }

  if (discountAmount < 0 || discountAmount > subtotal) {
    setNotice("Please enter a valid discount.");
    return;
  }

  setNotice("Processing sale...");

  try {
    const response = await fetch(`${API_URL}/sales`, {
      method: "POST",

      headers: {
         "Content-Type": "application/json",
      Authorization: `Bearer ${authToken}`,
      },

      body: JSON.stringify({
        items: cart.map((item) => ({
          product_id: item.id,
          quantity: item.quantity,
        })),
        payment_method: paymentMethod,
        discount_amount: discountAmount,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to complete sale.");
    }

    setNotice(
      `Sale completed! Invoice: ${data.sale.invoice_no} | Total: ${money(
        Number(data.sale.total_amount)
      )} | Payment: ${data.payment_method}`
    );

    setCart([]);
    setDiscount("0");

    const productsResponse = await fetch(
      `${API_URL}/products`
    );

    if (productsResponse.ok) {
      const productsData = await productsResponse.json();

      if (productsData.success && Array.isArray(productsData.products)) {
        setProducts(
          productsData.products.map((product) => ({
            id: Number(product.product_id),
            name: product.product_name,
            sku: product.sku,
            barcode: product.barcode || "",
            price: Number(product.selling_price),
            taxRate: Number(product.tax_rate),
            taxStatus: product.tax_status,
            stock: Number(product.available_quantity),
            unit: product.unit,
          }))
        );
      }
    }
  } catch (error) {
    console.error("Checkout failed:", error);
    setNotice(`Checkout failed: ${error.message}`);
  }
}

  if (!authToken || !authUser) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          background: "#f1f5f9",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: "420px",
            padding: "32px",
            background: "#ffffff",
            borderRadius: "16px",
            boxShadow: "0 8px 30px rgba(0,0,0,0.08)",
            boxSizing: "border-box",
          }}
        >
          <h1 style={{ color: "#0f766e", marginTop: 0 }}>
            BanglaBiz Supershop
          </h1>

          <h2>Sign In</h2>
          <p style={{ color: "#64748b" }}>
            Enter your assigned username and password.
          </p>

          <form onSubmit={handleLogin}>
            <label
              htmlFor="login-username"
              style={{ display: "block", marginBottom: "8px" }}
            >
              Username
            </label>

            <input
              id="login-username"
              type="text"
              autoComplete="username"
              value={loginUsername}
              onChange={(event) => setLoginUsername(event.target.value)}
              required
              style={{
                width: "100%",
                padding: "12px",
                marginBottom: "18px",
                border: "1px solid #cbd5e1",
                borderRadius: "8px",
                boxSizing: "border-box",
              }}
            />

            <label
              htmlFor="login-password"
              style={{ display: "block", marginBottom: "8px" }}
            >
              Password
            </label>

            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={loginPassword}
              onChange={(event) => setLoginPassword(event.target.value)}
              required
              style={{
                width: "100%",
                padding: "12px",
                marginBottom: "18px",
                border: "1px solid #cbd5e1",
                borderRadius: "8px",
                boxSizing: "border-box",
              }}
            />

            {loginError && (
              <p role="alert" style={{ color: "#dc2626" }}>
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              style={{
                width: "100%",
                padding: "13px",
                background: "#0f766e",
                color: "#ffffff",
                border: "none",
                borderRadius: "8px",
                fontSize: "16px",
                fontWeight: "bold",
                cursor: loginLoading ? "wait" : "pointer",
              }}
            >
              {loginLoading ? "Signing in..." : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    );
  }


if (authUser?.role === "ADMIN" && activeScreen === "dashboard") {
  return (
    <div className="pos-app">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">B</div>
          <div>
            <h1>BanglaBiz <span>Supershop</span></h1>
            <p>Administration Dashboard</p>
          </div>
        </div>

        <div className="status">
          <span className="status-dot" />
          <span>{authUser.full_name || authUser.username} Â· ADMIN</span>
          <button
            type="button"
            onClick={handleLogout}
            style={{
              marginLeft: "12px",
              padding: "8px 14px",
              background: "#dc2626",
              color: "#ffffff",
              border: "none",
              borderRadius: "6px",
              cursor: "pointer",
            }}
          >
            Logout
          </button>
        </div>
      </header>

      <main style={{ padding: "28px" }}>
        <h2>Admin Dashboard</h2>
        <p>Welcome, {authUser.full_name || authUser.username}.</p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "20px",
            marginTop: "24px",
          }}
        >
          <div style={{ padding: "24px", background: "#ffffff", borderRadius: "12px" }}>
            <h3>Point of Sale</h3>
            <p>Open the checkout screen to process sales.</p>
            <button type="button" onClick={() => setActiveScreen("pos")}>
              Open POS
            </button>
          </div>

          <div style={{ padding: "24px", background: "#ffffff", borderRadius: "12px" }}>
            <h3>Products & Inventory</h3>
            <p>Reserved for product and stock management.</p>
          </div>

          <div style={{ padding: "24px", background: "#ffffff", borderRadius: "12px" }}>
            <h3>Sales & Reports</h3>
            <p>Reserved for sales summaries and reports.</p>
          </div>

          <div style={{ padding: "24px", background: "#ffffff", borderRadius: "12px" }}>
            <h3>User Management</h3>
            <p>Reserved for administrator account management.</p>
          </div>
        </div>
      </main>
    </div>
  );
}

return (
  <div className="pos-app">

      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">B</div>
          <div>
            <h1>BanglaBiz <span>Supershop</span></h1>
            <p>Point of Sale Â· Customer Loyalty</p>
          </div>
        </div>

<div className="status">
  <span className="status-dot" />
  <span>
    {authUser?.full_name || authUser?.username} Â· {authUser?.role}
  </span>
  {authUser?.role === "ADMIN" && (
  <button
    type="button"
    onClick={() => setActiveScreen("dashboard")}
    style={{
      marginLeft: "12px",
      padding: "8px 14px",
      background: "#2563eb",
      color: "#ffffff",
      border: "none",
      borderRadius: "6px",
      cursor: "pointer",
    }}
  >
    Back to Admin Panel
  </button>
)}
  <button
    type="button"
    onClick={handleLogout}
    style={{
      marginLeft: "12px",
      padding: "8px 14px",
      background: "#dc2626",
      color: "#ffffff",
      border: "none",
      borderRadius: "6px",
      cursor: "pointer",
    }}
  >
    Logout
  </button>
</div>

      </header>

      <main className="workspace">
        <section className="catalog-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">SALES TERMINAL</p>
              <h2>Products</h2>
              <p className="muted">Search by product, SKU, or barcode</p>
            </div>
            <span className="count-pill">{filteredProducts.length} items</span>
          </div>

          <div className="search-box">
            <span aria-hidden="true">âŒ•</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && filteredProducts.length === 1) {
                  addToCart(filteredProducts[0]);
                  setSearch("");
                }
              }}
              placeholder="Scan barcode or search products..."
              aria-label="Search products or scan barcode"
            />
            {search && (
              <button className="clear-search" onClick={() => setSearch("")}>
                Clear
              </button>
            )}
          </div>

          {productsLoading ? (
            <p>Loading live products...</p>
          ) : (
            <div className="product-grid">
              {filteredProducts.map((product) => (
                <button
                  className="product-card"
                  key={product.id}
                  onClick={() => addToCart(product)}
                  type="button"
                >
                  <div className="product-icon" aria-hidden="true">
                    {product.name === "Miniket Rice" ? "ðŸŒ¾" :
                     product.name === "Soybean Oil" ? "ðŸ«™" :
                     product.name === "Sugar" ? "ðŸš" :
                     product.name === "Fresh Milk" ? "ðŸ¥›" :
                     product.name === "Eggs" ? "ðŸ¥š" : "ðŸŸ"}
                  </div>
                  <span className="product-sku">{product.sku}</span>
                  <strong>{product.name}</strong>
                  <span className="product-price">
                       {money(product.price)} <small>/ {product.unit}</small>
                  </span>
                  <span className="stock-label">{product.stock} available</span>
                  <span className="tax-label">
                        Tax: {product.taxStatus || "UNCLASSIFIED"} ({Number(product.taxRate || 0)}%)
                  </span>
                </button>
              ))}
              {filteredProducts.length === 0 && (
                <div className="empty-products">
                  <span>âŒ•</span>
                  <strong>No matching products</strong>
                  <p>Try another name or barcode.</p>
                </div>
              )}
            </div>
          )}
        </section>

        <aside className="cart-panel">
          <div className="cart-heading">
            <div>
              <p className="eyebrow">CURRENT TRANSACTION</p>
              <h2>Shopping Cart</h2>
            </div>
            <span className="count-pill">
              {cart.reduce((sum, item) => sum + item.quantity, 0)} units
            </span>
          </div>

          <label className="field-label" htmlFor="customer-mobile">
            Customer mobile (optional)
          </label>
          <input
            id="customer-mobile"
            className="text-input"
            type="tel"
            value={customerMobile}
            onChange={(event) => setCustomerMobile(event.target.value)}
            placeholder="01XXXXXXXXX"
          />

          <div className="cart-items">
            {cart.length === 0 ? (
              <div className="empty-cart">
                <div className="empty-cart-icon">ðŸ›’</div>
                <strong>Your cart is empty</strong>
                <p>Select a product to start a sale.</p>
              </div>
            ) : (
              cart.map((item) => (
                <div className="cart-item" key={item.id}>
                  <div className="cart-item-info">
                    <strong>{item.name}</strong>
                    <span>{money(item.price)} / {item.unit}</span>
                    <span className="line-total">
                      {money(item.price * item.quantity)}
                    </span>
                  </div>
                  <div className="quantity-control">
                    <button
                      type="button"
                      aria-label={`Decrease ${item.name} quantity`}
                      onClick={() => changeQuantity(item.id, -1)}
                    >
                      âˆ’
                    </button>
                    <span>{item.quantity}</span>
                    <button
                      type="button"
                      aria-label={`Increase ${item.name} quantity`}
                      disabled={item.quantity >= item.stock}
                      onClick={() => changeQuantity(item.id, 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="totals">
            <div><span>Subtotal</span><strong>{money(subtotal)}</strong></div>
            <div className="discount-row">
              <label htmlFor="discount">Discount (à§³)</label>
              <input
                id="discount"
                type="number"
                min="0"
                max={subtotal}
                step="0.01"
                value={discount}
                onChange={(event) => setDiscount(event.target.value)}
              />
            </div>
            <div className="grand-total">
              <span>Total due</span><strong>{money(total)}</strong>
            </div>
          </div>

          <label className="field-label" htmlFor="payment-method">
            Payment method
          </label>
          <select
            id="payment-method"
            className="text-input"
            value={paymentMethod}
            onChange={(event) => setPaymentMethod(event.target.value)}
          >
            <option value="CASH">Cash</option>
            <option value="CARD">Card</option>
            <option value="BKASH">bKash</option>
            <option value="NAGAD">Nagad</option>
            <option value="OTHER">Other</option>
          </select>

          {notice && <div className="notice" role="status">{notice}</div>}

          <button
            className="checkout-button"
            type="button"
            onClick={checkout}
            disabled={productsLoading || cart.length === 0}
          >
            Complete Sale Â· {money(total)}
          </button>
          <button
            className="secondary-button"
            type="button"
            onClick={() => {
              setCart([]);
              setDiscount("0");
              setNotice("Cart cleared.");
            }}
          >
            Clear cart
          </button>
          <p className="checkout-note">
            Checkout saves a sale and updates inventory when successful.
          </p>
        </aside>
      </main>

      <footer className="footer">
       <span>Â© 2026 BanglaBiz Supershop</span>
        <span>Retail POS Â· Loyalty-ready</span>
      </footer>
    </div>
  );
}
