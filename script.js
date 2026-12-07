/*
- Konfigurasaun: depois deploy Apps Script, tau URL Web App iha API_URL.
- Exemplo: https://script.google.com/macros/s/AKfy.../exec
 */
const API_URL = "https://script.google.com/macros/s/AKfycbzxC5K6hO99NHeqJ89oeE6hqHqNCKiN3cnmOubr_fV2fm5gmH-MTox1sS8JYFKhUsIa1A/exec";
let students = [];
let pageSize = 25; // Pilihan: 25, 50, 100, "all"
let currentPage = 1;
let adminToken = sessionStorage.getItem("ei_admin_token") || "";

const $ = id => document.getElementById(id);
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[c]));
const isConfigured = () => API_URL.startsWith("https://script.google.com/");

function toast(message) {
  const el = $("toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2600);
}

function api(action, payload = {}) {
  if (!isConfigured()) {
    return Promise.reject(new Error("Konfigura URL Apps Script iha script.js uluk."));
  }
  return fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action, ...payload })
  })
    .then(r => {
      if (!r.ok) throw new Error("HTTP status " + r.status);
      return r.json();
    })
    .then(data => {
      if (data && data.ok === false) {
        throw new Error(data.error || "Operasaun la susesu.");
      }
      return data;
    });
}

function showView(view) {
  $("dashboardView").classList.toggle("hidden", view !== "public");
  $("adminView").classList.toggle("hidden", view !== "admin");
  $("publicNav").classList.toggle("active", view === "public");
  $("adminNav").classList.toggle("active", view === "admin");
}

function normalize(s) {
  return String(s || "").trim().toLowerCase();
}

function badge(status) {
  return `<span class="status status-${esc(status)}">${esc(status)}</span>`;
}

function renderTable(list, target, admin = false, startIndex = 0) {
  const body = $(target);
  if (!body) return;
  if (!list.length) {
    body.innerHTML = `<tr><td colspan="${admin ? 6 : 5}" class="empty">La hetan dadus.</td></tr>`;
    return;
  }
  body.innerHTML = list.map((s, i) => `
    <tr>
      <td>${startIndex + i + 1}</td>
      <td><b>${esc(s.nre)}</b></td>
      <td>${esc(s.naran)}</td>
      <td>${esc(s.sexu)}</td>
      <td>${badge(s.observasaun)}</td>
      ${admin ? `<td>
        <button type="button" class="admin-action edit-btn" data-edit="${esc(s.nre)}">Edita</button>
        <button type="button" class="admin-action delete-btn" data-delete="${esc(s.nre)}">Hamoos</button>
      </td>` : ""}
    </tr>
  `).join("");
}

function renderDashboard() {
  const male = students.filter(s => normalize(s.sexu) === "mane").length;
  const female = students.filter(s => normalize(s.sexu) === "feto").length;
  const active = students.filter(s => normalize(s.observasaun) === "ativu").length;
  const pending = students.filter(s => normalize(s.observasaun) === "pendente").length;
  const inactive = students.filter(s => normalize(s.observasaun) === "inativu").length;

  $("totalCount").textContent = students.length;
  $("maleCount").textContent = male;
  $("femaleCount").textContent = female;
  $("activeCount").textContent = active;
  $("pendingCount").textContent = pending;
  $("inactiveCount").textContent = inactive;

  const pct = students.length ? Math.round((active / students.length) * 100) : 0;
  $("activePercent").textContent = pct + "%";
  $("activeProgress").style.width = pct + "%";

  drawChart(male, female);
  filterPublic();
}

function drawChart(male, female) {
  if (!window.google || !window.google.charts) return;
  google.charts.load("current", { packages: ["corechart"] });
  google.charts.setOnLoadCallback(() => {
    const chartEl = $("genderChart");
    if (!chartEl) return;
    const data = google.visualization.arrayToDataTable([
      ["Sexu", "Total"],
      ["Mane", male],
      ["Feto", female]
    ]);
    const chart = new google.visualization.PieChart(chartEl);
    chart.draw(data, {
      pieHole: 0.62,
      legend: { position: "bottom", textStyle: { color: "#758098", fontSize: 11 } },
      chartArea: { width: "90%", height: "78%" },
      colors: ["#315be8", "#e17ca5"],
      backgroundColor: "transparent"
    });
  });
}

function getFilteredStudents() {
  const q = normalize($("searchInput") ? $("searchInput").value : "");
  return students.filter(s =>
    normalize(s.nre).includes(q) || normalize(s.naran).includes(q)
  );
}

function updatePaginationUI(totalItems, totalPages, start, end) {
  const bar = $("paginationBar");
  const info = $("pageInfo");
  const prevBtn = $("prevPageBtn");
  const nextBtn = $("nextPageBtn");
  if (!bar || !info || !prevBtn || !nextBtn) return;

  if (pageSize === "all" || totalItems === 0 || totalPages <= 1) {
    bar.classList.add("hidden");
    return;
  }

  bar.classList.remove("hidden");
  info.textContent = `Halaman ${currentPage} dari ${totalPages} (${start + 1}–${end} dari ${totalItems})`;
  prevBtn.disabled = currentPage <= 1;
  nextBtn.disabled = currentPage >= totalPages;
}

function filterPublic() {
  const filtered = getFilteredStudents();

  if (pageSize === "all") {
    currentPage = 1;
    renderTable(filtered, "studentRows", false, 0);
    updatePaginationUI(filtered.length, 1, 0, filtered.length);
    if ($("resultCount")) {
      $("resultCount").textContent = `${filtered.length} estudante`;
    }
    return;
  }

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  if (currentPage > totalPages) currentPage = totalPages;
  if (currentPage < 1) currentPage = 1;

  const start = (currentPage - 1) * pageSize;
  const end = Math.min(start + pageSize, filtered.length);
  const visible = filtered.slice(start, end);

  renderTable(visible, "studentRows", false, start);
  updatePaginationUI(filtered.length, totalPages, start, end);
  if ($("resultCount")) {
    $("resultCount").textContent = filtered.length > 0
      ? `${start + 1}–${end} husi ${filtered.length} estudante`
      : "0 estudante";
  }
}

function initPaginationControls() {
  const sizeButtons = document.querySelectorAll(".page-size-btn");
  sizeButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      sizeButtons.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const val = btn.dataset.limit;
      pageSize = val === "all" ? "all" : Number(val);
      currentPage = 1;
      filterPublic();
    });
  });

  const prevBtn = $("prevPageBtn");
  if (prevBtn) {
    prevBtn.addEventListener("click", () => {
      if (currentPage > 1) {
        currentPage -= 1;
        filterPublic();
      }
    });
  }

  const nextBtn = $("nextPageBtn");
  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      const totalFiltered = getFilteredStudents().length;
      const totalPages = pageSize === "all" ? 1 : Math.max(1, Math.ceil(totalFiltered / pageSize));
      if (currentPage < totalPages) {
        currentPage += 1;
        filterPublic();
      }
    });
  }
}

async function loadStudents() {
  try {
    const data = await api("publicList");
    students = Array.isArray(data.students)
      ? data.students
      : (Array.isArray(data.data) ? data.data : []);
    renderDashboard();
    if (adminToken) renderTable(students, "adminRows", true);
  } catch (e) {
    $("studentRows").innerHTML = `<tr><td colspan="5" class="empty">${esc(e.message)}<br><br>Seidauk liga ba Google Sheets. Haree ficheiru README.</td></tr>`;
    $("totalCount").textContent = "—";
    const bar = $("paginationBar");
    if (bar) bar.classList.add("hidden");
  }
}

function resetForm() {
  $("studentForm").reset();
  $("editOriginalNre").value = "";
  $("formTitle").textContent = "Aumenta estudante foun";
  $("formMessage").textContent = "";
}

function setAdminState(loggedIn) {
  $("loginPanel").classList.toggle("hidden", loggedIn);
  $("managerPanel").classList.toggle("hidden", !loggedIn);
}

$("publicNav").onclick = () => showView("public");
$("adminNav").onclick = () => showView("admin");
$("refreshBtn").onclick = loadStudents;
$("searchInput").addEventListener("input", () => {
  currentPage = 1;
  filterPublic();
});
$("year").textContent = new Date().getFullYear();

$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  $("loginMessage").textContent = "Verifika hela...";
  try {
    const result = await api("login", { password: $("adminPassword").value });
    adminToken = result.token;
    sessionStorage.setItem("ei_admin_token", adminToken);
    $("adminPassword").value = "";
    $("loginMessage").textContent = "";
    setAdminState(true);
    await loadStudents();
    renderTable(students, "adminRows", true);
    toast("Login susesu.");
  } catch (err) {
    $("loginMessage").textContent = err.message;
  }
});

$("logoutBtn").onclick = async () => {
  try {
    await api("logout", { token: adminToken });
  } catch (_) {}
  adminToken = "";
  sessionStorage.removeItem("ei_admin_token");
  setAdminState(false);
  toast("Logout susesu.");
};

$("studentForm").addEventListener("submit", async e => {
  e.preventDefault();
  const originalNre = $("editOriginalNre").value;
  const student = {
    nre: $("nreInput").value.trim(),
    naran: $("nameInput").value.trim(),
    sexu: $("sexInput").value,
    observasaun: $("statusInput").value
  };
  try {
    await api(originalNre ? "updateStudent" : "addStudent", {
      token: adminToken,
      originalNre,
      student
    });
    $("formMessage").textContent = "";
    resetForm();
    await loadStudents();
    renderTable(students, "adminRows", true);
    toast("Dadus rai ona.");
  } catch (err) {
    $("formMessage").textContent = err.message;
  }
});

$("cancelEditBtn").onclick = resetForm;

$("adminRows").addEventListener("click", async e => {
  const edit = e.target.dataset.edit;
  const del = e.target.dataset.delete;
  if (edit) {
    const s = students.find(x => x.nre === edit);
    if (!s) return;
    $("editOriginalNre").value = s.nre;
    $("nreInput").value = s.nre;
    $("nameInput").value = s.naran;
    $("sexInput").value = s.sexu;
    $("statusInput").value = s.observasaun;
    $("formTitle").textContent = "Edita estudante";
    window.scrollTo({
      top: $("studentForm").getBoundingClientRect().top + window.scrollY - 100,
      behavior: "smooth"
    });
  }
  if (del && confirm(`Hamoos estudante ${del}? Aksaun ida-ne'e labele desfaz.`)) {
    try {
      await api("deleteStudent", { token: adminToken, nre: del });
      await loadStudents();
      renderTable(students, "adminRows", true);
      toast("Dadus hamoos ona.");
    } catch (err) {
      toast(err.message);
    }
  }
});

if (adminToken) setAdminState(true);
initPaginationControls();
loadStudents();
