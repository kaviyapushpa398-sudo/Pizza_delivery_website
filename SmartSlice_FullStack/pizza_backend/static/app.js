/* ===================================================
   SmartSlice – Main Application Logic
   static/app.js
   Now talks to the Flask REST API instead of using
   hard-coded arrays / localStorage as the source of truth.
   All function names and element IDs referenced by
   index.html are kept identical — only the internals
   were rewired to fetch().
   =================================================== */

// ========================
// API CONFIG
// ========================
const API_BASE = "/api";

// ========================
// TOPPINGS LIST (client-side UI only — not persisted server-side)
// ========================
const TOPPINGS = [
  { id: "mushrooms", label: "🍄 Mushrooms" },
  { id: "onions", label: "🧅 Onions" },
  { id: "olives", label: "🫒 Olives" },
  { id: "corn", label: "🌽 Corn" },
  { id: "pepperoni", label: "🍖 Pepperoni" },
  { id: "peppers", label: "🫑 Bell Peppers" },
  { id: "jalapeños", label: "🌶 Jalapeños" },
  { id: "chicken", label: "🍗 Chicken" }
];

// ========================
// INVENTORY DATA (kept local — no inventory table in the DB spec)
// ========================
let inventory = [
  { id: 1, name: "Mozzarella Cheese", icon: "🧀", current: 85, max: 100, unit: "kg", threshold: 20 },
  { id: 2, name: "Tomato Sauce", icon: "🍅", current: 12, max: 60, unit: "L", threshold: 15 },
  { id: 3, name: "Pizza Dough", icon: "🫓", current: 45, max: 100, unit: "units", threshold: 20 },
  { id: 4, name: "Pepperoni", icon: "🍖", current: 8, max: 40, unit: "kg", threshold: 10 },
  { id: 5, name: "Mushrooms", icon: "🍄", current: 22, max: 30, unit: "kg", threshold: 8 },
  { id: 6, name: "Bell Peppers", icon: "🫑", current: 18, max: 25, unit: "kg", threshold: 7 },
  { id: 7, name: "Chicken", icon: "🍗", current: 30, max: 50, unit: "kg", threshold: 12 },
  { id: 8, name: "Olive Oil", icon: "🫙", current: 15, max: 20, unit: "L", threshold: 5 },
  { id: 9, name: "Basil", icon: "🌿", current: 3, max: 10, unit: "kg", threshold: 2 },
  { id: 10, name: "Cheddar Cheese", icon: "🧀", current: 24, max: 40, unit: "kg", threshold: 10 }
];

// ========================
// APPLICATION STATE
// ========================
let currentUser = null;              // Logged-in user object { user_id, full_name, email, role, ... }
let authToken = null;                // JWT returned by /api/auth/login
let PIZZAS = [];                     // Loaded from GET /api/pizzas
let cart = [];                       // Loaded from GET /api/cart  (each item has cart_id from the DB)
let adminOrders = [];                // Loaded from GET /api/admin/orders (admin dashboard only)
let currentPizza = null;             // Pizza being customized
let customization = {                // Current customization selections
  size: "Small",
  sizeExtra: 0,
  sauce: "Classic Tomato",
  cheese: "Mozzarella",
  toppings: [],
  qty: 1
};
let selectedPayment = "card";        // Selected payment method
let currentOrderId = null;           // Last placed order ID
let trackingInterval = null;         // Interval for tracking simulation
let currentTrackingStep = 0;         // Current tracking step index
let discount = 0;

// ========================
// API HELPER
// ========================

/**
 * Thin wrapper around fetch() that adds the JSON content-type,
 * attaches the JWT (if logged in), and normalizes error handling.
 */
async function api(path, { method = "GET", body = null, auth = true } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth && authToken) headers["Authorization"] = `Bearer ${authToken}`;

  let res, data;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined
    });
  } catch (networkErr) {
    showToast("Cannot reach the server. Is the Flask backend running?", "error");
    throw networkErr;
  }

  try {
    data = await res.json();
  } catch (_) {
    data = { success: false, message: "Unexpected server response" };
  }

  if (!res.ok) {
    if (res.status === 401) {
      showToast(data.message || "Please log in again", "error");
      logout();
    }
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data;
}

// ========================
// PAGE NAVIGATION
// ========================

/**
 * Shows a specific page and hides all others.
 * Also handles navbar visibility and active link states.
 */
function showPage(pageId) {
  // Hide all pages
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  // Show requested page
  const page = document.getElementById(`page-${pageId}`);
  if (page) page.classList.add('active');

  // Hide navbar on auth pages
  const noNavPages = ['login', 'register'];
  document.getElementById('navbar').style.display =
    noNavPages.includes(pageId) ? 'none' : 'flex';

  // Update active nav link
  document.querySelectorAll('.nav-links a').forEach(a => a.classList.remove('active'));
  const navLink = document.getElementById(`nav-${pageId}`);
  if (navLink) navLink.classList.add('active');

  // Run page-specific setup
  if (pageId === 'menu') renderMenu('all');
  if (pageId === 'cart') loadCart();
  if (pageId === 'checkout') renderCheckout();
  if (pageId === 'admin') renderAdmin();
  if (pageId === 'tracking') startTracking();

  // Scroll to top
  window.scrollTo(0, 0);
}

// ========================
// AUTHENTICATION
// ========================

/**
 * Log in against the Flask API and store the JWT + user profile.
 */
async function login() {
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;

  if (!email || !password) {
    showToast('Please enter email and password', 'error');
    return;
  }

  try {
    const data = await api('/auth/login', { method: 'POST', auth: false, body: { email, password } });

    authToken = data.token;
    currentUser = data.user;
    localStorage.setItem('ss_token', authToken);
    localStorage.setItem('ss_currentUser', JSON.stringify(currentUser));

    document.getElementById('navUserName').textContent = `👤 ${currentUser.full_name}`;
    showToast(`Welcome back, ${currentUser.full_name}! 🍕`, 'success');
    await loadPizzas();
    showPage('home');
  } catch (err) {
    showToast(err.message || 'Invalid email or password', 'error');
  }
}

/**
 * Register a new user via the Flask API.
 */
async function register() {
  const first = document.getElementById('regFirst').value.trim();
  const last = document.getElementById('regLast').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const password = document.getElementById('regPassword').value;

  if (!first || !email || !password) {
    showToast('Please fill all required fields', 'error');
    return;
  }
  if (password.length < 6) {
    showToast('Password must be at least 6 characters', 'error');
    return;
  }

  try {
    await api('/auth/register', {
      method: 'POST',
      auth: false,
      body: { full_name: `${first} ${last}`.trim(), email, password }
    });
    showToast('Account created! Please sign in.', 'success');
    showPage('login');
  } catch (err) {
    showToast(err.message || 'Registration failed', 'error');
  }
}

/**
 * Log out the current user.
 */
function logout() {
  currentUser = null;
  authToken = null;
  cart = [];
  localStorage.removeItem('ss_currentUser');
  localStorage.removeItem('ss_token');
  showToast('Logged out successfully', 'info');
  showPage('login');
}

/**
 * Toggle password visibility on input fields.
 */
function togglePassword(inputId, iconId) {
  const input = document.getElementById(inputId);
  const icon = document.getElementById(iconId);
  if (input.type === 'password') {
    input.type = 'text';
    icon.classList.replace('fa-eye', 'fa-eye-slash');
  } else {
    input.type = 'password';
    icon.classList.replace('fa-eye-slash', 'fa-eye');
  }
}

// ========================
// MENU RENDERING
// ========================

/**
 * Fetch the pizza catalog from the API and cache it locally.
 */
async function loadPizzas() {
  try {
    const data = await api('/pizzas', { auth: false });
    PIZZAS = data.pizzas.map(mapApiPizza);
  } catch (err) {
    showToast('Could not load the menu from the server', 'error');
    PIZZAS = [];
  }
}

/**
 * Convert the API's pizza shape into the shape the existing UI expects
 * (id, name, desc, price, emoji, category, tags, badge).
 */
function mapApiPizza(p) {
  return {
    id: p.pizza_id,
    name: p.pizza_name,
    desc: p.description || '',
    price: p.price,
    emoji: p.image || '🍕',
    category: p.category_name,
    tags: [p.category_name === 'veg' ? 'Vegetarian' : p.category_name === 'non-veg' ? 'Non-Veg' : 'Special'],
    badge: p.badge,
    availability: p.availability
  };
}

/**
 * Render pizza cards based on category filter.
 * category: 'all' | 'veg' | 'non-veg' | 'special'
 */
function renderMenu(category) {
  const grid = document.getElementById('menuGrid');
  const filtered = (category === 'all'
    ? PIZZAS
    : PIZZAS.filter(p => p.category === category)
  ).filter(p => p.availability !== false);

  grid.innerHTML = filtered.map(pizza => `
    <div class="pizza-card" onclick="openCustomModal(${pizza.id})">
      <div class="pizza-img-wrap">
        <span style="position:relative;z-index:1;">${pizza.emoji}</span>
        ${pizza.badge ? `<div class="pizza-badge">${pizza.badge}</div>` : ''}
      </div>
      <div class="pizza-card-body">
        <div class="pizza-name">${pizza.name}</div>
        <div class="pizza-desc">${pizza.desc}</div>
        <div class="pizza-tags">
          ${pizza.tags.map(t => `<span class="pizza-tag">${t}</span>`).join('')}
        </div>
        <div class="pizza-footer">
          <div class="pizza-price">₹${pizza.price}<span>/pizza</span></div>
          <button class="add-cart-btn" onclick="event.stopPropagation(); openCustomModal(${pizza.id})">
            + Add
          </button>
        </div>
      </div>
    </div>
  `).join('');

  if (filtered.length === 0) {
    grid.innerHTML = `<p style="color:var(--text-muted);grid-column:1/-1;text-align:center;">No pizzas found.</p>`;
  }
}

/**
 * Filter menu by category — updates active filter button.
 */
function filterMenu(category, btn) {
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderMenu(category);
}

/**
 * Search pizzas via GET /api/pizzas/search?q=...
 * (Hook this up to a search input if/when one is added to the UI;
 * exposed globally so it can be wired to any future search box.)
 */
async function searchPizzas(query) {
  if (!query || !query.trim()) {
    renderMenu('all');
    return;
  }
  try {
    const data = await api(`/pizzas/search?q=${encodeURIComponent(query.trim())}`, { auth: false });
    const grid = document.getElementById('menuGrid');
    const results = data.pizzas.map(mapApiPizza);
    grid.innerHTML = results.length
      ? results.map(pizza => `
        <div class="pizza-card" onclick="openCustomModal(${pizza.id})">
          <div class="pizza-img-wrap">
            <span style="position:relative;z-index:1;">${pizza.emoji}</span>
            ${pizza.badge ? `<div class="pizza-badge">${pizza.badge}</div>` : ''}
          </div>
          <div class="pizza-card-body">
            <div class="pizza-name">${pizza.name}</div>
            <div class="pizza-desc">${pizza.desc}</div>
            <div class="pizza-footer">
              <div class="pizza-price">₹${pizza.price}<span>/pizza</span></div>
              <button class="add-cart-btn" onclick="event.stopPropagation(); openCustomModal(${pizza.id})">+ Add</button>
            </div>
          </div>
        </div>
      `).join('')
      : `<p style="color:var(--text-muted);grid-column:1/-1;text-align:center;">No pizzas matched "${query}".</p>`;
  } catch (err) {
    showToast('Search failed', 'error');
  }
}

// ========================
// CUSTOMIZATION MODAL
// ========================

/**
 * Open the customization modal for a given pizza.
 */
function openCustomModal(pizzaId) {
  currentPizza = PIZZAS.find(p => p.id === pizzaId);
  if (!currentPizza) return;

  // Reset customization
  customization = { size: "Small", sizeExtra: 0, sauce: "Classic Tomato", cheese: "Mozzarella", toppings: [], qty: 1 };

  // Update modal header
  document.getElementById('modalPizzaName').textContent = `Customize: ${currentPizza.name}`;
  document.getElementById('previewEmoji').textContent = currentPizza.emoji;
  document.getElementById('previewName').textContent = currentPizza.name;
  document.getElementById('qtyDisplay').textContent = 1;

  // Reset size buttons
  document.querySelectorAll('.size-btn').forEach((b, i) => {
    b.classList.toggle('active', i === 0);
  });

  // Reset selects
  document.getElementById('sauceSelect').selectedIndex = 0;
  document.getElementById('cheeseSelect').selectedIndex = 0;

  // Build toppings grid
  const grid = document.getElementById('toppingsGrid');
  grid.innerHTML = TOPPINGS.map(t => `
    <button class="topping-btn" id="topping-${t.id}" onclick="toggleTopping('${t.id}', '${t.label}')">
      ${t.label}
    </button>
  `).join('');

  updatePreview();

  // Show modal
  document.getElementById('customModal').classList.add('open');
  document.body.style.overflow = 'hidden';
}

/**
 * Close the customization modal.
 */
function closeModal() {
  document.getElementById('customModal').classList.remove('open');
  document.body.style.overflow = '';
}

// Close modal when clicking outside
document.getElementById('customModal').addEventListener('click', function(e) {
  if (e.target === this) closeModal();
});

/**
 * Select a pizza size and update the price.
 */
function selectSize(btn, sizeName, extra) {
  document.querySelectorAll('.size-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  customization.size = sizeName;
  customization.sizeExtra = extra;
  updatePreview();
}

/**
 * Toggle a topping on/off.
 */
function toggleTopping(toppingId, label) {
  const btn = document.getElementById(`topping-${toppingId}`);
  const idx = customization.toppings.indexOf(toppingId);
  if (idx === -1) {
    customization.toppings.push(toppingId);
    btn.classList.add('active');
  } else {
    customization.toppings.splice(idx, 1);
    btn.classList.remove('active');
  }
  updatePreview();
}

/**
 * Update the live preview panel in the modal.
 */
function updatePreview() {
  if (!currentPizza) return;
  customization.sauce = document.getElementById('sauceSelect').value;
  customization.cheese = document.getElementById('cheeseSelect').value;

  // Calculate price (mirrors the server-side calculation in cart_routes.py)
  const cheeseExtra = customization.cheese === 'Double Mozzarella' ? 40 : 0;
  const toppingExtra = customization.toppings.length * 30;
  const totalUnit = currentPizza.price + customization.sizeExtra + cheeseExtra + toppingExtra;
  const total = totalUnit * customization.qty;

  document.getElementById('previewPrice').textContent = `₹${totalUnit}`;
  document.getElementById('modalTotal').textContent = `₹${total}`;

  // Build selected options list
  const optDisplay = document.getElementById('selectedOptionsDisplay');
  optDisplay.innerHTML = `
    <div class="selected-option-item"><span>Size</span><span>${customization.size}</span></div>
    <div class="selected-option-item"><span>Sauce</span><span>${customization.sauce}</span></div>
    <div class="selected-option-item"><span>Cheese</span><span>${customization.cheese}</span></div>
    ${customization.toppings.length ? `
      <div class="selected-option-item">
        <span>Toppings (${customization.toppings.length})</span>
        <span style="color:var(--accent-orange)">+₹${toppingExtra}</span>
      </div>
    ` : ''}
    <div class="selected-option-item">
      <span>Qty</span><span>×${customization.qty}</span>
    </div>
  `;
}

/**
 * Change quantity in the modal (+1 or -1).
 */
function changeQty(delta) {
  customization.qty = Math.max(1, customization.qty + delta);
  document.getElementById('qtyDisplay').textContent = customization.qty;
  updatePreview();
}

/**
 * Add the customized pizza to the cart via POST /api/cart.
 */
async function addToCartFromModal() {
  if (!currentPizza) return;

  if (!currentUser || !authToken) {
    showToast('Please sign in to add items to your cart', 'error');
    closeModal();
    showPage('login');
    return;
  }

  try {
    await api('/cart', {
      method: 'POST',
      body: {
        pizza_id: currentPizza.id,
        quantity: customization.qty,
        size: customization.size,
        sauce: customization.sauce,
        cheese: customization.cheese,
        toppings: customization.toppings
      }
    });
    await loadCart();
    closeModal();
    showToast(`${currentPizza.name} added to cart! 🛒`, 'success');
  } catch (err) {
    showToast(err.message || 'Could not add to cart', 'error');
  }
}

// ========================
// CART
// ========================

/**
 * Fetch the logged-in user's cart from the API and refresh the UI.
 */
async function loadCart() {
  if (!currentUser || !authToken) {
    cart = [];
    updateCartCount();
    renderCart();
    return;
  }
  try {
    const data = await api('/cart');
    // Map API cart rows into the shape the existing render functions expect
    cart = data.cart.map(item => ({
      id: item.cart_id,               // cart_id from the DB (was Date.now() before)
      pizzaId: item.pizza_id,
      name: item.pizza_name,
      emoji: item.image || '🍕',
      size: item.size,
      sauce: item.sauce,
      cheese: item.cheese,
      toppings: item.toppings || [],
      qty: item.quantity,
      unitPrice: item.unit_price,
      totalPrice: item.subtotal
    }));
  } catch (err) {
    cart = [];
  }
  updateCartCount();
  renderCart();
}

/**
 * Update the cart count badge in the navbar.
 */
function updateCartCount() {
  const count = cart.reduce((sum, item) => sum + item.qty, 0);
  document.getElementById('cartCount').textContent = count;
}

/**
 * Render the cart page with all items and totals.
 */
function renderCart() {
  const container = document.getElementById('cartItemsContainer');

  if (cart.length === 0) {
    container.innerHTML = `
      <div class="cart-empty">
        <div class="empty-icon">🛒</div>
        <h3>Your cart is empty</h3>
        <p>Add some pizzas to get started!</p>
        <button class="btn-primary" style="margin-top:1.5rem;" onclick="showPage('menu')">
          Browse Menu
        </button>
      </div>
    `;
    updateSummary(0);
    return;
  }

  container.innerHTML = cart.map(item => `
    <div class="cart-item" id="cart-item-${item.id}">
      <div class="cart-item-emoji">${item.emoji}</div>
      <div class="cart-item-info">
        <div class="cart-item-name">${item.name}</div>
        <div class="cart-item-details">
          ${item.size} • ${item.sauce} • ${item.cheese}
          ${item.toppings.length ? ` • +${item.toppings.length} toppings` : ''}
        </div>
        <div class="cart-item-price">₹${item.totalPrice}</div>
      </div>
      <div class="cart-item-actions">
        <div class="qty-control">
          <button class="qty-btn" onclick="updateCartQty(${item.id}, -1)">−</button>
          <span class="qty-display">${item.qty}</span>
          <button class="qty-btn" onclick="updateCartQty(${item.id}, 1)">+</button>
        </div>
        <button class="remove-btn" onclick="removeFromCart(${item.id})" title="Remove">✕</button>
      </div>
    </div>
  `).join('');

  const subtotal = cart.reduce((sum, item) => sum + item.totalPrice, 0);
  updateSummary(subtotal);
}

/**
 * Update quantity of a cart item via PUT /api/cart/<id>. Remove if qty goes to 0.
 */
async function updateCartQty(itemId, delta) {
  const item = cart.find(i => i.id === itemId);
  if (!item) return;
  const newQty = item.qty + delta;
  if (newQty <= 0) {
    removeFromCart(itemId);
    return;
  }
  try {
    await api(`/cart/${itemId}`, { method: 'PUT', body: { quantity: newQty } });
    await loadCart();
  } catch (err) {
    showToast(err.message || 'Could not update cart', 'error');
  }
}

/**
 * Remove an item completely from the cart via DELETE /api/cart/<id>.
 */
async function removeFromCart(itemId) {
  try {
    await api(`/cart/${itemId}`, { method: 'DELETE' });
    await loadCart();
    showToast('Item removed from cart', 'info');
  } catch (err) {
    showToast(err.message || 'Could not remove item', 'error');
  }
}

/**
 * Update the order summary totals.
 */
function updateSummary(subtotal) {
  const delivery = subtotal > 0 ? 40 : 0;
  const tax = Math.round(subtotal * 0.05);
  const total = subtotal + delivery + tax - discount;

  document.getElementById('summarySubtotal').textContent = `₹${subtotal}`;
  document.getElementById('summaryDelivery').textContent = `₹${delivery}`;
  document.getElementById('summaryTax').textContent = `₹${tax}`;
  document.getElementById('summaryDiscount').textContent = `-₹${discount}`;
  document.getElementById('summaryTotal').textContent = `₹${total}`;
}

/**
 * Apply a promo code discount (client-side only, same as before).
 * Valid codes: PIZZA20 (20% off), FIRST50 (₹50 off)
 */
function applyPromo() {
  const code = document.getElementById('promoCode').value.trim().toUpperCase();
  const subtotal = cart.reduce((s, i) => s + i.totalPrice, 0);

  if (code === 'PIZZA20') {
    discount = Math.round(subtotal * 0.2);
    showToast('20% discount applied! 🎉', 'success');
  } else if (code === 'FIRST50') {
    discount = 50;
    showToast('₹50 discount applied! 🎉', 'success');
  } else if (code === '') {
    showToast('Please enter a promo code', 'error');
    return;
  } else {
    showToast('Invalid promo code', 'error');
    return;
  }
  updateSummary(subtotal);
}

// ========================
// CHECKOUT
// ========================

/**
 * Render checkout page with order summary.
 */
function renderCheckout() {
  const subtotal = cart.reduce((s, i) => s + i.totalPrice, 0);
  const tax = Math.round(subtotal * 0.05);
  const total = subtotal + 40 + tax - discount;

  document.getElementById('coSubtotal').textContent = `₹${subtotal}`;
  document.getElementById('coTax').textContent = `₹${tax}`;
  document.getElementById('coTotal').textContent = `₹${total}`;

  // Pre-fill user name if logged in
  if (currentUser) {
    document.getElementById('deliveryName').value = currentUser.full_name || '';
    document.getElementById('deliveryPhone').value = currentUser.phone || '';
    document.getElementById('deliveryAddress').value = currentUser.address || '';
  }

  // Show cart items in checkout summary
  const co = document.getElementById('checkoutOrderItems');
  co.innerHTML = cart.map(item => `
    <div style="display:flex;justify-content:space-between;padding:8px 0;font-size:0.9rem;border-bottom:1px solid var(--border-color);">
      <span>${item.emoji} ${item.name} × ${item.qty}</span>
      <span>₹${item.totalPrice}</span>
    </div>
  `).join('');
}

/**
 * Select a payment method — update UI.
 */
function selectPayment(el, method) {
  document.querySelectorAll('.payment-option').forEach(o => o.classList.remove('selected'));
  el.classList.add('selected');
  selectedPayment = method;

  // Show/hide card fields
  document.getElementById('cardFields').style.display = method === 'card' ? 'block' : 'none';
}

/**
 * Format card number input with spaces every 4 digits.
 */
function formatCard(input) {
  let val = input.value.replace(/\D/g, '').substring(0, 16);
  input.value = val.replace(/(.{4})/g, '$1 ').trim();
}

/**
 * Validate checkout form, then POST /api/orders to place the order.
 */
async function placeOrder() {
  if (cart.length === 0) {
    showToast('Your cart is empty!', 'error');
    return;
  }

  const name = document.getElementById('deliveryName').value.trim();
  const phone = document.getElementById('deliveryPhone').value.trim();
  const address = document.getElementById('deliveryAddress').value.trim();
  const city = document.getElementById('deliveryCity').value.trim();

  if (!name || !phone || !address || !city) {
    showToast('Please fill in all delivery details', 'error');
    return;
  }

  // Show payment loading animation
  document.getElementById('paymentLoading').classList.add('show');

  try {
    // Small delay purely for the existing "Processing payment..." animation
    await new Promise(resolve => setTimeout(resolve, 1500));

    const data = await api('/orders', {
      method: 'POST',
      body: {
        delivery_name: name,
        delivery_phone: phone,
        delivery_address: `${address}, ${city}`,
        payment_method: selectedPayment,
        discount
      }
    });

    document.getElementById('paymentLoading').classList.remove('show');

    currentOrderId = data.order.order_id;
    cart = [];
    discount = 0;
    updateCartCount();

    document.getElementById('successOrderId').textContent = `Order ID: SS-${String(currentOrderId).padStart(6, '0')}`;
    document.getElementById('paymentSuccess').classList.add('show');
  } catch (err) {
    document.getElementById('paymentLoading').classList.remove('show');
    showToast(err.message || 'Could not place order', 'error');
  }
}

/**
 * Navigate to tracking page after successful payment.
 */
function goToTracking() {
  document.getElementById('paymentSuccess').classList.remove('show');
  showPage('tracking');
}

// ========================
// ORDER TRACKING
// ========================

const TRACKING_STEPS = [
  { label: "Order Placed", emoji: "📋", delay: 0 },
  { label: "Preparing Pizza", emoji: "👨‍🍳", delay: 3000 },
  { label: "Baking in Oven", emoji: "🔥", delay: 7000 },
  { label: "Out for Delivery", emoji: "🛵", delay: 12000 },
  { label: "Delivered!", emoji: "🏠", delay: 20000 }
];

/**
 * Starts the animated order tracking simulation.
 * Uses GET /api/orders/<id> (order history / detail endpoint) to show
 * the real delivery address for the most recent order.
 */
async function startTracking() {
  if (trackingInterval) clearTimeout(trackingInterval);
  currentTrackingStep = 0;

  document.getElementById('trackingOrderId').textContent =
    currentOrderId ? `Order #SS-${String(currentOrderId).padStart(6, '0')}` : 'Order #SS-DEMO';

  // Reset all steps
  for (let i = 0; i < 5; i++) {
    const step = document.getElementById(`step-${i}`);
    step.classList.remove('done', 'active');
    document.getElementById(`step-time-${i}`).textContent = '—';
  }
  document.getElementById('progressLine').style.height = '0';

  // Pull the real order (uses the "view order history" style endpoint)
  let deliveryAddress = 'your address';
  if (currentUser && authToken) {
    try {
      let order = null;
      if (currentOrderId) {
        const data = await api(`/orders/${currentOrderId}`);
        order = data.order;
      } else {
        const data = await api('/orders');
        order = data.orders[0];
      }
      if (order) deliveryAddress = order.delivery_address;
    } catch (err) {
      // fall back to the placeholder text below
    }
  }
  document.getElementById('etaAddress').textContent = `Delivering to: ${deliveryAddress}`;

  // Progressively activate each step (visual simulation)
  TRACKING_STEPS.forEach((step, i) => {
    trackingInterval = setTimeout(() => {
      for (let j = 0; j < i; j++) {
        document.getElementById(`step-${j}`).classList.add('done');
        document.getElementById(`step-${j}`).classList.remove('active');
      }
      document.getElementById(`step-${i}`).classList.add('active');
      document.getElementById(`step-time-${i}`).textContent = new Date().toLocaleTimeString();
      document.getElementById('trackingEmoji').textContent = step.emoji;

      const remaining = TRACKING_STEPS.length - 1 - i;
      document.getElementById('etaMinutes').textContent = remaining * 5;

      const pct = (i / (TRACKING_STEPS.length - 1)) * 100;
      document.getElementById('progressLine').style.height = `${pct}%`;

      if (i === TRACKING_STEPS.length - 1) {
        document.getElementById(`step-${i}`).classList.add('done');
        document.getElementById(`step-${i}`).classList.remove('active');
        document.getElementById('etaMinutes').textContent = '0';
        showToast('🎉 Pizza delivered! Enjoy your meal!', 'success');
      }
    }, step.delay);
  });
}

// ========================
// ADMIN DASHBOARD
// ========================

/**
 * Switch between admin panel tabs.
 */
function switchAdminTab(tabId, clickedLink) {
  document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
  document.getElementById(`admin-tab-${tabId}`).classList.add('active');
  document.querySelectorAll('.admin-nav a').forEach(a => a.classList.remove('active'));
  if (clickedLink) clickedLink.classList.add('active');
}

/**
 * Render all admin content — stats, orders, inventory, menu management.
 * Requires the logged-in user to hold the 'admin' role (sign in with the
 * seeded admin@smartslice.com / Admin@123 account).
 */
async function renderAdmin() {
  if (!currentUser || currentUser.role !== 'admin') {
    showToast('Please sign in with an admin account to view this panel', 'error');
    document.getElementById('statTotalOrders').textContent = '0';
    document.getElementById('statDelivered').textContent = '0';
    document.getElementById('statPending').textContent = '0';
    document.getElementById('statRevenue').textContent = '₹0';
    document.getElementById('recentOrdersBody').innerHTML = '';
    document.getElementById('allOrdersBody').innerHTML = '';
    return;
  }

  try {
    const [statsData, ordersData] = await Promise.all([
      api('/admin/stats'),
      api('/admin/orders')
    ]);
    renderAdminStats(statsData.stats);
    adminOrders = ordersData.orders;
    renderAdminOrders();
  } catch (err) {
    showToast(err.message || 'Could not load admin data', 'error');
  }

  renderInventory();
  renderMenuManagement();
}

/**
 * Render dashboard statistics from GET /api/admin/stats.
 */
function renderAdminStats(stats) {
  document.getElementById('statTotalOrders').textContent = stats.total_orders;
  document.getElementById('statDelivered').textContent = stats.delivered;
  document.getElementById('statPending').textContent = stats.pending;
  document.getElementById('statRevenue').textContent = `₹${stats.revenue}`;

  const recentBody = document.getElementById('recentOrdersBody');
  recentBody.innerHTML = adminOrders.slice(0, 5).map(o => `
    <tr>
      <td style="font-family:var(--font-mono);font-size:0.8rem;">SS-${String(o.order_id).padStart(6,'0')}</td>
      <td>${o.customer_name || ''}</td>
      <td>${(o.items || []).length} item(s)</td>
      <td>₹${o.total_amount}</td>
      <td><span class="status-badge ${o.order_status}">${formatStatus(o.order_status)}</span></td>
      <td><button class="action-btn" onclick="cycleStatus(${o.order_id})">Update</button></td>
    </tr>
  `).join('');
}

/**
 * Render all orders in the orders management tab.
 */
function renderAdminOrders() {
  document.getElementById('ordersCount').textContent = `${adminOrders.length} orders`;
  const body = document.getElementById('allOrdersBody');
  body.innerHTML = adminOrders.map(o => `
    <tr>
      <td style="font-family:var(--font-mono);font-size:0.8rem;">SS-${String(o.order_id).padStart(6,'0')}</td>
      <td>${o.customer_name || ''}<br/><span style="color:var(--text-muted);font-size:0.78rem;">${o.phone || ''}</span></td>
      <td style="font-size:0.82rem;color:var(--text-secondary);">${o.delivery_address}</td>
      <td>${(o.items || []).length} item(s)</td>
      <td>₹${o.total_amount}</td>
      <td><span class="status-badge ${o.order_status}">${formatStatus(o.order_status)}</span></td>
      <td>
        <select class="option-select" style="padding:6px 10px;font-size:0.8rem;width:auto;"
          onchange="updateOrderStatus(${o.order_id}, this.value)">
          <option value="pending" ${o.order_status==='pending'?'selected':''}>Pending</option>
          <option value="preparing" ${o.order_status==='preparing'?'selected':''}>Preparing</option>
          <option value="baking" ${o.order_status==='baking'?'selected':''}>Baking</option>
          <option value="out-for-delivery" ${o.order_status==='out-for-delivery'?'selected':''}>Out for Delivery</option>
          <option value="delivered" ${o.order_status==='delivered'?'selected':''}>Delivered</option>
        </select>
      </td>
    </tr>
  `).join('');
}

/**
 * Update the status of a specific order via PUT /api/admin/orders/<id>/status.
 */
async function updateOrderStatus(orderId, newStatus) {
  try {
    await api(`/admin/orders/${orderId}/status`, { method: 'PUT', body: { order_status: newStatus } });
    const order = adminOrders.find(o => o.order_id === orderId);
    if (order) order.order_status = newStatus;
    const statsData = await api('/admin/stats');
    renderAdminStats(statsData.stats);
    showToast(`Order SS-${String(orderId).padStart(6,'0')} updated to ${formatStatus(newStatus)}`, 'success');
  } catch (err) {
    showToast(err.message || 'Could not update order', 'error');
  }
}

/**
 * Cycle through order statuses via the "Update" button.
 */
function cycleStatus(orderId) {
  const statusOrder = ['pending', 'preparing', 'baking', 'out-for-delivery', 'delivered'];
  const order = adminOrders.find(o => o.order_id === orderId);
  if (!order) return;
  const idx = statusOrder.indexOf(order.order_status);
  const next = statusOrder[(idx + 1) % statusOrder.length];
  updateOrderStatus(orderId, next);
}

/**
 * Convert status key to a readable label.
 */
function formatStatus(status) {
  const map = {
    'pending': '⏳ Pending',
    'preparing': '👨‍🍳 Preparing',
    'baking': '🔥 Baking',
    'out-for-delivery': '🛵 Out for Delivery',
    'delivered': '✅ Delivered'
  };
  return map[status] || status;
}

/**
 * Render inventory cards with stock level bars. (Local-only demo data —
 * there's no inventory table in the required schema.)
 */
function renderInventory() {
  const grid = document.getElementById('inventoryGrid');
  grid.innerHTML = inventory.map(item => {
    const pct = Math.round((item.current / item.max) * 100);
    const isLow = item.current <= item.threshold;
    const colorClass = pct > 50 ? 'good' : pct > 25 ? 'medium' : 'low';

    return `
      <div class="inventory-card ${isLow ? 'low' : ''}">
        <div class="inv-header">
          <span class="inv-icon">${item.icon}</span>
          ${isLow ? `<span class="inv-warning">⚠️ Low Stock</span>` : ''}
        </div>
        <div class="inv-name">${item.name}</div>
        <div class="inv-amount">${item.current} / ${item.max} ${item.unit}</div>
        <div class="inv-bar">
          <div class="inv-bar-fill ${colorClass}" style="width:${pct}%;"></div>
        </div>
        <button class="action-btn" style="width:100%;margin-top:10px;text-align:center;"
          onclick="restockItem(${item.id})">
          + Restock
        </button>
      </div>
    `;
  }).join('');
}

/**
 * Restock a single inventory item to max.
 */
function restockItem(itemId) {
  const item = inventory.find(i => i.id === itemId);
  if (item) {
    item.current = item.max;
    renderInventory();
    showToast(`${item.name} restocked to ${item.max} ${item.unit}!`, 'success');
  }
}

/**
 * Restock all inventory items at once.
 */
function restockAll() {
  inventory.forEach(item => item.current = item.max);
  renderInventory();
  showToast('All inventory restocked! ✅', 'success');
}

/**
 * Render the menu management table in admin, backed by PIZZAS (from the API).
 */
function renderMenuManagement() {
  const body = document.getElementById('menuMgmtBody');
  body.innerHTML = PIZZAS.map(p => `
    <tr>
      <td>
        <span style="font-size:1.5rem;margin-right:8px;">${p.emoji}</span>
        <strong>${p.name}</strong>
      </td>
      <td><span class="pizza-tag">${p.category}</span></td>
      <td>₹${p.price}</td>
      <td><span class="status-badge ${p.availability ? 'delivered' : 'cancelled'}">${p.availability ? '✅ Active' : '🚫 Disabled'}</span></td>
      <td>
        <button class="action-btn" onclick="editPizza(${p.id})">Edit</button>
        <button class="action-btn" style="margin-left:4px;" onclick="togglePizzaAvailability(${p.id})">${p.availability ? 'Disable' : 'Enable'}</button>
        <button class="action-btn" style="margin-left:4px;" onclick="deletePizza(${p.id})">Delete</button>
      </td>
    </tr>
  `).join('');
}

/**
 * Add a new pizza via POST /api/admin/pizzas.
 * Uses lightweight prompts so the existing menu-management UI doesn't
 * need any new modal markup added to index.html.
 */
async function addPizza() {
  const pizza_name = prompt('Pizza name:');
  if (!pizza_name) return;
  const price = prompt('Price (₹):', '299');
  if (!price) return;
  const category_name = prompt('Category (veg / non-veg / special):', 'veg');
  const description = prompt('Description (optional):', '') || '';
  const image = prompt('Emoji (optional):', '🍕') || '🍕';

  try {
    await api('/admin/pizzas', {
      method: 'POST',
      body: { pizza_name, price, category_name, description, image }
    });
    showToast('Pizza added!', 'success');
    await loadPizzas();
    renderMenuManagement();
  } catch (err) {
    showToast(err.message || 'Could not add pizza', 'error');
  }
}

/**
 * Edit an existing pizza via PUT /api/admin/pizzas/<id>.
 */
async function editPizza(pizzaId) {
  const pizza = PIZZAS.find(p => p.id === pizzaId);
  if (!pizza) return;

  const pizza_name = prompt('Pizza name:', pizza.name);
  if (!pizza_name) return;
  const price = prompt('Price (₹):', pizza.price);
  if (!price) return;

  try {
    await api(`/admin/pizzas/${pizzaId}`, { method: 'PUT', body: { pizza_name, price } });
    showToast('Pizza updated!', 'success');
    await loadPizzas();
    renderMenuManagement();
  } catch (err) {
    showToast(err.message || 'Could not update pizza', 'error');
  }
}

/**
 * Toggle a pizza's availability via PUT /api/admin/pizzas/<id>.
 */
async function togglePizzaAvailability(pizzaId) {
  const pizza = PIZZAS.find(p => p.id === pizzaId);
  if (!pizza) return;
  try {
    await api(`/admin/pizzas/${pizzaId}`, { method: 'PUT', body: { availability: !pizza.availability } });
    await loadPizzas();
    renderMenuManagement();
    showToast(`${pizza.name} ${pizza.availability ? 'disabled' : 'enabled'}`, 'info');
  } catch (err) {
    showToast(err.message || 'Could not update pizza', 'error');
  }
}

/**
 * Delete a pizza via DELETE /api/admin/pizzas/<id>.
 */
async function deletePizza(pizzaId) {
  const pizza = PIZZAS.find(p => p.id === pizzaId);
  if (!pizza) return;
  if (!confirm(`Delete "${pizza.name}"? This cannot be undone.`)) return;

  try {
    await api(`/admin/pizzas/${pizzaId}`, { method: 'DELETE' });
    showToast('Pizza deleted', 'info');
    await loadPizzas();
    renderMenuManagement();
  } catch (err) {
    showToast(err.message || 'Could not delete pizza', 'error');
  }
}

// ========================
// TOAST NOTIFICATIONS
// ========================

/**
 * Show a brief toast notification at the bottom right.
 * type: 'success' | 'error' | 'info'
 */
function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type]}</span> ${message}`;
  container.appendChild(toast);

  // Auto-remove after 3 seconds
  setTimeout(() => {
    toast.style.animation = 'slide-in-toast 0.3s ease reverse';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// ========================
// INITIALIZATION
// ========================

/**
 * App startup — check for existing session, load the menu from the API.
 */
async function initApp() {
  // Build topping buttons for modal
  const grid = document.getElementById('toppingsGrid');
  grid.innerHTML = TOPPINGS.map(t => `
    <button class="topping-btn" id="topping-${t.id}" onclick="toggleTopping('${t.id}', '${t.label}')">
      ${t.label}
    </button>
  `).join('');

  await loadPizzas();

  // Check for saved login session
  const savedToken = localStorage.getItem('ss_token');
  const savedUser = localStorage.getItem('ss_currentUser');
  if (savedToken && savedUser) {
    authToken = savedToken;
    currentUser = JSON.parse(savedUser);
    document.getElementById('navUserName').textContent = `👤 ${currentUser.full_name}`;
    await loadCart();
    showPage('home');
  } else {
    showPage('login');
  }
}

// Run app when DOM is ready
document.addEventListener('DOMContentLoaded', initApp);
