// =========================================================
// NARODIYA PROJECTS — site behavior
// =========================================================

// ---- 1. Mobile nav toggle ----
const navToggle = document.getElementById('navToggle');
const mainNav = document.getElementById('mainNav');
navToggle.addEventListener('click', () => {
  const isOpen = mainNav.classList.toggle('open');
  navToggle.setAttribute('aria-expanded', isOpen);
});

mainNav.querySelectorAll('a').forEach(link => {
  link.addEventListener('click', () => {
    mainNav.classList.remove('open');
    navToggle.setAttribute('aria-expanded', false);
  });
});

// ---- 2. Footer year ----
document.getElementById('year').textContent = new Date().getFullYear();

// ---- 3. Dynamic equipment grid ----
// Pulls the fleet list from the backend API instead of hardcoded HTML,
// so machines can be added/edited/removed from the admin panel without
// ever touching this file.
const equipmentGrid = document.getElementById('equipmentGrid');
const equipmentSelect = document.querySelector('select[name="equipment"]');

function buildSpecsHTML(specs) {
  return specs
    .map(spec => `<li><span>${spec.label}</span><strong>${spec.value}</strong></li>`)
    .join('');
}

function buildEquipmentCard(item) {
  return `
    <article class="plate-card">
      <div class="plate-header">
        <span class="plate-code">${item.code}</span>
        <span class="plate-status">${item.status}</span>
      </div>
      <h3>${item.name}</h3>
      <p class="plate-desc">${item.description}</p>
      <ul class="plate-specs">
        ${buildSpecsHTML(item.specs)}
      </ul>
      <a href="#quote" class="plate-link">Request this machine →</a>
    </article>
  `;
}

async function loadEquipment() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/equipment`);
    if (!response.ok) throw new Error('Failed to load equipment');
    const equipment = await response.json();

    // Render the machine cards
    equipmentGrid.innerHTML = equipment.map(buildEquipmentCard).join('') + `
      <article class="plate-card plate-card--add">
        <h3>More machines coming</h3>
        <p class="plate-desc">Looking for a specific machine? Call us — we're expanding the fleet.</p>
        <a href="tel:+919727797415" class="plate-link">Call +91 97277 97415 →</a>
      </article>
    `;

    // Keep the quote form's equipment dropdown in sync with the real fleet
    if (equipmentSelect) {
      const existingOptionsHTML = equipment
        .map(item => `<option value="${item.name}">${item.name}</option>`)
        .join('');
      equipmentSelect.innerHTML = `
        <option value="" disabled selected>Select equipment</option>
        ${existingOptionsHTML}
        <option value="Not sure yet">Not sure yet</option>
      `;
    }
  } catch (err) {
    console.error(err);
    equipmentGrid.innerHTML = `<p class="plate-desc">Unable to load equipment right now. Please call +91 97277 97415.</p>`;
  }
}

loadEquipment();

// ---- 4. Quote form ----
// Submits directly to the backend API as JSON instead of Formspree/mailto.
const quoteForm = document.getElementById('quoteForm');
const quoteFeedback = document.getElementById('quoteFeedback');

quoteForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const submitBtn = quoteForm.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Sending...';
  quoteFeedback.textContent = '';
  quoteFeedback.className = 'quote-feedback';

  const formData = new FormData(quoteForm);
  const payload = Object.fromEntries(formData.entries());

  try {
    const response = await fetch(`${API_BASE_URL}/api/quotes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Something went wrong');
    }

    quoteForm.reset();
    quoteFeedback.textContent = "Thanks! We've received your request and will get back to you shortly.";
    quoteFeedback.className = 'quote-feedback quote-feedback--success';
  } catch (err) {
    quoteFeedback.textContent = 'Sorry, something went wrong sending your request. Please call +91 97277 97415 instead.';
    quoteFeedback.className = 'quote-feedback quote-feedback--error';
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Send Request';
  }
});
