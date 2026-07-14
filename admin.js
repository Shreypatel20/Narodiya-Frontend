// =========================================================
// NARODIYA PROJECTS — admin panel behavior
// This page is not linked from the public site and is marked
// "noindex" — but it is still reachable by URL, so the real
// security boundary is the backend's JWT check, not obscurity.
// =========================================================

const loginView = document.getElementById('loginView');
const dashboardView = document.getElementById('dashboardView');
const loginForm = document.getElementById('loginForm');
const loginError = document.getElementById('loginError');
const dashboardError = document.getElementById('dashboardError');
const logoutBtn = document.getElementById('logoutBtn');

const equipmentForm = document.getElementById('equipmentForm');
const equipmentTableBody = document.getElementById('equipmentTableBody');
const equipmentSubmitBtn = document.getElementById('equipmentSubmitBtn');
const equipmentCancelEdit = document.getElementById('equipmentCancelEdit');
const quotesTableBody = document.getElementById('quotesTableBody');

// ---- Token helpers ----
// The JWT is stored in localStorage so the admin stays logged in across
// page refreshes. This is a private internal tool, not a public artifact,
// so browser storage is the normal, appropriate choice here.
function getToken() {
  return localStorage.getItem('narodiya_admin_token');
}
function setToken(token) {
  localStorage.setItem('narodiya_admin_token', token);
}
function clearToken() {
  localStorage.removeItem('narodiya_admin_token');
}

function showDashboard() {
  loginView.classList.add('hidden');
  dashboardView.classList.remove('hidden');
  loadEquipment();
  loadQuotes();
}
function showLogin() {
  dashboardView.classList.add('hidden');
  loginView.classList.remove('hidden');
}

// ---- Login ----
loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.textContent = '';
  const formData = new FormData(loginForm);
  const payload = Object.fromEntries(formData.entries());

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (!res.ok) throw new Error(data.error || 'Login failed');

    setToken(data.token);
    loginForm.reset();
    showDashboard();
  } catch (err) {
    loginError.textContent = err.message;
  }
});

logoutBtn.addEventListener('click', () => {
  clearToken();
  showLogin();
});

// Helper for authenticated requests — redirects to login if the token is
// missing/expired/rejected by the server.
async function authFetch(url, options = {}) {
  const token = getToken();
  const res = await fetch(url, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`
    }
  });

  if (res.status === 401) {
    clearToken();
    showLogin();
    throw new Error('Session expired — please log in again');
  }

  return res;
}

// ---- Equipment: load + render ----
async function loadEquipment() {
  try {
    const res = await fetch(`${API_BASE_URL}/api/equipment`);
    const equipment = await res.json();

    equipmentTableBody.innerHTML = equipment
      .map(
        item => `
        <tr>
          <td>${item.code}</td>
          <td>${item.name}</td>
          <td><span class="status-pill">${item.status}</span></td>
          <td>
            <button class="admin-btn admin-btn--small" onclick="editEquipment('${item._id}')">Edit</button>
            <button class="admin-btn admin-btn--small admin-btn--danger" onclick="deleteEquipment('${item._id}')">Delete</button>
          </td>
        </tr>
      `
      )
      .join('');

    // Cache the full list on window so editEquipment can look up specs without another fetch
    window._equipmentCache = equipment;
  } catch (err) {
    dashboardError.textContent = 'Failed to load equipment.';
  }
}

// ---- Equipment: add or update ----
equipmentForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  dashboardError.textContent = '';

  const formData = new FormData(equipmentForm);
  const raw = Object.fromEntries(formData.entries());

  const specs = [];
  if (raw.spec1Label && raw.spec1Value) specs.push({ label: raw.spec1Label, value: raw.spec1Value });
  if (raw.spec2Label && raw.spec2Value) specs.push({ label: raw.spec2Label, value: raw.spec2Value });

  const payload = {
    code: raw.code,
    name: raw.name,
    description: raw.description,
    status: raw.status,
    specs
  };

  const editingId = raw._id;
  const url = editingId
    ? `${API_BASE_URL}/api/equipment/${editingId}`
    : `${API_BASE_URL}/api/equipment`;
  const method = editingId ? 'PUT' : 'POST';

  try {
    const res = await authFetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (!res.ok) throw new Error(data.error || 'Failed to save equipment');

    resetEquipmentForm();
    loadEquipment();
  } catch (err) {
    dashboardError.textContent = err.message;
  }
});

function resetEquipmentForm() {
  equipmentForm.reset();
  equipmentForm.querySelector('input[name="_id"]').value = '';
  equipmentSubmitBtn.textContent = 'Add machine';
  equipmentCancelEdit.style.display = 'none';
}

equipmentCancelEdit.addEventListener('click', resetEquipmentForm);

// Called from the inline onclick in the rendered table rows
window.editEquipment = function (id) {
  const item = (window._equipmentCache || []).find(e => e._id === id);
  if (!item) return;

  equipmentForm.querySelector('input[name="_id"]').value = item._id;
  equipmentForm.querySelector('input[name="code"]').value = item.code;
  equipmentForm.querySelector('input[name="name"]').value = item.name;
  equipmentForm.querySelector('select[name="status"]').value = item.status;
  equipmentForm.querySelector('textarea[name="description"]').value = item.description;
  equipmentForm.querySelector('input[name="spec1Label"]').value = item.specs[0]?.label || '';
  equipmentForm.querySelector('input[name="spec1Value"]').value = item.specs[0]?.value || '';
  equipmentForm.querySelector('input[name="spec2Label"]').value = item.specs[1]?.label || '';
  equipmentForm.querySelector('input[name="spec2Value"]').value = item.specs[1]?.value || '';

  equipmentSubmitBtn.textContent = 'Save changes';
  equipmentCancelEdit.style.display = 'inline-block';
  window.scrollTo({ top: equipmentForm.offsetTop - 20, behavior: 'smooth' });
};

window.deleteEquipment = async function (id) {
  if (!confirm('Delete this machine? This cannot be undone.')) return;

  try {
    const res = await authFetch(`${API_BASE_URL}/api/equipment/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || 'Failed to delete equipment');
    }
    loadEquipment();
  } catch (err) {
    dashboardError.textContent = err.message;
  }
};

// ---- Quotes: load + render ----
async function loadQuotes() {
  try {
    const res = await authFetch(`${API_BASE_URL}/api/quotes`);
    const quotes = await res.json();

    quotesTableBody.innerHTML = quotes
      .map(
        q => `
        <tr>
          <td>${new Date(q.createdAt).toLocaleDateString()}</td>
          <td>${q.name}</td>
          <td>${q.phone}</td>
          <td>${q.equipment}</td>
          <td>${q.location}</td>
          <td>
            <select onchange="updateQuoteStatus('${q._id}', this.value)">
              <option value="NEW" ${q.status === 'NEW' ? 'selected' : ''}>New</option>
              <option value="CONTACTED" ${q.status === 'CONTACTED' ? 'selected' : ''}>Contacted</option>
              <option value="CLOSED" ${q.status === 'CLOSED' ? 'selected' : ''}>Closed</option>
            </select>
          </td>
        </tr>
      `
      )
      .join('');
  } catch (err) {
    dashboardError.textContent = err.message || 'Failed to load quotes.';
  }
}

window.updateQuoteStatus = async function (id, status) {
  try {
    const res = await authFetch(`${API_BASE_URL}/api/quotes/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || 'Failed to update status');
    }
  } catch (err) {
    dashboardError.textContent = err.message;
  }
};

// ---- On page load ----
if (getToken()) {
  showDashboard();
} else {
  showLogin();
}
