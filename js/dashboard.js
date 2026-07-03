/*
  ShopInsights Phase 3 frontend
  -----------------------------
  The shared UI behavior remains in this file, while each analytics page now
  fetches live JSON from its matching Flask API and renders the response.
*/

const sidebar = document.querySelector(".sidebar");
const sidebarOverlay = document.querySelector(".sidebar-overlay");
const menuButton = document.querySelector(".mobile-menu");
const toast = document.querySelector(".demo-toast");
let toastTimer;

function closeSidebar() {
  sidebar?.classList.remove("open");
  sidebarOverlay?.classList.remove("show");
  menuButton?.setAttribute("aria-expanded", "false");
}

menuButton?.addEventListener("click", () => {
  const isOpen = sidebar.classList.toggle("open");
  sidebarOverlay.classList.toggle("show", isOpen);
  menuButton.setAttribute("aria-expanded", String(isOpen));
});
sidebarOverlay?.addEventListener("click", closeSidebar);
document.querySelectorAll(".side-nav a").forEach((link) => link.addEventListener("click", closeSidebar));

function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
}

document.querySelectorAll("[data-demo-message]").forEach((button) => {
  button.addEventListener("click", () => showToast(button.dataset.demoMessage));
});

document.querySelectorAll(".format-option").forEach((option) => {
  option.addEventListener("click", () => {
    document.querySelectorAll(".format-option").forEach((item) => item.classList.remove("active"));
    option.classList.add("active");
  });
});

const money = (value, digits = 0) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Number(value || 0));

const number = (value) => new Intl.NumberFormat("en-US").format(Number(value || 0));
const shortDate = (value) =>
  new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })
    .format(new Date(`${value}T00:00:00`));

// Data is seeded locally, but escaping remains a healthy rendering habit.
function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function initials(name) {
  return String(name).split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

function setKpis(values) {
  document.querySelectorAll(".kpi-value").forEach((element, index) => {
    if (values[index] !== undefined) element.textContent = values[index];
  });
}

function statusBadge(status) {
  const className = status === "Processing" ? "status pending" :
    status === "Low stock" ? "status low" : "status";
  return `<span class="${className}">${escapeHtml(status)}</span>`;
}

function renderBars(items, valueKey, labelKey) {
  const container = document.querySelector(".bar-chart");
  if (!container || !items.length) return;
  const maximum = Math.max(...items.map((item) => Number(item[valueKey])), 1);
  container.innerHTML = items.map((item, index) => {
    const height = Math.max(12, Math.round(Number(item[valueKey]) / maximum * 94));
    const active = index === items.length - 1 ? " active" : "";
    let label = item[labelKey];
    if (labelKey === "order_date") {
      label = new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(new Date(`${label}T00:00:00`));
    } else if (labelKey === "month") {
      label = new Intl.DateTimeFormat("en-US", { month: "short" }).format(new Date(`${label}-01T00:00:00`));
    }
    return `<div class="bar-item${active}"><span style="height:${height}%"></span><small>${escapeHtml(label)}</small></div>`;
  }).join("");
}

function renderProgress(items, labelKey, valueKey, currency = false) {
  const container = document.querySelector(".progress-list");
  if (!container || !items.length) return;
  const maximum = Math.max(...items.map((item) => Number(item[valueKey])), 1);
  container.innerHTML = items.map((item) => {
    const width = Math.max(5, Math.round(Number(item[valueKey]) / maximum * 100));
    const displayValue = currency ? money(item[valueKey]) : `${item[valueKey]}%`;
    return `<div class="progress-row"><span>${escapeHtml(item[labelKey])}</span><strong>${displayValue}</strong><div class="progress-track"><i style="width:${width}%"></i></div></div>`;
  }).join("");
}

function renderLineChart(items) {
  if (!items.length) return;
  const chart = document.querySelector(".line-chart");
  const line = chart?.querySelector(".line");
  const area = chart?.querySelector(".area");
  if (!line || !area) return;
  const maximum = Math.max(...items.map((item) => Number(item.revenue)), 1);
  const points = items.map((item, index) => {
    const x = items.length === 1 ? 350 : index * (700 / (items.length - 1));
    const y = 220 - (Number(item.revenue) / maximum * 190);
    return [Math.round(x), Math.round(y)];
  });
  const linePath = points.map((point, index) => `${index ? "L" : "M"}${point[0]} ${point[1]}`).join(" ");
  line.setAttribute("d", linePath);
  area.setAttribute("d", `${linePath} L700 240 L0 240 Z`);
  const labels = chart.querySelector(".chart-labels");
  labels.innerHTML = items.map((item) => {
    const label = new Intl.DateTimeFormat("en-US", { month: "short" }).format(new Date(`${item.month}-01T00:00:00`));
    return `<span>${label}</span>`;
  }).join("");
}

function renderDonut(items, labelKey, valueKey, centerText, centerLabel) {
  const donut = document.querySelector(".donut");
  const legend = document.querySelector(".legend");
  if (!donut || !legend || !items.length) return;
  const colors = ["#aeca2b", "#287251", "#f3a45d", "#d9dedb", "#8b7fe8"];
  const total = items.reduce((sum, item) => sum + Number(item[valueKey]), 0) || 1;
  let cursor = 0;
  const stops = items.map((item, index) => {
    const start = cursor;
    cursor += Number(item[valueKey]) / total * 100;
    return `${colors[index % colors.length]} ${start.toFixed(1)}% ${cursor.toFixed(1)}%`;
  });
  donut.style.background = `conic-gradient(${stops.join(",")})`;
  donut.querySelector("strong").textContent = centerText;
  donut.querySelector("small").textContent = centerLabel;
  legend.innerHTML = items.slice(0, 4).map((item, index) => {
    const percent = Math.round(Number(item[valueKey]) / total * 100);
    return `<span><i style="background:${colors[index]}"></i>${escapeHtml(item[labelKey])}<b>${percent}%</b></span>`;
  }).join("");
}

async function getApi(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`API request failed with ${response.status}`);
  return response.json();
}

async function loadDashboard() {
  const data = await getApi("/api/dashboard");
  setKpis([
    money(data.kpis.total_revenue),
    number(data.kpis.total_orders),
    number(data.kpis.customers),
    money(data.kpis.average_order, 2),
  ]);
  renderLineChart(data.monthly_revenue);
  renderDonut(data.categories, "category", "revenue", money(data.kpis.total_revenue), "Total sales");

  const tbody = document.querySelector(".data-table tbody");
  tbody.innerHTML = data.recent_orders.map((sale) => `
    <tr>
      <td>#SI-${String(sale.id).padStart(4, "0")}</td>
      <td>${escapeHtml(sale.customer_name)}</td>
      <td><div class="cell-main"><span class="product-thumb">${initials(sale.product_name)}</span><div><strong>${escapeHtml(sale.product_name)}</strong><small>${escapeHtml(sale.category)}</small></div></div></td>
      <td>${shortDate(sale.order_date)}</td>
      <td><strong>${money(sale.revenue, 2)}</strong></td>
      <td>${statusBadge(sale.status)}</td>
    </tr>`).join("");
}

async function loadSales() {
  const data = await getApi("/api/sales");
  setKpis([
    money(data.metrics.gross_sales),
    money(data.metrics.refunds),
    number(data.metrics.net_orders),
    money(data.metrics.average_order, 2),
  ]);
  //renderBars(data.daily_sales, "revenue", "order_date");
  //renderProgress(data.channels, "name", "percentage");
  const subtitle = document.querySelector(".table-card .card-subtitle");
  subtitle.textContent = `Showing ${data.transactions.length} database orders`;
  document.querySelector(".data-table tbody").innerHTML = data.transactions.map((sale) => `
    <tr><td>#SI-${String(sale.id).padStart(4, "0")}</td><td>${escapeHtml(sale.customer_name)}</td>
    <td>${escapeHtml(sale.category)}</td><td>${number(sale.quantity)}</td>
    <td>${money(sale.revenue, 2)}</td><td>${statusBadge(sale.status)}</td></tr>`).join("");
}
let allProducts = [];
let productsData = {};
async function loadProducts() {
  const data = await getApi("/api/products");
productsData = data;
allProducts = data.products;
  setKpis([
    number(data.metrics.active_products),
    money(data.metrics.best_seller_revenue),
    number(data.metrics.low_stock),
    `${data.metrics.sell_through_rate}%`,
  ]);
  renderProgress(data.categories.slice(0, 3), "category", "revenue", true);
  const donut = document.querySelector(".donut");
  const inventory = data.inventory;
  const total = inventory.in_stock + inventory.low_stock + inventory.out_of_stock || 1;
  const inStockEnd = inventory.in_stock / total * 100;
  const lowEnd = inStockEnd + inventory.low_stock / total * 100;
  donut.style.background = `conic-gradient(#aeca2b 0 ${inStockEnd}%,#f3a45d ${inStockEnd}% ${lowEnd}%,#c95858 ${lowEnd}% 100%)`;
  donut.querySelector("strong").textContent = number(total);
  document.querySelector(".data-table tbody").innerHTML = data.products.map((product) => `
    <tr><td><div class="cell-main"><span class="product-thumb">${initials(product.product_name)}</span><div><strong>${escapeHtml(product.product_name)}</strong><small>SKU-${String(product.id).padStart(4, "0")}</small></div></div></td>
    <td>${escapeHtml(product.category)}</td><td>${money(product.price, 2)}</td>
    <td>${number(product.units_sold)}</td><td>${money(product.revenue, 2)}</td>
    <td>${statusBadge(product.stock_status)}</td></tr>`).join("");
}

function updateProductDashboard(filteredProducts) {

    // Update table
    document.querySelector(".data-table tbody").innerHTML =
        filteredProducts.map(product => `
        <tr>
            <td>
                <div class="cell-main">
                    <span class="product-thumb">${initials(product.product_name)}</span>
                    <div>
                        <strong>${escapeHtml(product.product_name)}</strong>
                        <small>SKU-${String(product.id).padStart(4, "0")}</small>
                    </div>
                </div>
            </td>
            <td>${escapeHtml(product.category)}</td>
            <td>${money(product.price, 2)}</td>
            <td>${number(product.units_sold)}</td>
            <td>${money(product.revenue, 2)}</td>
            <td>${statusBadge(product.stock_status)}</td>
        </tr>
    `).join("");


    // KPI Cards

    const activeProducts = filteredProducts.length;

    const bestRevenue =
        Math.max(...filteredProducts.map(p => p.revenue), 0);

    const lowStock =
        filteredProducts.filter(
            p => p.stock_status === "Low stock"
        ).length;

    const sellRate =
        activeProducts
            ? Math.round(
                ((activeProducts - lowStock) / activeProducts) * 100
              )
            : 0;

    setKpis([
        number(activeProducts),
        money(bestRevenue),
        number(lowStock),
        `${sellRate}%`
    ]);


    // Top Categories

    const categoryMap = {};

    filteredProducts.forEach(product => {

        if (!categoryMap[product.category]) {
            categoryMap[product.category] = 0;
        }

        categoryMap[product.category] += product.revenue;

    });

    const categories = Object.entries(categoryMap)
        .map(([category, revenue]) => ({
            category,
            revenue
        }))
        .sort((a, b) => b.revenue - a.revenue);

    renderProgress(
        categories.slice(0, 3),
        "category",
        "revenue",
        true
    );


    // Inventory Donut

    const inventory = {
        in_stock:
            filteredProducts.filter(
                p => p.stock_status === "In stock"
            ).length,

        low_stock:
            filteredProducts.filter(
                p => p.stock_status === "Low stock"
            ).length,

        out_of_stock:
            filteredProducts.filter(
                p => p.stock_status === "Out of stock"
            ).length
    };

    const total =
        inventory.in_stock +
        inventory.low_stock +
        inventory.out_of_stock;

    const donut = document.querySelector(".donut");

    const inStockEnd =
        total ? inventory.in_stock / total * 100 : 0;

    const lowEnd =
        inStockEnd +
        (total ? inventory.low_stock / total * 100 : 0);

    donut.style.background =
        `conic-gradient(
            #aeca2b 0 ${inStockEnd}%,
            #f3a45d ${inStockEnd}% ${lowEnd}%,
            #c95858 ${lowEnd}% 100%
        )`;

    donut.querySelector("strong").textContent = total;

    // Update Quick Insights

const metricRows = document.querySelectorAll(".metric-row strong");

if (metricRows.length >= 4) {

    // Products gaining momentum
    metricRows[0].textContent =
        filteredProducts.filter(p => p.units_sold > 500).length;

    // Slow-moving products
    metricRows[1].textContent =
        filteredProducts.filter(p => p.units_sold < 100).length;

    // Out of stock
    metricRows[2].textContent =
        filteredProducts.filter(
            p => p.stock_status === "Out of stock"
        ).length;

    // New this month
    metricRows[3].textContent =
        Math.min(filteredProducts.length, 5);
}
}

async function loadCustomers() {
  const data = await getApi("/api/customers");
  setKpis([
    number(data.metrics.total_customers),
    number(data.metrics.new_customers),
    `${data.metrics.repeat_rate}%`,
    money(data.metrics.lifetime_value),
  ]);
  //renderBars(data.growth, "customers", "month");
  const segments = Object.entries(data.segments).map(([name, count]) => ({ name, count }));
  renderDonut(segments, "name", "count", number(data.metrics.total_customers), "Customers");
  document.querySelector(".data-table tbody").innerHTML = data.customers.map((customer) => `
    <tr><td><div class="cell-main"><span class="customer-avatar">${initials(customer.customer_name)}</span><div><strong>${escapeHtml(customer.customer_name)}</strong><small>Customer #${customer.id}</small></div></div></td>
    <td>${shortDate(customer.join_date)}</td><td>${number(customer.orders)}</td>
    <td>${money(customer.total_spent, 2)}</td><td>${customer.last_order ? shortDate(customer.last_order) : "No orders"}</td>
    <td>${statusBadge(customer.segment)}</td></tr>`).join("");
}

async function loadReports() {
  const data = await getApi("/api/reports");
  document.querySelector(".data-table tbody").innerHTML = data.recent_reports.map((report) => `
    <tr><td><strong>${escapeHtml(report.name)}</strong></td><td>${escapeHtml(report.period)}</td>
    <td>${escapeHtml(report.format)}</td><td>${shortDate(report.created)}</td>
    <td>${statusBadge(report.status)}</td><td>
  <button class="text-button"
          onclick="window.location.href='/api/reports/download'">
      Download
  </button>
</td></tr>`).join("");
}

const pageName = location.pathname.split("/").pop().replace(".html", "") || "index";
const pageLoaders = {
  dashboard: loadDashboard,
  sales: loadSales,
  products: loadProducts,
  customers: loadCustomers,
  reports: loadReports,
};

// A friendly message appears if someone opens the HTML through file:// instead
// of starting Flask. API fetches require http://127.0.0.1:5000.
if (pageLoaders[pageName]) {
  pageLoaders[pageName]()
    .then(() => showToast("Live data loaded from SQLite"))
    .catch((error) => {
      console.error(error);
      showToast("Start Flask with python app.py to load live data");
    });
}
// PRODUCT PAGE SEARCH
const searchInput = document.getElementById("productSearch");

searchInput?.addEventListener("keyup", () => {

    const value = searchInput.value.toLowerCase();

    const filtered = allProducts.filter(product =>
        product.product_name.toLowerCase().includes(value) ||
        product.category.toLowerCase().includes(value)
    );

    updateProductDashboard(filtered);

});


// Product Sorting Function

const sortSelect = document.getElementById("sortProducts");

sortSelect?.addEventListener("change", function () {

    const tbody = document.querySelector(".data-table tbody");

    const rows = Array.from(tbody.querySelectorAll("tr"));

    rows.sort((a, b) => {

        // Revenue
        if (this.value === "Revenue: high to low") {

            const revenueA = parseFloat(
                a.cells[4].textContent.replace("$", "").replace(",", "")
            );

            const revenueB = parseFloat(
                b.cells[4].textContent.replace("$", "").replace(",", "")
            );

            return revenueB - revenueA;
        }

        // Units Sold
        if (this.value === "Units sold") {

            const unitsA = parseInt(a.cells[3].textContent.replace(",", ""));
            const unitsB = parseInt(b.cells[3].textContent.replace(",", ""));

            return unitsB - unitsA;
        }

        // Stock Level
        if (this.value === "Stock level") {

            const stockA = a.cells[5].textContent.trim();
            const stockB = b.cells[5].textContent.trim();

            return stockA.localeCompare(stockB);
        }

    });

    tbody.innerHTML = "";

    rows.forEach(row => tbody.appendChild(row));

});

// Add Product Button

const addProductBtn = document.getElementById("addProductBtn");

addProductBtn?.addEventListener("click", function () {

    const productName = prompt("Enter Product Name:");

    if (!productName) return;

    const category = prompt("Enter Category:");

    if (!category) return;

    const price = prompt("Enter Price:");

    if (!price) return;

    const unitsSold = prompt("Enter Units Sold:");

    if (!unitsSold) return;

    const tbody = document.querySelector(".data-table tbody");

    const newRow = document.createElement("tr");

    newRow.innerHTML = `
        <td>
            <div class="cell-main">
                <span class="product-thumb">${productName.substring(0,2).toUpperCase()}</span>
                <div>
                    <strong>${productName}</strong>
                    <small>NEW PRODUCT</small>
                </div>
            </div>
        </td>
        <td>${category}</td>
        <td>$${price}</td>
        <td>${unitsSold}</td>
        <td>$${price * unitsSold}</td>
        <td><span class="status">In stock</span></td>
    `;

    tbody.appendChild(newRow);

    showToast("Product added successfully");

});

// Product Filter Button

const filterBtn = document.getElementById("filterBtn");

filterBtn?.addEventListener("click", function () {

    const choice = prompt(
        "Choose filter:\n" +
        "1 = In Stock\n" +
        "2 = Low Stock\n" +
        "3 = Show All"
    );

    let filtered = allProducts;

if (choice === "1") {

    filtered = allProducts.filter(
        p => p.stock_status === "In stock"
    );

}
else if (choice === "2") {

    filtered = allProducts.filter(
        p => p.stock_status === "Low stock"
    );

}
else {

    filtered = allProducts;
}

updateProductDashboard(filtered);
});