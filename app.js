const SUPABASE_URL = window.__SUPABASE_CONFIG__?.SUPABASE_URL || "";
const SUPABASE_ANON_KEY = window.__SUPABASE_CONFIG__?.SUPABASE_ANON_KEY || "";

const db = SUPABASE_URL && SUPABASE_ANON_KEY
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const state = {
  borrowers: [],
  loans: [],
  activeView: "dashboard",
  loading: true,
  sort: {
    loans: { key: "due_date", direction: "asc" },
    borrowers: { key: "full_name", direction: "asc" },
  },
  pagination: {
    loans: { page: 1, perPage: 8 },
    borrowers: { page: 1, perPage: 8 },
  },
};

const currency = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
});

const els = {
  connectionDot: document.querySelector("#connectionDot"),
  connectionText: document.querySelector("#connectionText"),
  configNotice: document.querySelector("#configNotice"),
  dashboardCards: document.querySelector("#dashboardCards"),
  recentLoansBody: document.querySelector("#recentLoansBody"),
  loansBody: document.querySelector("#loansBody"),
  borrowersBody: document.querySelector("#borrowersBody"),
  reportsBody: document.querySelector("#reportsBody"),
  reportCards: document.querySelector("#reportCards"),
  toast: document.querySelector("#toast"),
  portfolioChart: document.querySelector("#portfolioChart"),
  reportChart: document.querySelector("#reportChart"),
  activityTimeline: document.querySelector("#activityTimeline"),
  upcomingDueList: document.querySelector("#upcomingDueList"),
  portfolioHealth: document.querySelector("#portfolioHealth"),
  borrowerOverview: document.querySelector("#borrowerOverview"),
  borrowerCards: document.querySelector("#borrowerCards"),
  loansPagination: document.querySelector("#loansPagination"),
  borrowersPagination: document.querySelector("#borrowersPagination"),
  confirmModal: document.querySelector("#confirmModal"),
  confirmMessage: document.querySelector("#confirmMessage"),
  confirmCancel: document.querySelector("#confirmCancel"),
  confirmProceed: document.querySelector("#confirmProceed"),
  mobileBackdrop: document.querySelector("#mobileBackdrop"),
};

document.addEventListener("DOMContentLoaded", init);

async function init() {
  initTheme();
  bindNavigation();
  bindForms();
  bindFilters();
  bindTables();
  setTodayDefaults();
  updateComputedLoanValues();
  renderSkeletons();

  if (!db) {
    els.configNotice.hidden = false;
    setConnection("error", "Supabase not configured");
    state.loading = false;
    renderAll();
    return;
  }

  await loadData();
}

function bindNavigation() {
  document.querySelectorAll(".nav-link").forEach((button) => {
    button.addEventListener("click", () => showView(button.dataset.view));
  });

  document.querySelector("#mobileMenu").addEventListener("click", () => {
    document.querySelector(".sidebar").classList.toggle("open");
    els.mobileBackdrop.classList.toggle("show");
  });

  els.mobileBackdrop.addEventListener("click", closeMobileMenu);

  document.querySelectorAll("[data-view-jump]").forEach((button) => {
    button.addEventListener("click", () => showView(button.dataset.viewJump));
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeMobileMenu();
      closeConfirmModal(false);
    }
  });
}

function showView(view) {
  state.activeView = view;
  document.querySelectorAll(".nav-link").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === view);
  });
  document.querySelectorAll(".view").forEach((section) => {
    section.classList.toggle("active", section.id === `${view}View`);
  });
  const copy = {
    dashboard: ["Dashboard", "Portfolio overview and collection status."],
    loans: ["Loan Management", "Create, update, and monitor loans."],
    borrowers: ["Borrower Management", "Maintain KYC profiles and references."],
    reports: ["Reports", "Filter totals and export portfolio records."],
  };
  document.querySelector("#pageTitle").textContent = copy[view][0];
  document.querySelector("#pageSubtitle").textContent = copy[view][1];
  closeMobileMenu();
  requestAnimationFrame(() => {
    drawPortfolioChart();
    drawReportChart();
  });
}

function bindForms() {
  document.querySelector("#loanForm").addEventListener("submit", saveLoan);
  document.querySelector("#borrowerForm").addEventListener("submit", saveBorrower);
  document.querySelector("#resetLoanForm").addEventListener("click", resetLoanForm);
  document.querySelector("#resetBorrowerForm").addEventListener("click", resetBorrowerForm);
  document.querySelector("#exportCsv").addEventListener("click", exportReportCsv);

  ["loanAmount", "interestFee", "serviceFee", "amountPaid", "paymentStatus"].forEach((id) => {
    document.querySelector(`#${id}`).addEventListener("input", updateComputedLoanValues);
  });
}

function bindFilters() {
  ["loanSearch", "loanStatusFilter", "borrowerSearch", "reportFrom", "reportTo", "reportBorrower", "reportStatus"]
    .forEach((id) => document.querySelector(`#${id}`).addEventListener("input", () => {
      state.pagination.loans.page = 1;
      state.pagination.borrowers.page = 1;
      renderAll();
    }));
}

function bindTables() {
  document.querySelectorAll(".sort-button").forEach((button) => {
    button.addEventListener("click", () => {
      const table = button.dataset.sortTable;
      const key = button.dataset.sortKey;
      const current = state.sort[table];
      state.sort[table] = {
        key,
        direction: current.key === key && current.direction === "asc" ? "desc" : "asc",
      };
      state.pagination[table].page = 1;
      renderAll();
    });
  });
}

function setTodayDefaults() {
  const today = new Date().toISOString().slice(0, 10);
  document.querySelector("#loanDate").value = today;
}

async function loadData() {
  try {
    setConnection("", "Loading data");
    const [{ data: borrowers, error: borrowersError }, { data: loans, error: loansError }] = await Promise.all([
      db.from("borrowers").select("*").order("created_at", { ascending: false }),
      db.from("loans").select("*, borrowers(*)").order("created_at", { ascending: false }),
    ]);

    if (borrowersError) throw borrowersError;
    if (loansError) throw loansError;

    state.borrowers = borrowers || [];
    state.loans = (loans || []).map(normalizeLoan);
    state.loading = false;
    setConnection("ok", "Connected to Supabase");
    renderAll();
  } catch (error) {
    state.loading = false;
    setConnection("error", "Supabase error");
    showToast(error.message || "Unable to load data");
    renderAll();
  }
}

function normalizeLoan(loan) {
  const total = Number(loan.total_payable ?? Number(loan.loan_amount) + Number(loan.interest_fee) + Number(loan.service_fee));
  return {
    ...loan,
    total_payable: total,
    outstanding_balance: Number(loan.outstanding_balance ?? Math.max(total - Number(loan.amount_paid || 0), 0)),
  };
}

function renderAll() {
  renderBorrowerOptions();
  renderDashboard();
  renderLoans();
  renderBorrowers();
  renderReports();
  updateSortButtons();
}

function renderBorrowerOptions() {
  const borrowerOptions = state.borrowers
    .map((borrower) => `<option value="${borrower.id}">${escapeHtml(borrower.full_name)}</option>`)
    .join("");

  document.querySelector("#loanBorrower").innerHTML = borrowerOptions || '<option value="">Add a borrower first</option>';
  document.querySelector("#reportBorrower").innerHTML = `<option value="">All borrowers</option>${borrowerOptions}`;
}

function renderDashboard() {
  if (state.loading) return;
  const totals = calculateTotals(state.loans);
  const payments = state.loans.reduce((sum, loan) => sum + Number(loan.amount_paid || 0), 0);
  const revenue = totals.interest + totals.service;
  const cards = [
    { label: "Total Loans", value: state.loans.length, hint: "All facilities", accent: "#0F172A" },
    { label: "Active Loans", value: state.loans.filter((loan) => loan.payment_status !== "paid").length, hint: "Open exposure", accent: "#2563EB" },
    { label: "Overdue Loans", value: state.loans.filter((loan) => loan.payment_status === "overdue").length, hint: "Needs action", accent: "#EF4444" },
    { label: "Total Revenue", value: currency.format(revenue), hint: "Interest + service fees", accent: "#10B981" },
    { label: "Interest Earnings", value: currency.format(totals.interest), hint: "Fee income", accent: "#2563EB" },
    { label: "Service Fee Earnings", value: currency.format(totals.service), hint: "Origination fees", accent: "#F59E0B" },
  ];
  els.dashboardCards.innerHTML = cards.map(cardTemplate).join("");
  const overdueRatio = state.loans.length ? state.loans.filter((loan) => loan.payment_status === "overdue").length / state.loans.length : 0;
  els.portfolioHealth.textContent = overdueRatio > 0.25 ? "At risk" : overdueRatio > 0.1 ? "Watchlist" : "Stable";

  const recentRows = state.loans.slice(0, 8).map((loan) => `
    <tr>
      <td>${escapeHtml(loan.borrowers?.full_name || "Unknown borrower")}</td>
      <td>${formatDate(loan.loan_date)}</td>
      <td>${formatDate(loan.due_date)}</td>
      <td>${statusBadge(loan.payment_status)}</td>
      <td class="num">${currency.format(loan.total_payable)}</td>
      <td class="num">${currency.format(loan.outstanding_balance)}</td>
    </tr>
  `).join("");
  els.recentLoansBody.innerHTML = recentRows || emptyRow(6, "No loans yet");
  renderTimeline(payments);
  renderUpcomingDue();
  drawPortfolioChart();
}

function renderLoans() {
  if (state.loading) return;
  const search = document.querySelector("#loanSearch").value.toLowerCase();
  const status = document.querySelector("#loanStatusFilter").value;
  const loans = sortRows(state.loans.filter((loan) => {
    const haystack = `${loan.borrowers?.full_name || ""} ${loan.payment_status} ${loan.notes || ""}`.toLowerCase();
    return (!status || loan.payment_status === status) && haystack.includes(search);
  }), state.sort.loans, (loan, key) => key === "borrower" ? loan.borrowers?.full_name || "" : loan[key]);
  const page = paginateRows(loans, "loans");

  els.loansBody.innerHTML = page.rows.map((loan) => `
    <tr>
      <td>${escapeHtml(loan.borrowers?.full_name || "Unknown borrower")}</td>
      <td>${formatDate(loan.due_date)}</td>
      <td>${statusBadge(loan.payment_status)}</td>
      <td class="num">${currency.format(loan.total_payable)}</td>
      <td class="num">${currency.format(loan.outstanding_balance)}</td>
      <td>
        <div class="row-actions">
          <button class="ghost" type="button" onclick="editLoan('${loan.id}')">Edit</button>
          <button class="danger" type="button" onclick="deleteLoan('${loan.id}')">Delete</button>
        </div>
      </td>
    </tr>
  `).join("") || emptyRow(6, "No matching loans");
  renderPagination("loans", page);
}

function renderBorrowers() {
  if (state.loading) return;
  const search = document.querySelector("#borrowerSearch").value.toLowerCase();
  const borrowers = sortRows(state.borrowers.filter((borrower) => {
    const haystack = `${borrower.full_name} ${borrower.contact_number} ${borrower.id_type} ${borrower.id_number}`.toLowerCase();
    return haystack.includes(search);
  }), state.sort.borrowers, (borrower, key) => borrower[key]);
  const page = paginateRows(borrowers, "borrowers");

  renderBorrowerOverview();
  els.borrowerCards.innerHTML = borrowers.slice(0, 4).map(borrowerCardTemplate).join("") || emptyPanel("No borrower profiles yet");
  els.borrowersBody.innerHTML = page.rows.map((borrower) => `
    <tr>
      <td>${escapeHtml(borrower.full_name)}</td>
      <td>${escapeHtml(borrower.contact_number || "")}</td>
      <td>${escapeHtml([borrower.id_type, borrower.id_number].filter(Boolean).join(" - "))}</td>
      <td>${escapeHtml(borrower.occupation || "")}</td>
      <td>
        <div class="row-actions">
          <button class="ghost" type="button" onclick="editBorrower('${borrower.id}')">Edit</button>
          <button class="danger" type="button" onclick="deleteBorrower('${borrower.id}')">Delete</button>
        </div>
      </td>
    </tr>
  `).join("") || emptyRow(5, "No matching borrowers");
  renderPagination("borrowers", page);
}

function renderReports() {
  if (state.loading) return;
  const rows = getReportLoans();
  const totals = calculateTotals(rows);
  const cards = [
    { label: "Principal", value: currency.format(totals.principal), hint: "Filtered loan amount", accent: "#0F172A" },
    { label: "Interest fees", value: currency.format(totals.interest), hint: "Interest revenue", accent: "#2563EB" },
    { label: "Service fees", value: currency.format(totals.service), hint: "Service revenue", accent: "#F59E0B" },
    { label: "Total payable", value: currency.format(totals.payable), hint: "Gross collectible", accent: "#10B981" },
    { label: "Outstanding", value: currency.format(totals.outstanding), hint: "Open balance", accent: "#EF4444" },
  ];
  els.reportCards.innerHTML = cards.map(cardTemplate).join("");

  els.reportsBody.innerHTML = rows.map((loan) => `
    <tr>
      <td>${escapeHtml(loan.borrowers?.full_name || "Unknown borrower")}</td>
      <td>${formatDate(loan.loan_date)}</td>
      <td>${formatDate(loan.due_date)}</td>
      <td>${statusBadge(loan.payment_status)}</td>
      <td class="num">${currency.format(Number(loan.loan_amount))}</td>
      <td class="num">${currency.format(Number(loan.interest_fee))}</td>
      <td class="num">${currency.format(Number(loan.service_fee))}</td>
      <td class="num">${currency.format(loan.total_payable)}</td>
      <td class="num">${currency.format(loan.outstanding_balance)}</td>
    </tr>
  `).join("") || emptyRow(9, "No report rows match the filters");
  drawReportChart();
}

function getReportLoans() {
  const from = document.querySelector("#reportFrom").value;
  const to = document.querySelector("#reportTo").value;
  const borrower = document.querySelector("#reportBorrower").value;
  const status = document.querySelector("#reportStatus").value;

  return state.loans.filter((loan) => {
    return (!from || loan.loan_date >= from)
      && (!to || loan.loan_date <= to)
      && (!borrower || loan.borrower_id === borrower)
      && (!status || loan.payment_status === status);
  });
}

function calculateTotals(loans) {
  return loans.reduce((sum, loan) => {
    sum.principal += Number(loan.loan_amount || 0);
    sum.interest += Number(loan.interest_fee || 0);
    sum.service += Number(loan.service_fee || 0);
    sum.payable += Number(loan.total_payable || 0);
    sum.outstanding += Number(loan.outstanding_balance || 0);
    return sum;
  }, { principal: 0, interest: 0, service: 0, payable: 0, outstanding: 0 });
}

async function saveBorrower(event) {
  event.preventDefault();
  if (!db) return showToast("Connect Supabase first");

  const id = document.querySelector("#borrowerId").value;
  const payload = {
    full_name: document.querySelector("#fullName").value.trim(),
    contact_number: document.querySelector("#contactNumber").value.trim(),
    address: document.querySelector("#address").value.trim(),
    id_type: document.querySelector("#idType").value.trim(),
    id_number: document.querySelector("#idNumber").value.trim(),
    occupation: document.querySelector("#occupation").value.trim(),
    emergency_contact: document.querySelector("#emergencyContact").value.trim(),
    id_image_url: document.querySelector("#idImageUrl").value.trim(),
  };

  try {
    const query = id
      ? db.from("borrowers").update(payload).eq("id", id)
      : db.from("borrowers").insert(payload);
    const { error } = await query;
    if (error) throw error;
    showToast(id ? "Borrower updated" : "Borrower added");
    resetBorrowerForm();
    await loadData();
  } catch (error) {
    showToast(error.message);
  }
}

async function saveLoan(event) {
  event.preventDefault();
  if (!db) return showToast("Connect Supabase first");

  const id = document.querySelector("#loanId").value;
  const loanAmount = moneyValue("#loanAmount");
  const interestFee = moneyValue("#interestFee");
  const serviceFee = moneyValue("#serviceFee");
  const totalPayable = loanAmount + interestFee + serviceFee;
  const selectedStatus = document.querySelector("#paymentStatus").value;
  const amountPaid = selectedStatus === "paid" ? totalPayable : moneyValue("#amountPaid");
  const outstandingBalance = Math.max(totalPayable - amountPaid, 0);
  const paymentStatus = outstandingBalance <= 0 ? "paid" : selectedStatus;

  const payload = {
    borrower_id: document.querySelector("#loanBorrower").value,
    loan_amount: loanAmount,
    interest_fee: interestFee,
    service_fee: serviceFee,
    loan_date: document.querySelector("#loanDate").value,
    due_date: document.querySelector("#dueDate").value,
    payment_status: paymentStatus,
    amount_paid: amountPaid,
    notes: document.querySelector("#loanNotes").value.trim(),
  };

  if (!payload.borrower_id) return showToast("Add or select a borrower first");
  if (payload.due_date < payload.loan_date) return showToast("Due date must be after loan date");

  try {
    const query = id
      ? db.from("loans").update(payload).eq("id", id)
      : db.from("loans").insert(payload);
    const { error } = await query;
    if (error) throw error;
    showToast(id ? "Loan updated" : "Loan added");
    resetLoanForm();
    await loadData();
  } catch (error) {
    showToast(error.message);
  }
}

window.editBorrower = function editBorrower(id) {
  const borrower = state.borrowers.find((item) => item.id === id);
  if (!borrower) return;
  document.querySelector("#borrowerFormTitle").textContent = "Edit borrower";
  setValue("#borrowerId", borrower.id);
  setValue("#fullName", borrower.full_name);
  setValue("#contactNumber", borrower.contact_number);
  setValue("#address", borrower.address);
  setValue("#idType", borrower.id_type);
  setValue("#idNumber", borrower.id_number);
  setValue("#occupation", borrower.occupation);
  setValue("#emergencyContact", borrower.emergency_contact);
  setValue("#idImageUrl", borrower.id_image_url);
  showView("borrowers");
};

window.deleteBorrower = async function deleteBorrower(id) {
  if (!db || !await confirmAction("Delete this borrower and related loans?")) return;
  try {
    const { error } = await db.from("borrowers").delete().eq("id", id);
    if (error) throw error;
    showToast("Borrower deleted");
    await loadData();
  } catch (error) {
    showToast(error.message);
  }
};

window.editLoan = function editLoan(id) {
  const loan = state.loans.find((item) => item.id === id);
  if (!loan) return;
  document.querySelector("#loanFormTitle").textContent = "Edit loan";
  setValue("#loanId", loan.id);
  setValue("#loanBorrower", loan.borrower_id);
  setValue("#loanAmount", loan.loan_amount);
  setValue("#interestFee", loan.interest_fee);
  setValue("#serviceFee", loan.service_fee);
  setValue("#loanDate", loan.loan_date);
  setValue("#dueDate", loan.due_date);
  setValue("#paymentStatus", loan.payment_status);
  setValue("#amountPaid", loan.amount_paid);
  setValue("#loanNotes", loan.notes);
  updateComputedLoanValues();
  showView("loans");
};

window.deleteLoan = async function deleteLoan(id) {
  if (!db || !await confirmAction("Delete this loan?")) return;
  try {
    const { error } = await db.from("loans").delete().eq("id", id);
    if (error) throw error;
    showToast("Loan deleted");
    await loadData();
  } catch (error) {
    showToast(error.message);
  }
};

function resetBorrowerForm() {
  document.querySelector("#borrowerForm").reset();
  document.querySelector("#borrowerId").value = "";
  document.querySelector("#borrowerFormTitle").textContent = "Add borrower";
}

function resetLoanForm() {
  document.querySelector("#loanForm").reset();
  document.querySelector("#loanId").value = "";
  document.querySelector("#loanFormTitle").textContent = "Add loan";
  setTodayDefaults();
  updateComputedLoanValues();
}

function updateComputedLoanValues() {
  const totalPayable = moneyValue("#loanAmount") + moneyValue("#interestFee") + moneyValue("#serviceFee");
  const paidAmount = document.querySelector("#paymentStatus").value === "paid"
    ? totalPayable
    : moneyValue("#amountPaid");
  const outstanding = Math.max(totalPayable - paidAmount, 0);
  document.querySelector("#computedPayable").textContent = currency.format(totalPayable);
  document.querySelector("#computedOutstanding").textContent = currency.format(outstanding);
}

function exportReportCsv() {
  const rows = getReportLoans();
  const header = ["Borrower", "Loan date", "Due date", "Status", "Principal", "Interest", "Service", "Total payable", "Outstanding", "Notes"];
  const body = rows.map((loan) => [
    loan.borrowers?.full_name || "",
    loan.loan_date,
    loan.due_date,
    loan.payment_status,
    loan.loan_amount,
    loan.interest_fee,
    loan.service_fee,
    loan.total_payable,
    loan.outstanding_balance,
    loan.notes || "",
  ]);
  const csv = [header, ...body].map((row) => row.map(csvCell).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `loan-report-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function renderSkeletons() {
  els.dashboardCards.innerHTML = Array.from({ length: 6 }, () => '<div class="skeleton"></div>').join("");
  els.recentLoansBody.innerHTML = emptyRow(6, "Loading loans");
  els.loansBody.innerHTML = emptyRow(6, "Loading loans");
  els.borrowersBody.innerHTML = emptyRow(5, "Loading borrowers");
  els.reportsBody.innerHTML = emptyRow(9, "Loading reports");
}

function cardTemplate(card) {
  return `
    <article class="summary-card" style="--card-accent:${card.accent || "#2563EB"}">
      <span>${card.label}</span>
      <strong>${card.value}</strong>
      <small>${card.hint || ""}</small>
    </article>
  `;
}

function statusBadge(status) {
  return `<span class="badge ${status}">${escapeHtml(status)}</span>`;
}

function emptyRow(cols, message) {
  return `<tr><td class="empty" colspan="${cols}">${message}</td></tr>`;
}

function emptyPanel(message) {
  return `<div class="empty-state">${message}</div>`;
}

function setValue(selector, value) {
  document.querySelector(selector).value = value ?? "";
}

function moneyValue(selector) {
  return Number(document.querySelector(selector).value || 0);
}

function formatDate(value) {
  return value ? new Date(`${value}T00:00:00`).toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" }) : "";
}

function csvCell(value) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function initTheme() {
  const savedTheme = localStorage.getItem("loan-theme");
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  document.body.classList.toggle("dark", savedTheme ? savedTheme === "dark" : prefersDark);
  updateThemeButton();
  document.querySelector("#themeToggle").addEventListener("click", () => {
    document.body.classList.toggle("dark");
    localStorage.setItem("loan-theme", document.body.classList.contains("dark") ? "dark" : "light");
    updateThemeButton();
    drawPortfolioChart();
    drawReportChart();
  });
}

function updateThemeButton() {
  document.querySelector("#themeToggle").textContent = document.body.classList.contains("dark") ? "LM" : "DM";
}

function closeMobileMenu() {
  document.querySelector(".sidebar").classList.remove("open");
  els.mobileBackdrop.classList.remove("show");
}

function renderTimeline(payments) {
  const items = state.loans.slice(0, 5).map((loan) => ({
    title: loan.borrowers?.full_name || "Unknown borrower",
    detail: `${statusLabel(loan.payment_status)} facility for ${currency.format(loan.total_payable)}`,
    color: statusColor(loan.payment_status),
  }));

  if (payments > 0) {
    items.unshift({
      title: "Payments received",
      detail: `${currency.format(payments)} collected across the portfolio`,
      color: "#10B981",
    });
  }

  els.activityTimeline.innerHTML = items.slice(0, 5).map(timelineTemplate).join("") || emptyPanel("No recent activity yet");
}

function renderUpcomingDue() {
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = state.loans
    .filter((loan) => loan.payment_status !== "paid" && loan.due_date >= today)
    .sort((a, b) => a.due_date.localeCompare(b.due_date))
    .slice(0, 5)
    .map((loan) => ({
      title: loan.borrowers?.full_name || "Unknown borrower",
      detail: `${formatDate(loan.due_date)} - ${currency.format(loan.outstanding_balance)} outstanding`,
      color: loan.payment_status === "overdue" ? "#EF4444" : "#F59E0B",
    }));

  els.upcomingDueList.innerHTML = upcoming.map(timelineTemplate).join("") || emptyPanel("No upcoming due payments");
}

function timelineTemplate(item) {
  return `
    <article class="timeline-item">
      <span class="timeline-dot" style="background:${item.color}"></span>
      <div>
        <strong>${escapeHtml(item.title)}</strong>
        <span>${escapeHtml(item.detail)}</span>
      </div>
    </article>
  `;
}

function renderBorrowerOverview() {
  const verified = state.borrowers.filter((borrower) => borrower.id_type && borrower.id_number).length;
  const withLoans = new Set(state.loans.map((loan) => loan.borrower_id)).size;
  els.borrowerOverview.innerHTML = [
    ["Borrowers", state.borrowers.length],
    ["Verified IDs", verified],
    ["With loans", withLoans],
  ].map(([label, value]) => `<article class="mini-stat"><span>${label}</span><strong>${value}</strong></article>`).join("");
}

function borrowerCardTemplate(borrower) {
  const loanCount = state.loans.filter((loan) => loan.borrower_id === borrower.id).length;
  const verified = borrower.id_type && borrower.id_number ? "Verified" : "Needs review";
  return `
    <article class="borrower-card">
      <strong>${escapeHtml(borrower.full_name)}</strong>
      <span>${escapeHtml(borrower.contact_number || "No contact number")}</span>
      <span>${escapeHtml(borrower.occupation || "Occupation not set")} - ${loanCount} loan${loanCount === 1 ? "" : "s"}</span>
      <span class="verification">${verified}</span>
    </article>
  `;
}

function sortRows(rows, sort, valueForKey) {
  return [...rows].sort((a, b) => {
    const aValue = valueForKey(a, sort.key) ?? "";
    const bValue = valueForKey(b, sort.key) ?? "";
    const result = typeof aValue === "number" || typeof bValue === "number"
      ? Number(aValue) - Number(bValue)
      : String(aValue).localeCompare(String(bValue));
    return sort.direction === "asc" ? result : -result;
  });
}

function paginateRows(rows, table) {
  const config = state.pagination[table];
  const totalPages = Math.max(Math.ceil(rows.length / config.perPage), 1);
  config.page = Math.min(config.page, totalPages);
  const start = (config.page - 1) * config.perPage;
  return {
    rows: rows.slice(start, start + config.perPage),
    total: rows.length,
    page: config.page,
    totalPages,
  };
}

function renderPagination(table, page) {
  const target = table === "loans" ? els.loansPagination : els.borrowersPagination;
  target.innerHTML = `
    <span>${page.total ? `Showing page ${page.page} of ${page.totalPages} (${page.total} records)` : "No records"}</span>
    <div>
      <button class="ghost" type="button" data-page-table="${table}" data-page-dir="-1" ${page.page <= 1 ? "disabled" : ""}>Previous</button>
      <button class="ghost" type="button" data-page-table="${table}" data-page-dir="1" ${page.page >= page.totalPages ? "disabled" : ""}>Next</button>
    </div>
  `;
  target.querySelectorAll("button").forEach((button) => {
    button.addEventListener("click", () => {
      state.pagination[table].page += Number(button.dataset.pageDir);
      renderAll();
    });
  });
}

function updateSortButtons() {
  document.querySelectorAll(".sort-button").forEach((button) => {
    const sort = state.sort[button.dataset.sortTable];
    const active = sort.key === button.dataset.sortKey;
    button.classList.toggle("active", active);
    button.classList.toggle("desc", active && sort.direction === "desc");
  });
}

function drawPortfolioChart() {
  const totals = calculateTotals(state.loans);
  const values = [
    { label: "Principal", value: totals.principal, color: "#0F172A" },
    { label: "Interest", value: totals.interest, color: "#2563EB" },
    { label: "Payments", value: state.loans.reduce((sum, loan) => sum + Number(loan.amount_paid || 0), 0), color: "#10B981" },
    { label: "Pending", value: state.loans.filter((loan) => loan.payment_status === "unpaid").reduce((sum, loan) => sum + Number(loan.outstanding_balance || 0), 0), color: "#F59E0B" },
    { label: "Overdue", value: state.loans.filter((loan) => loan.payment_status === "overdue").reduce((sum, loan) => sum + Number(loan.outstanding_balance || 0), 0), color: "#EF4444" },
  ];
  drawBarChart(els.portfolioChart, values);
}

function drawReportChart() {
  const totals = calculateTotals(getReportLoans());
  drawBarChart(els.reportChart, [
    { label: "Principal", value: totals.principal, color: "#0F172A" },
    { label: "Interest", value: totals.interest, color: "#2563EB" },
    { label: "Service", value: totals.service, color: "#F59E0B" },
    { label: "Payable", value: totals.payable, color: "#10B981" },
    { label: "Outstanding", value: totals.outstanding, color: "#EF4444" },
  ]);
}

function drawBarChart(canvas, values) {
  if (!canvas) return;
  const context = canvas.getContext("2d");
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const width = Math.max(rect.width, 320);
  const height = Number(canvas.getAttribute("height")) || 240;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  context.scale(dpr, dpr);
  context.clearRect(0, 0, width, height);

  const textColor = getComputedStyle(document.body).getPropertyValue("--muted").trim() || "#64748B";
  const gridColor = getComputedStyle(document.body).getPropertyValue("--line").trim() || "#E2E8F0";
  const max = Math.max(...values.map((item) => item.value), 1);
  const padding = { top: 18, right: 16, bottom: 48, left: 18 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const gap = 14;
  const barWidth = Math.max((chartWidth - gap * (values.length - 1)) / values.length, 24);

  context.strokeStyle = gridColor;
  context.lineWidth = 1;
  for (let index = 0; index < 4; index += 1) {
    const y = padding.top + (chartHeight / 3) * index;
    context.beginPath();
    context.moveTo(padding.left, y);
    context.lineTo(width - padding.right, y);
    context.stroke();
  }

  values.forEach((item, index) => {
    const x = padding.left + index * (barWidth + gap);
    const barHeight = (item.value / max) * chartHeight;
    const y = padding.top + chartHeight - barHeight;
    roundedRect(context, x, y, barWidth, barHeight || 2, 8, item.color);
    context.fillStyle = textColor;
    context.font = "12px system-ui";
    context.textAlign = "center";
    context.fillText(item.label, x + barWidth / 2, height - 18);
  });
}

function roundedRect(context, x, y, width, height, radius, color) {
  const safeRadius = Math.min(radius, width / 2, height / 2);
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(x + safeRadius, y);
  context.lineTo(x + width - safeRadius, y);
  context.quadraticCurveTo(x + width, y, x + width, y + safeRadius);
  context.lineTo(x + width, y + height - safeRadius);
  context.quadraticCurveTo(x + width, y + height, x + width - safeRadius, y + height);
  context.lineTo(x + safeRadius, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - safeRadius);
  context.lineTo(x, y + safeRadius);
  context.quadraticCurveTo(x, y, x + safeRadius, y);
  context.fill();
}

function confirmAction(message) {
  return new Promise((resolve) => {
    els.confirmMessage.textContent = message;
    els.confirmModal.hidden = false;
    els.confirmProceed.focus();
    const cleanup = (value) => {
      els.confirmModal.hidden = true;
      els.confirmCancel.removeEventListener("click", onCancel);
      els.confirmProceed.removeEventListener("click", onProceed);
      resolve(value);
    };
    const onCancel = () => cleanup(false);
    const onProceed = () => cleanup(true);
    els.confirmCancel.addEventListener("click", onCancel);
    els.confirmProceed.addEventListener("click", onProceed);
  });
}

function closeConfirmModal(value) {
  if (!els.confirmModal.hidden) {
    els.confirmModal.hidden = true;
    return value;
  }
  return false;
}

function statusLabel(status) {
  return status === "paid" ? "Paid" : status === "overdue" ? "Overdue" : "Pending";
}

function statusColor(status) {
  if (status === "paid") return "#10B981";
  if (status === "overdue") return "#EF4444";
  return "#F59E0B";
}

function setConnection(type, text) {
  els.connectionDot.className = `status-dot ${type}`;
  els.connectionText.textContent = text;
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  setTimeout(() => els.toast.classList.remove("show"), 3200);
}
