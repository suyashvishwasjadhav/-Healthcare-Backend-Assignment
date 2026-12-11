const STORAGE_TOKEN_KEY = 'healthcare_jwt_access';
const STORAGE_USER_KEY = 'healthcare_jwt_user';
const STORAGE_JOURNEY_KEY = 'healthcare_api_journey_done';

const state = {
  token: localStorage.getItem(STORAGE_TOKEN_KEY) || '',
  userEmail: localStorage.getItem(STORAGE_USER_KEY) || '',
  completedSteps: JSON.parse(localStorage.getItem(STORAGE_JOURNEY_KEY) || '[]'),
  activeEndpointId: 'auth-register',
  endpointResponses: {},
  patients: [],
  doctors: [],
  mappings: [],
};

const authStatusEl = document.getElementById('auth-status');
const logoutBtn = document.getElementById('logout-btn');
const toastEl = document.getElementById('toast-banner');
const pmTokenInput = document.getElementById('pm-token');

// Top-level Mode Switcher
const modeAppBtn = document.getElementById('mode-app-btn');
const modeApiBtn = document.getElementById('mode-api-btn');
const viewApp = document.getElementById('view-app');
const viewApi = document.getElementById('view-api');

function setMode(mode) {
  const isApp = mode === 'app';
  modeAppBtn.setAttribute('aria-selected', String(isApp));
  modeApiBtn.setAttribute('aria-selected', String(!isApp));
  viewApp.hidden = !isApp;
  viewApi.hidden = isApp;
}

modeAppBtn.addEventListener('click', () => setMode('app'));
modeApiBtn.addEventListener('click', () => setMode('api'));

function showToast(message, isError = false) {
  toastEl.textContent = message;
  toastEl.className = `toast ${isError ? 'toast--err' : 'toast--ok'}`;
  toastEl.hidden = false;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toastEl.hidden = true;
  }, 4000);
}

function updateAuthUI() {
  const authGate = document.getElementById('app-auth-gate');
  const dashboard = document.getElementById('app-dashboard');

  if (state.token) {
    authStatusEl.textContent = `Signed in: ${state.userEmail || 'User'}`;
    authStatusEl.className = 'auth-pill auth-pill--in';
    logoutBtn.hidden = false;
    authGate.hidden = true;
    dashboard.hidden = false;
    pmTokenInput.value = state.token;
    refreshAllDashboardData();
  } else {
    authStatusEl.textContent = 'Not signed in';
    authStatusEl.className = 'auth-pill auth-pill--out';
    logoutBtn.hidden = true;
    authGate.hidden = false;
    dashboard.hidden = true;
    pmTokenInput.value = '';
  }
}

function saveSession(token, email) {
  state.token = token;
  state.userEmail = email || '';
  localStorage.setItem(STORAGE_TOKEN_KEY, token);
  localStorage.setItem(STORAGE_USER_KEY, state.userEmail);
  updateAuthUI();
}

function clearSession() {
  state.token = '';
  state.userEmail = '';
  state.patients = [];
  state.doctors = [];
  state.mappings = [];
  localStorage.removeItem(STORAGE_TOKEN_KEY);
  localStorage.removeItem(STORAGE_USER_KEY);
  updateAuthUI();
  showToast('Logged out.');
}

logoutBtn.addEventListener('click', clearSession);

document.getElementById('reload-all-btn').addEventListener('click', async () => {
  if (!viewApp.hidden) {
    if (state.token) {
      await refreshAllDashboardData();
      showToast('Dashboard data reloaded.');
    } else {
      showToast('Sign in first to load records.', true);
    }
  } else {
    // In API Console mode, re-send the currently selected endpoint or reset view
    document.getElementById('postman-form').requestSubmit();
  }
});

async function callApi(method, url, body = null, tokenOverride = null) {
  const headers = { 'Content-Type': 'application/json' };
  const token = tokenOverride !== null ? tokenOverride : state.token;
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const started = performance.now();
  const response = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  const elapsed = Math.round(performance.now() - started);
  return { ok: response.ok, status: response.status, data, elapsed };
}

function formatError(data) {
  if (!data) return 'Request failed.';
  if (typeof data.details === 'string') return data.details;
  if (typeof data.details === 'object') {
    return Object.entries(data.details)
      .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
      .join(' | ');
  }
  return data.error || 'Request failed.';
}

// Password visibility toggles
document.querySelectorAll('.toggle-pw').forEach((btn) => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.target);
    const showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    btn.setAttribute('aria-pressed', String(!showing));
    btn.textContent = showing ? 'Show' : 'Hide';
  });
});

// =========================================================
// MODE 1: APP VIEW — AUTH GATE
// =========================================================
const gateLoginTab = document.getElementById('gate-login-tab');
const gateRegisterTab = document.getElementById('gate-register-tab');
const appLoginForm = document.getElementById('app-login-form');
const appRegisterForm = document.getElementById('app-register-form');

function switchAuthGate(tab) {
  const isLogin = tab === 'login';
  gateLoginTab.setAttribute('aria-selected', String(isLogin));
  gateRegisterTab.setAttribute('aria-selected', String(!isLogin));
  appLoginForm.hidden = !isLogin;
  appRegisterForm.hidden = isLogin;
}

gateLoginTab.addEventListener('click', () => switchAuthGate('login'));
gateRegisterTab.addEventListener('click', () => switchAuthGate('register'));

appLoginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    email: appLoginForm.email.value.trim(),
    password: appLoginForm.password.value,
  };
  const res = await callApi('POST', '/api/auth/login/', payload, '');
  if (res.ok && res.data.access) {
    saveSession(res.data.access, res.data.user?.email || payload.email);
    showToast('Signed in successfully.');
    appLoginForm.reset();
  } else {
    showToast(formatError(res.data), true);
  }
});

appRegisterForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    name: appRegisterForm.name.value.trim(),
    email: appRegisterForm.email.value.trim(),
    password: appRegisterForm.password.value,
  };
  const res = await callApi('POST', '/api/auth/register/', payload, '');
  if (res.ok && res.data.access) {
    saveSession(res.data.access, res.data.user?.email || payload.email);
    showToast('Account created and signed in!');
    appRegisterForm.reset();
  } else {
    showToast(formatError(res.data), true);
  }
});

// =========================================================
// MODE 1: APP VIEW — DASHBOARD TABS & CRUD
// =========================================================
const dashTabs = [
  document.getElementById('dash-tab-patients'),
  document.getElementById('dash-tab-doctors'),
  document.getElementById('dash-tab-mappings'),
];
const dashPanels = [
  document.getElementById('dash-panel-patients'),
  document.getElementById('dash-panel-doctors'),
  document.getElementById('dash-panel-mappings'),
];

dashTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    dashTabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
    dashPanels.forEach((p) => {
      p.hidden = p.getAttribute('aria-labelledby') !== tab.id;
    });
  });
});

async function refreshAllDashboardData() {
  if (!state.token) return;
  await Promise.all([loadDashPatients(), loadDashDoctors(), loadDashMappings()]);
}

function updateStatsAndSelects() {
  document.getElementById('stat-patients').textContent = state.patients.length;
  document.getElementById('stat-doctors').textContent = state.doctors.length;
  document.getElementById('stat-mappings').textContent = state.mappings.length;

  const patientSelect = document.getElementById('dash-map-patient');
  const doctorSelect = document.getElementById('dash-map-doctor');

  patientSelect.replaceChildren();
  if (state.patients.length === 0) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = 'Create a patient first';
    patientSelect.appendChild(opt);
  } else {
    for (const p of state.patients) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = `${p.name} (Age ${p.age}, #${p.id})`;
      patientSelect.appendChild(opt);
    }
  }

  doctorSelect.replaceChildren();
  if (state.doctors.length === 0) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = 'Add a doctor first';
    doctorSelect.appendChild(opt);
  } else {
    for (const d of state.doctors) {
      const opt = document.createElement('option');
      opt.value = d.id;
      opt.textContent = `${d.name} — ${d.specialization} (#${d.id})`;
      doctorSelect.appendChild(opt);
    }
  }
}

// Patients Dashboard
const dashPatientsList = document.getElementById('dash-patients-list');
const dashPatientForm = document.getElementById('dash-patient-form');
const dashPatientEditId = document.getElementById('dash-patient-edit-id');
const dashPatientCancel = document.getElementById('dash-patient-cancel');

function resetDashPatientForm() {
  dashPatientForm.reset();
  dashPatientEditId.value = '';
  document.getElementById('dash-patient-heading').textContent = 'Add New Patient';
  document.getElementById('dash-patient-submit').textContent = 'Save Patient';
  dashPatientCancel.hidden = true;
}

dashPatientCancel.addEventListener('click', resetDashPatientForm);

async function loadDashPatients() {
  const res = await callApi('GET', '/api/patients/');
  if (!res.ok) return;
  state.patients = res.data;
  dashPatientsList.replaceChildren();

  if (state.patients.length === 0) {
    const p = document.createElement('p');
    p.className = 'empty-state';
    p.textContent = 'No patients yet. Use the form on the right to add one.';
    dashPatientsList.appendChild(p);
  } else {
    for (const patient of state.patients) {
      const row = document.createElement('div');
      row.className = 'record-item';

      const info = document.createElement('div');
      info.className = 'record-info';
      const title = document.createElement('strong');
      title.textContent = `${patient.name} (#${patient.id})`;
      const meta = document.createElement('span');
      meta.textContent = `Age ${patient.age} · ${patient.gender}${patient.phone ? ` · ${patient.phone}` : ''}`;
      info.append(title, meta);

      const actions = document.createElement('div');
      actions.className = 'record-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-secondary btn-sm';
      editBtn.textContent = 'Edit';
      editBtn.addEventListener('click', () => {
        dashPatientEditId.value = patient.id;
        dashPatientForm.name.value = patient.name;
        dashPatientForm.age.value = patient.age;
        const radio = dashPatientForm.querySelector(`input[name="gender"][value="${patient.gender}"]`);
        if (radio) radio.checked = true;
        dashPatientForm.email.value = patient.email || '';
        dashPatientForm.phone.value = patient.phone || '';
        dashPatientForm.address.value = patient.address || '';
        dashPatientForm.medical_history.value = patient.medical_history || '';
        document.getElementById('dash-patient-heading').textContent = `Edit ${patient.name}`;
        document.getElementById('dash-patient-submit').textContent = 'Update Patient';
        dashPatientCancel.hidden = false;
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger btn-sm';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', async () => {
        const del = await callApi('DELETE', `/api/patients/${patient.id}/`);
        if (del.ok) {
          showToast('Patient deleted.');
          await refreshAllDashboardData();
        } else {
          showToast(formatError(del.data), true);
        }
      });

      actions.append(editBtn, delBtn);
      row.append(info, actions);
      dashPatientsList.appendChild(row);
    }
  }
  updateStatsAndSelects();
}

document.getElementById('dash-refresh-patients').addEventListener('click', loadDashPatients);

dashPatientForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const editId = dashPatientEditId.value;
  const payload = {
    name: dashPatientForm.name.value.trim(),
    age: Number(dashPatientForm.age.value),
    gender: dashPatientForm.gender.value,
    email: dashPatientForm.email.value.trim(),
    phone: dashPatientForm.phone.value.trim(),
    address: dashPatientForm.address.value.trim(),
    medical_history: dashPatientForm.medical_history.value.trim(),
  };

  const res = editId
    ? await callApi('PUT', `/api/patients/${editId}/`, payload)
    : await callApi('POST', '/api/patients/', payload);

  if (res.ok) {
    showToast(editId ? 'Patient updated.' : 'Patient created.');
    resetDashPatientForm();
    await loadDashPatients();
  } else {
    showToast(formatError(res.data), true);
  }
});

// Doctors Dashboard
const dashDoctorsList = document.getElementById('dash-doctors-list');
const dashDoctorForm = document.getElementById('dash-doctor-form');
const dashDoctorEditId = document.getElementById('dash-doctor-edit-id');
const dashDoctorCancel = document.getElementById('dash-doctor-cancel');

function resetDashDoctorForm() {
  dashDoctorForm.reset();
  dashDoctorEditId.value = '';
  document.getElementById('dash-doctor-heading').textContent = 'Add New Doctor';
  document.getElementById('dash-doctor-submit').textContent = 'Save Doctor';
  dashDoctorCancel.hidden = true;
}

dashDoctorCancel.addEventListener('click', resetDashDoctorForm);

async function loadDashDoctors() {
  const res = await callApi('GET', '/api/doctors/');
  if (!res.ok) return;
  state.doctors = res.data;
  dashDoctorsList.replaceChildren();

  if (state.doctors.length === 0) {
    const p = document.createElement('p');
    p.className = 'empty-state';
    p.textContent = 'No doctors yet. Use the form on the right to add one.';
    dashDoctorsList.appendChild(p);
  } else {
    for (const doctor of state.doctors) {
      const row = document.createElement('div');
      row.className = 'record-item';

      const info = document.createElement('div');
      info.className = 'record-info';
      const title = document.createElement('strong');
      title.textContent = `${doctor.name} (#${doctor.id})`;
      const meta = document.createElement('span');
      meta.textContent = `${doctor.specialization} · ${doctor.experience_years} yrs exp`;
      info.append(title, meta);

      const actions = document.createElement('div');
      actions.className = 'record-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-secondary btn-sm';
      editBtn.textContent = 'Edit';
      editBtn.addEventListener('click', () => {
        dashDoctorEditId.value = doctor.id;
        dashDoctorForm.name.value = doctor.name;
        dashDoctorForm.specialization.value = doctor.specialization;
        dashDoctorForm.email.value = doctor.email || '';
        dashDoctorForm.phone.value = doctor.phone || '';
        dashDoctorForm.experience_years.value = doctor.experience_years ?? 0;
        document.getElementById('dash-doctor-heading').textContent = `Edit ${doctor.name}`;
        document.getElementById('dash-doctor-submit').textContent = 'Update Doctor';
        dashDoctorCancel.hidden = false;
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger btn-sm';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', async () => {
        const del = await callApi('DELETE', `/api/doctors/${doctor.id}/`);
        if (del.ok) {
          showToast('Doctor deleted.');
          await refreshAllDashboardData();
        } else {
          showToast(formatError(del.data), true);
        }
      });

      actions.append(editBtn, delBtn);
      row.append(info, actions);
      dashDoctorsList.appendChild(row);
    }
  }
  updateStatsAndSelects();
}

document.getElementById('dash-refresh-doctors').addEventListener('click', loadDashDoctors);

dashDoctorForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const editId = dashDoctorEditId.value;
  const payload = {
    name: dashDoctorForm.name.value.trim(),
    specialization: dashDoctorForm.specialization.value.trim(),
    email: dashDoctorForm.email.value.trim() || null,
    phone: dashDoctorForm.phone.value.trim(),
    experience_years: Number(dashDoctorForm.experience_years.value || 0),
  };

  const res = editId
    ? await callApi('PUT', `/api/doctors/${editId}/`, payload)
    : await callApi('POST', '/api/doctors/', payload);

  if (res.ok) {
    showToast(editId ? 'Doctor updated.' : 'Doctor added.');
    resetDashDoctorForm();
    await loadDashDoctors();
  } else {
    showToast(formatError(res.data), true);
  }
});

// Mappings Dashboard
const dashMappingsList = document.getElementById('dash-mappings-list');
const dashMappingForm = document.getElementById('dash-mapping-form');

async function loadDashMappings() {
  const res = await callApi('GET', '/api/mappings/');
  if (!res.ok) return;
  state.mappings = res.data;
  dashMappingsList.replaceChildren();

  if (state.mappings.length === 0) {
    const p = document.createElement('p');
    p.className = 'empty-state';
    p.textContent = 'No doctor assignments yet.';
    dashMappingsList.appendChild(p);
  } else {
    for (const m of state.mappings) {
      const row = document.createElement('div');
      row.className = 'record-item';

      const info = document.createElement('div');
      info.className = 'record-info';
      const title = document.createElement('strong');
      title.textContent = `${m.patient_details?.name || `Patient #${m.patient}`} → ${m.doctor_details?.name || `Doctor #${m.doctor}`}`;
      const meta = document.createElement('span');
      meta.textContent = m.notes || 'Assigned doctor';
      info.append(title, meta);

      const actions = document.createElement('div');
      actions.className = 'record-actions';

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger btn-sm';
      delBtn.textContent = 'Remove';
      delBtn.addEventListener('click', async () => {
        const del = await callApi('DELETE', `/api/mappings/${m.id}/`);
        if (del.ok) {
          showToast('Assignment removed.');
          await loadDashMappings();
        } else {
          showToast(formatError(del.data), true);
        }
      });

      actions.append(delBtn);
      row.append(info, actions);
      dashMappingsList.appendChild(row);
    }
  }
  updateStatsAndSelects();
}

document.getElementById('dash-refresh-mappings').addEventListener('click', loadDashMappings);

dashMappingForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    patient: Number(dashMappingForm.patient.value),
    doctor: Number(dashMappingForm.doctor.value),
    notes: dashMappingForm.notes.value.trim(),
  };
  const res = await callApi('POST', '/api/mappings/', payload);
  if (res.ok) {
    showToast('Doctor assigned to patient.');
    dashMappingForm.reset();
    await loadDashMappings();
  } else {
    showToast(formatError(res.data), true);
  }
});

// =========================================================
// MODE 2: API CONSOLE (POSTMAN-STYLE)
// =========================================================
const ENDPOINTS = [
  {
    group: '1. Authentication',
    items: [
      {
        id: 'auth-register',
        step: 1,
        label: 'Register User',
        method: 'POST',
        url: '/api/auth/register/',
        body: { name: 'John Doe', email: 'john@example.com', password: 'StrongPassword123!' },
      },
      {
        id: 'auth-login',
        step: 2,
        label: 'Login User',
        method: 'POST',
        url: '/api/auth/login/',
        body: { email: 'john@example.com', password: 'StrongPassword123!' },
      },
    ],
  },
  {
    group: '2. Patients',
    items: [
      {
        id: 'patients-create',
        step: 3,
        label: 'Create Patient',
        method: 'POST',
        url: '/api/patients/',
        body: { name: 'Alice Smith', age: 30, gender: 'Female', phone: '555-0101', medical_history: 'None' },
      },
      { id: 'patients-list', step: 4, label: 'List My Patients', method: 'GET', url: '/api/patients/', body: null },
      { id: 'patients-get', step: 5, label: 'Get Patient #1', method: 'GET', url: '/api/patients/1/', body: null },
      {
        id: 'patients-update',
        step: 6,
        label: 'Update Patient #1',
        method: 'PUT',
        url: '/api/patients/1/',
        body: { name: 'Alice Updated', age: 31, gender: 'Female' },
      },
      { id: 'patients-delete', step: 7, label: 'Delete Patient #1', method: 'DELETE', url: '/api/patients/1/', body: null },
    ],
  },
  {
    group: '3. Doctors',
    items: [
      {
        id: 'doctors-create',
        step: 8,
        label: 'Add Doctor',
        method: 'POST',
        url: '/api/doctors/',
        body: { name: 'Dr. Gregory House', specialization: 'Diagnostics', email: 'house@hospital.com', experience_years: 15 },
      },
      { id: 'doctors-list', step: 9, label: 'List All Doctors', method: 'GET', url: '/api/doctors/', body: null },
      { id: 'doctors-get', step: 10, label: 'Get Doctor #1', method: 'GET', url: '/api/doctors/1/', body: null },
      {
        id: 'doctors-update',
        step: 11,
        label: 'Update Doctor #1',
        method: 'PUT',
        url: '/api/doctors/1/',
        body: { name: 'Dr. Gregory House MD', specialization: 'Internal Medicine', experience_years: 16 },
      },
      { id: 'doctors-delete', step: 12, label: 'Delete Doctor #1', method: 'DELETE', url: '/api/doctors/1/', body: null },
    ],
  },
  {
    group: '4. Patient-Doctor Mappings',
    items: [
      {
        id: 'mappings-create',
        step: 13,
        label: 'Assign Doctor',
        method: 'POST',
        url: '/api/mappings/',
        body: { patient: 1, doctor: 1, notes: 'Initial consultation' },
      },
      { id: 'mappings-list', step: 14, label: 'List All Mappings', method: 'GET', url: '/api/mappings/', body: null },
      { id: 'mappings-patient', step: 15, label: 'Doctors for Patient #1', method: 'GET', url: '/api/mappings/1/', body: null },
      { id: 'mappings-delete', step: 16, label: 'Remove Mapping #1', method: 'DELETE', url: '/api/mappings/1/', body: null },
    ],
  },
];

const FLAT_ENDPOINTS = ENDPOINTS.flatMap((g) => g.items);
const endpointListEl = document.getElementById('api-endpoint-list');
const pmMethodEl = document.getElementById('pm-method');
const pmUrlEl = document.getElementById('pm-url');
const pmBodyEl = document.getElementById('pm-body');
const pmStatusEl = document.getElementById('pm-status');
const pmTimeEl = document.getElementById('pm-time');
const pmResponseEl = document.getElementById('pm-response');
const journeyCountEl = document.getElementById('journey-count');
const journeyProgressBarEl = document.getElementById('journey-progress-bar');

function renderEndpointResponse(endpointId) {
  const saved = state.endpointResponses[endpointId];
  if (!saved) {
    pmStatusEl.hidden = true;
    pmTimeEl.hidden = true;
    pmResponseEl.textContent = 'No response yet — click Send to test this endpoint.';
    return;
  }

  pmStatusEl.hidden = false;
  pmStatusEl.textContent = `HTTP ${saved.status}`;
  pmStatusEl.className = `status-badge ${saved.ok ? 'status-ok' : 'status-err'}`;
  pmTimeEl.hidden = false;
  pmTimeEl.textContent = `${saved.elapsed} ms`;
  pmResponseEl.textContent = JSON.stringify(saved.data, null, 2);
}

function selectEndpoint(item) {
  state.activeEndpointId = item.id;
  pmMethodEl.value = item.method;
  pmUrlEl.value = item.url;
  pmBodyEl.value = item.body ? JSON.stringify(item.body, null, 2) : '';
  renderEndpointResponse(item.id);
  renderEndpointJourney();
}

function markStepDone(endpointId) {
  if (!state.completedSteps.includes(endpointId)) {
    state.completedSteps.push(endpointId);
    localStorage.setItem(STORAGE_JOURNEY_KEY, JSON.stringify(state.completedSteps));
  }
  renderEndpointJourney();
}

function renderEndpointJourney() {
  const total = FLAT_ENDPOINTS.length;
  const doneCount = state.completedSteps.length;
  journeyCountEl.textContent = `${doneCount} / ${total}`;
  journeyProgressBarEl.style.width = `${Math.round((doneCount / total) * 100)}%`;

  endpointListEl.replaceChildren();
  for (const group of ENDPOINTS) {
    const wrap = document.createElement('div');
    const heading = document.createElement('p');
    heading.className = 'endpoint-group-title';
    heading.textContent = group.group;
    wrap.appendChild(heading);

    for (const item of group.items) {
      const isDone = state.completedSteps.includes(item.id);
      const isActive = state.activeEndpointId === item.id;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `endpoint-btn${isDone ? ' endpoint-btn--done' : ''}${isActive ? ' endpoint-btn--active' : ''}`;

      const check = document.createElement('span');
      check.className = 'step-check';
      check.textContent = isDone ? '✓' : String(item.step);

      const badge = document.createElement('span');
      badge.className = `method-badge method-${item.method}`;
      badge.textContent = item.method;

      const text = document.createElement('span');
      text.className = 'endpoint-label';
      text.textContent = item.label;

      btn.append(check, badge, text);
      btn.addEventListener('click', () => selectEndpoint(item));
      wrap.appendChild(btn);
    }
    endpointListEl.appendChild(wrap);
  }
}

document.getElementById('journey-next-btn').addEventListener('click', () => {
  const next = FLAT_ENDPOINTS.find((ep) => !state.completedSteps.includes(ep.id)) || FLAT_ENDPOINTS[0];
  selectEndpoint(next);
});

document.getElementById('journey-reset-btn').addEventListener('click', () => {
  state.completedSteps = [];
  state.endpointResponses = {};
  localStorage.removeItem(STORAGE_JOURNEY_KEY);
  selectEndpoint(FLAT_ENDPOINTS[0]);
  showToast('API walkthrough progress reset.');
});

document.getElementById('pm-clear-resp-btn').addEventListener('click', () => {
  delete state.endpointResponses[state.activeEndpointId];
  renderEndpointResponse(state.activeEndpointId);
});

renderEndpointJourney();
selectEndpoint(FLAT_ENDPOINTS[0]);

document.getElementById('postman-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const method = pmMethodEl.value;
  const url = pmUrlEl.value.trim();
  const token = pmTokenInput.value.trim();

  let body = null;
  if (method !== 'GET' && method !== 'DELETE' && pmBodyEl.value.trim()) {
    try {
      body = JSON.parse(pmBodyEl.value);
    } catch {
      showToast('Invalid JSON in Request Body.', true);
      return;
    }
  }

  const res = await callApi(method, url, body, token);
  state.endpointResponses[state.activeEndpointId] = res;
  renderEndpointResponse(state.activeEndpointId);

  if (res.ok) {
    markStepDone(state.activeEndpointId);
  }

  if (res.ok && res.data.access) {
    saveSession(res.data.access, res.data.user?.email || body?.email || '');
  }
});

document.getElementById('pm-copy-btn').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(pmResponseEl.textContent);
    showToast('Response JSON copied.');
  } catch {
    // Ignore clipboard error
  }
});

// Initialize UI (starts at Login/Register gate if no JWT token saved)
updateAuthUI();
