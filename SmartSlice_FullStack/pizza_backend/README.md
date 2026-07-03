# SmartSlice – Full-Stack Pizza Delivery App

Your original HTML/CSS/JS frontend, now backed by a real **Flask + MySQL** REST API.
The UI/design was **not changed** — only `app.js` was rewired to call the API instead
of `localStorage`, and one button (`+ Add Pizza`) was pointed at the new admin API.

---

## 1. Project Structure

```
pizza_backend/
├── app.py                  # Flask entry point (run this)
├── config.py                # Reads .env, builds the SQLAlchemy connection string
├── extensions.py            # db / jwt / cors singletons
├── requirements.txt
├── .env.example              # copy to .env and fill in your MySQL password
│
├── database/
│   ├── schema.sql            # CREATE TABLE statements (run first)
│   └── seed.sql               # sample pizzas + categories + admin/demo users
│
├── models/                   # SQLAlchemy ORM models (one file per table)
│   ├── user.py  category.py  pizza.py  cart.py
│   └── order.py  order_item.py  payment.py  admin.py  contact_message.py
│
├── routes/                   # Flask blueprints = REST endpoints
│   ├── auth_routes.py         # /api/auth/register, /api/auth/login
│   ├── pizza_routes.py        # /api/pizzas, /api/pizzas/search, admin pizza CRUD
│   ├── cart_routes.py         # /api/cart (GET/POST/PUT/DELETE)
│   ├── order_routes.py        # /api/orders (place order, history, detail)
│   ├── admin_routes.py        # /api/admin/orders, /api/admin/stats
│   └── contact_routes.py      # /api/contact (optional)
│
├── utils/
│   ├── validators.py          # email/phone/password/required-field checks
│   └── decorators.py          # @admin_required JWT role guard
│
├── static/
│   ├── style.css              # ← your original CSS, untouched
│   └── app.js                 # ← your original JS, rewired to fetch() the API
│
└── templates/
    └── index.html             # ← your original HTML, untouched (1 button rewired)
```

## 2. Where each new file goes

Everything above lives inside one new top-level folder, `pizza_backend/`, which
replaces your old `Pizza Delivery/` folder. Your original three files map onto it like this:

| Original file        | New location                     | Changed? |
|-----------------------|-----------------------------------|----------|
| `index.html`          | `pizza_backend/templates/index.html` | 1 line (`+ Add Pizza` button now calls the real API) |
| `style.css`           | `pizza_backend/static/style.css`  | No |
| `app.js`               | `pizza_backend/static/app.js`     | Yes — internals rewired to `fetch()` the API; every function name and every element ID it touches is unchanged |

## 3. Setup

### a) Install MySQL and create the database
```bash
mysql -u root -p < database/schema.sql
mysql -u root -p pizza_delivery_db < database/seed.sql
```

### b) Configure environment
```bash
cp .env.example .env
# edit .env and set DB_PASSWORD to your MySQL root password
```

### c) Install Python dependencies
```bash
cd pizza_backend
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### d) Run the app
```bash
python app.py
```
Visit **http://localhost:5000** — this serves your exact original UI, now talking to MySQL.

## 4. Test accounts (from seed.sql)

| Role     | Email                  | Password   |
|----------|-------------------------|------------|
| Admin    | admin@smartslice.com    | Admin@123  |
| Customer | demo@smartslice.com     | demo123    |

Log in with the admin account, then click **Admin** in the navbar to manage orders and the menu.

## 5. REST API Reference

| Method | Endpoint                              | Auth        | Purpose |
|--------|-----------------------------------------|-------------|---------|
| POST   | `/api/auth/register`                    | none        | Create a customer account |
| POST   | `/api/auth/login`                       | none        | Log in, returns a JWT |
| GET    | `/api/pizzas?category=veg`              | none        | List pizzas (optional category filter) |
| GET    | `/api/pizzas/search?q=...`              | none        | Search pizzas by name/description |
| GET    | `/api/pizzas/<id>`                      | none        | Single pizza |
| GET    | `/api/categories`                       | none        | List categories |
| GET    | `/api/cart`                              | JWT         | View your cart |
| POST   | `/api/cart`                              | JWT         | Add item to cart |
| PUT    | `/api/cart/<cart_id>`                    | JWT         | Update quantity |
| DELETE | `/api/cart/<cart_id>`                    | JWT         | Remove item |
| DELETE | `/api/cart`                              | JWT         | Clear cart |
| POST   | `/api/orders`                            | JWT         | Place an order from the cart |
| GET    | `/api/orders`                            | JWT         | Your order history |
| GET    | `/api/orders/<id>`                       | JWT         | Order detail (owner or admin) |
| POST   | `/api/admin/pizzas`                      | JWT + admin | Add a pizza |
| PUT    | `/api/admin/pizzas/<id>`                 | JWT + admin | Edit a pizza |
| DELETE | `/api/admin/pizzas/<id>`                 | JWT + admin | Delete a pizza |
| GET    | `/api/admin/orders`                      | JWT + admin | All orders |
| PUT    | `/api/admin/orders/<id>/status`          | JWT + admin | Update order status |
| GET    | `/api/admin/stats`                       | JWT + admin | Dashboard numbers |
| POST   | `/api/contact`                           | none        | Optional contact form |

Send the JWT as `Authorization: Bearer <token>` (already handled for you in `app.js`'s `api()` helper).

## 6. Security notes

- Passwords are hashed with `werkzeug.security` (PBKDF2-SHA256) — never stored in plain text.
- All write endpoints validate required fields and reject malformed input (400 responses).
- Cart/order prices are **recalculated server-side** from the pizza's DB price, so a
  tampered client request can't discount an order.
- Admin routes are protected by a JWT role claim checked with `@admin_required`.

## 7. Notes on the schema

The 7 core tables you listed (`users`, `categories`, `pizzas`, `cart`, `orders`,
`order_items`, `payments`) plus `admin` and `contact_messages` are all implemented
exactly as specified, with a few small **additive, nullable** columns needed to keep
the existing pizza-customization UI (size/sauce/cheese/toppings) fully working:

- `cart.customization`, `order_items.customization` — JSON snapshot of size/sauce/cheese/toppings
- `orders.delivery_name`, `orders.delivery_phone` — from the checkout form
- `payments.amount` — mirrors the order total for a self-contained payment record
- `pizzas.badge` — small UI badge text (e.g. "Bestseller") used by the existing menu cards

No required column from your spec was removed or renamed.
