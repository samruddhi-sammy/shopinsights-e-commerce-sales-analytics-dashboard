"""ShopInsights Phase 3: Flask APIs backed by SQLite."""

from pathlib import Path
import sqlite3
from werkzeug.security import generate_password_hash, check_password_hash
from flask import Flask, jsonify, send_from_directory, request, session, redirect,Response
import csv 
import io


BASE_DIR = Path(__file__).resolve().parent
DATABASE = BASE_DIR / "shopinsights.db"

# The existing frontend lives in the project root, so Flask serves that folder.
app = Flask(__name__, static_folder=str(BASE_DIR), static_url_path="")
app.secret_key = "shopinsights-secret-key"
PROTECTED_PAGES = {
    "/dashboard.html",
    "/sales.html",
    "/products.html",
    "/customers.html",
    "/reports.html",
}

def get_db():
    """Return a connection whose rows behave like dictionaries."""
    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    return connection


def as_dicts(rows):
    """Convert SQLite rows into values Flask can encode as JSON."""
    return [dict(row) for row in rows]

def create_user(full_name, email, username, password):
    """Create a new user with a hashed password."""
    connection = get_db()
    cursor = connection.cursor()

    password_hash = generate_password_hash(password)

    cursor.execute(
        """
        INSERT INTO users
        (full_name, email, username, password_hash)
        VALUES (?, ?, ?, ?)
        """,
        (full_name, email, username, password_hash)
    )

    connection.commit()
    connection.close()


def get_user(username):
    """Find a user by username."""
    connection = get_db()
    cursor = connection.cursor()

    user = cursor.execute(
        "SELECT * FROM users WHERE username = ?",
        (username,)
    ).fetchone()

    connection.close()
    return user

def initialize_database():
    """Create the requested tables and seed them once with learning data."""
    connection = get_db()
    cursor = connection.cursor()
    cursor.executescript(
        """
        CREATE TABLE IF NOT EXISTS sales (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_date TEXT NOT NULL,
            product_name TEXT NOT NULL,
            category TEXT NOT NULL,
            quantity INTEGER NOT NULL,
            revenue REAL NOT NULL
        );
        CREATE TABLE IF NOT EXISTS customers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            customer_name TEXT NOT NULL,
            join_date TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            product_name TEXT NOT NULL,
            category TEXT NOT NULL,
            price REAL NOT NULL
        );
        """
    )

    # Checking row counts prevents duplicate records after a server restart.
    if cursor.execute("SELECT COUNT(*) FROM products").fetchone()[0] == 0:
        cursor.executemany(
            "INSERT INTO products (product_name, category, price) VALUES (?, ?, ?)",
            [
                ("Classic Sneakers", "Footwear", 64.00),
                ("Wireless Headphones", "Electronics", 89.50),
                ("Canvas Weekender", "Accessories", 74.00),
                ("Minimal Desk Lamp", "Home", 48.00),
                ("Linen Overshirt", "Fashion", 58.00),
                ("Smart Fitness Band", "Electronics", 79.00),
                ("Ceramic Planter", "Home", 36.00),
                ("Everyday Backpack", "Accessories", 68.00),
            ],
        )

    if cursor.execute("SELECT COUNT(*) FROM customers").fetchone()[0] == 0:
        cursor.executemany(
            "INSERT INTO customers (customer_name, join_date) VALUES (?, ?)",
            [
                ("Olivia Martin", "2025-01-14"), ("Noah Williams", "2025-03-02"),
                ("Emma Davis", "2025-07-18"), ("Liam Brown", "2025-11-26"),
                ("Ava Wilson", "2026-01-09"), ("Ethan Moore", "2026-02-21"),
                ("Mia Taylor", "2026-03-15"), ("Lucas Anderson", "2026-04-06"),
                ("Sophia Thomas", "2026-04-28"), ("James Jackson", "2026-05-11"),
                ("Isabella White", "2026-05-29"), ("Henry Harris", "2026-06-08"),
            ],
        )

    if cursor.execute("SELECT COUNT(*) FROM sales").fetchone()[0] == 0:
        cursor.executemany(
            """INSERT INTO sales
               (order_date, product_name, category, quantity, revenue)
               VALUES (?, ?, ?, ?, ?)""",
            [
                ("2026-01-08", "Classic Sneakers", "Footwear", 4, 256.00),
                ("2026-01-19", "Minimal Desk Lamp", "Home", 3, 144.00),
                ("2026-02-04", "Wireless Headphones", "Electronics", 5, 447.50),
                ("2026-02-22", "Linen Overshirt", "Fashion", 4, 232.00),
                ("2026-03-03", "Canvas Weekender", "Accessories", 3, 222.00),
                ("2026-03-18", "Smart Fitness Band", "Electronics", 6, 474.00),
                ("2026-03-27", "Classic Sneakers", "Footwear", 5, 320.00),
                ("2026-04-05", "Ceramic Planter", "Home", 7, 252.00),
                ("2026-04-16", "Everyday Backpack", "Accessories", 4, 272.00),
                ("2026-04-29", "Linen Overshirt", "Fashion", 6, 348.00),
                ("2026-05-07", "Wireless Headphones", "Electronics", 7, 626.50),
                ("2026-05-14", "Classic Sneakers", "Footwear", 8, 512.00),
                ("2026-05-21", "Minimal Desk Lamp", "Home", 5, 240.00),
                ("2026-05-30", "Canvas Weekender", "Accessories", 6, 444.00),
                ("2026-06-02", "Smart Fitness Band", "Electronics", 4, 316.00),
                ("2026-06-05", "Linen Overshirt", "Fashion", 5, 290.00),
                ("2026-06-08", "Everyday Backpack", "Accessories", 3, 204.00),
                ("2026-06-11", "Ceramic Planter", "Home", 8, 288.00),
                ("2026-06-13", "Wireless Headphones", "Electronics", 3, 268.50),
                ("2026-06-15", "Classic Sneakers", "Footwear", 6, 384.00),
                ("2026-06-16", "Minimal Desk Lamp", "Home", 4, 192.00),
                ("2026-06-17", "Linen Overshirt", "Fashion", 7, 406.00),
                ("2026-06-18", "Canvas Weekender", "Accessories", 2, 148.00),
                ("2026-06-19", "Wireless Headphones", "Electronics", 2, 179.00),
            ],
        )
    connection.commit()
    connection.close()


# Initialize during import as well as direct execution. This means both
# `python app.py` and `flask --app app run` prepare the database automatically.
initialize_database()


def add_customer_details(sales, customers):
    """Add display-only customer names and statuses to sales API records."""
    for sale in sales:
        sale["customer_name"] = customers[(sale["id"] - 1) % len(customers)]["customer_name"]
        sale["status"] = "Processing" if sale["id"] % 4 == 0 else "Completed"
    return sales

def is_logged_in():
    """Check if a user session exists."""
    return "user_id" in session

@app.before_request
def protect_pages():

    print("PATH:", request.path)

    if (
        request.path in PROTECTED_PAGES
        and not is_logged_in()
    ):
        return redirect("/login.html")

@app.route("/")
def landing_page():
    return send_from_directory(BASE_DIR, "index.html")

@app.route("/register", methods=["POST"])
def register():
    """Register a new user."""

    data = request.get_json()

    try:
        create_user(
            data["full_name"],
            data["email"],
            data["username"],
            data["password"]
        )

        return jsonify({
            "success": True,
            "message": "User registered successfully"
        })

    except sqlite3.IntegrityError:
        return jsonify({
            "success": False,
            "message": "Username or email already exists"
        }), 400
    
@app.route("/login", methods=["POST"])
def login():
    """Login an existing user."""

    data = request.get_json()

    user = get_user(data["username"])

    if user and check_password_hash(
        user["password_hash"],
        data["password"]
    ):
        session["user_id"] = user["id"]
        session["username"] = user["username"]

        return jsonify({
            "success": True,
            "message": "Login successful"
        })

    return jsonify({
        "success": False,
        "message": "Invalid username or password"
    }), 401

@app.route("/logout")
def logout():
    """Log out the current user."""

    session.clear()
    return redirect("/login.html")

@app.route("/login.html")
def login_page():
    return send_from_directory(BASE_DIR, "login.html")

@app.route("/register.html")
def register_page():
    return send_from_directory(BASE_DIR, "register.html")

@app.get("/api/dashboard")
def dashboard_api():
    connection = get_db()
    totals = connection.execute(
        """SELECT ROUND(SUM(revenue), 2) revenue, COUNT(*) orders,
                  ROUND(AVG(revenue), 2) average_order FROM sales"""
    ).fetchone()
    monthly = as_dicts(connection.execute(
        """SELECT strftime('%Y-%m', order_date) month,
                  ROUND(SUM(revenue), 2) revenue
           FROM sales GROUP BY month ORDER BY month"""
    ).fetchall())
    categories = as_dicts(connection.execute(
        """SELECT category, ROUND(SUM(revenue), 2) revenue
           FROM sales GROUP BY category ORDER BY revenue DESC"""
    ).fetchall())
    recent = as_dicts(connection.execute(
        "SELECT * FROM sales ORDER BY order_date DESC, id DESC LIMIT 5"
    ).fetchall())
    customers = as_dicts(connection.execute("SELECT * FROM customers ORDER BY id").fetchall())
    connection.close()
    return jsonify({
        "kpis": {
            "total_revenue": totals["revenue"], "total_orders": totals["orders"],
            "customers": len(customers), "average_order": totals["average_order"],
        },
        "monthly_revenue": monthly, "categories": categories,
        "recent_orders": add_customer_details(recent, customers),
    })


@app.get("/api/sales")
def sales_api():
    connection = get_db()
    totals = connection.execute(
        """SELECT ROUND(SUM(revenue), 2) gross_sales, COUNT(*) orders,
                  ROUND(AVG(revenue), 2) average_order FROM sales"""
    ).fetchone()
    daily = as_dicts(connection.execute(
        """SELECT order_date, ROUND(SUM(revenue), 2) revenue FROM sales
           WHERE order_date >= '2026-06-13'
           GROUP BY order_date ORDER BY order_date"""
    ).fetchall())
    transactions = as_dicts(connection.execute(
        "SELECT * FROM sales ORDER BY order_date DESC, id DESC"
    ).fetchall())
    customers = as_dicts(connection.execute("SELECT * FROM customers ORDER BY id").fetchall())
    connection.close()
    return jsonify({
        "metrics": {
            "gross_sales": totals["gross_sales"], "refunds": 0,
            "net_orders": totals["orders"], "average_order": totals["average_order"],
        },
        "daily_sales": daily,
        "channels": [
            {"name": "Online store", "percentage": 58},
            {"name": "Marketplace", "percentage": 24},
            {"name": "Social commerce", "percentage": 12},
            {"name": "Other", "percentage": 6},
        ],
        "transactions": add_customer_details(transactions, customers),
    })


@app.get("/api/products")
def products_api():
    connection = get_db()
    products = as_dicts(connection.execute(
        """SELECT p.id, p.product_name, p.category, p.price,
                  COALESCE(SUM(s.quantity), 0) units_sold,
                  ROUND(COALESCE(SUM(s.revenue), 0), 2) revenue
           FROM products p LEFT JOIN sales s ON s.product_name = p.product_name
           GROUP BY p.id ORDER BY revenue DESC"""
    ).fetchall())
    categories = as_dicts(connection.execute(
        """SELECT category, ROUND(SUM(revenue), 2) revenue
           FROM sales GROUP BY category ORDER BY revenue DESC"""
    ).fetchall())
    connection.close()
    for index, product in enumerate(products):
        product["stock_status"] = "Low stock" if index in (2, 6) else "In stock"
    return jsonify({
        "metrics": {
            "active_products": len(products),
            "best_seller_revenue": products[0]["revenue"] if products else 0,
            "low_stock": 2, "sell_through_rate": 72.4,
        },
        "categories": categories,
        "inventory": {"in_stock": len(products) - 2, "low_stock": 2, "out_of_stock": 0},
        "products": products,
    })


@app.get("/api/customers")
def customers_api():
    connection = get_db()

    customers = as_dicts(
        connection.execute(
            "SELECT * FROM customers ORDER BY id"
        ).fetchall()
    )

    sales = as_dicts(
        connection.execute(
            "SELECT * FROM sales ORDER BY id"
        ).fetchall()
    )

    for customer in customers:
        customer.update({
            "orders": 0,
            "total_spent": 0,
            "last_order": None
        })

    for sale in sales:
        customer = customers[(sale["id"] - 1) % len(customers)]
        customer["orders"] += 1
        customer["total_spent"] += sale["revenue"]
        customer["last_order"] = sale["order_date"]

    for index, customer in enumerate(customers):

        customer["total_spent"] = round(
            customer["total_spent"], 2
        )

        if index < 6:
            customer["segment"] = "Loyal"

        elif index < 10:
            customer["segment"] = "Active"

        else:
            customer["segment"] = "New"

    growth = as_dicts(connection.execute(
        """SELECT strftime('%Y-%m', join_date) month,
                  COUNT(*) customers
           FROM customers
           WHERE join_date >= '2026-01-01'
           GROUP BY month
           ORDER BY month"""
    ).fetchall())

    connection.close()

    revenue = sum(
        customer["total_spent"] for customer in customers
    )

    repeat = sum(
        customer["orders"] > 1 for customer in customers
    )

    return jsonify({
        "metrics": {
            "total_customers": len(customers),
            "new_customers":
                sum(c["join_date"] >= "2026-01-01"
                    for c in customers),
            "repeat_rate":
                round(repeat / len(customers) * 100, 1),
            "lifetime_value":
                round(revenue / len(customers), 2),
        },

        "growth": growth,

        "segments": {
            name: sum(
                c["segment"] == name
                for c in customers
            )
            for name in ("Loyal", "Active", "New")
        },

        "customers": sorted(
            customers,
            key=lambda item: item["total_spent"],
            reverse=True
        ),
    })
@app.route("/api/export/sales")
def export_sales():

    conn = get_db()

    sales = conn.execute("""
        SELECT *
        FROM sales
    """).fetchall()

    conn.close()

    output = io.StringIO()

    writer = csv.writer(output)

    # CSV column headings
    writer.writerow([
        "ID",
        "Product",
        "Category",
        "Revenue",
        "Quantity",
        "Date"
    ])

    # Add table rows
    for row in sales:
        writer.writerow([
            row["id"],
            row["product_name"],
            row["category"],
            row["revenue"],
            row["quantity"],
            row["order_date"]
        ])

    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={
            "Content-Disposition":
            "attachment; filename=sales.csv"
        }
    )

@app.get("/api/reports")
def reports_api():
    connection = get_db()
    summary = connection.execute(
        "SELECT ROUND(SUM(revenue), 2) revenue, COUNT(*) orders, SUM(quantity) units FROM sales"
    ).fetchone()
    top_product = connection.execute(
        """SELECT product_name, ROUND(SUM(revenue), 2) revenue FROM sales
           GROUP BY product_name ORDER BY revenue DESC LIMIT 1"""
    ).fetchone()
    customer_count = connection.execute("SELECT COUNT(*) FROM customers").fetchone()[0]
    connection.close()
    return jsonify({
        "summary": {
            "revenue": summary["revenue"], "orders": summary["orders"],
            "units": summary["units"], "customers": customer_count,
            "top_product": dict(top_product),
        },
        "report_types": [
            {"title": "Sales performance", "description": f"{summary['orders']} orders generated ${summary['revenue']:,.2f} in revenue."},
            {"title": "Product performance", "description": f"{top_product['product_name']} currently leads product revenue."},
            {"title": "Customer summary", "description": f"{customer_count} customer records are available for analysis."},
        ],
        "recent_reports": [
            {"name": "Monthly sales summary", "period": "June 2026", "format": "PDF", "created": "2026-06-19", "status": "Ready"},
            {"name": "Product performance", "period": "Q2 2026", "format": "CSV", "created": "2026-06-18", "status": "Ready"},
            {"name": "Customer growth", "period": "2026", "format": "PDF", "created": "2026-06-17", "status": "Ready"},
        ],
    })
@app.route("/api/reports/download")
def download_report():

    connection = get_db()

    summary = connection.execute(
        """
        SELECT ROUND(SUM(revenue), 2) revenue,
               COUNT(*) orders
        FROM sales
        """
    ).fetchone()

    customers = connection.execute(
        "SELECT COUNT(*) FROM customers"
    ).fetchone()[0]

    top_product = connection.execute(
        """
        SELECT product_name
        FROM sales
        GROUP BY product_name
        ORDER BY SUM(revenue) DESC
        LIMIT 1
        """
    ).fetchone()

    connection.close()

    report = f"""
SHOPINSIGHTS REPORT

Total Revenue: ₹{summary['revenue']}
Total Orders: {summary['orders']}
Total Customers: {customers}
Top Product: {top_product['product_name']}

Generated by ShopInsights
"""

    return Response(
        report,
        mimetype="text/plain",
        headers={
            "Content-Disposition":
            "attachment; filename=shopinsights_report.txt"
        }
    )



if __name__ == "__main__":
    app.run(debug=True)
