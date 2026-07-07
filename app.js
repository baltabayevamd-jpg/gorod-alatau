const state = {
  cities: [],
  city: null,
  settlements: [],
  photos: [],
  sources: [],
  updates: []
};

const $ = (selector) => document.querySelector(selector);
const fmt = new Intl.NumberFormat("ru-RU");
const money = (value) => Number.isFinite(value) ? `${fmt.format(value)} ₸` : "нет данных";
const num = (value) => Number.isFinite(value) ? fmt.format(value) : "нет данных";

async function api(path, options = {}) {
  if (window.STATIC_DATA) return staticApi(path, options);
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Ошибка запроса");
  return data;
}

function staticApi(path, options = {}) {
  const localUpdates = JSON.parse(localStorage.getItem("cityPassportUpdates") || "[]");
  const settlementEdits = JSON.parse(localStorage.getItem("cityPassportSettlementEdits") || "{}");
  const method = options.method || "GET";
  if (method === "GET" && path === "/api/cities") return Promise.resolve(window.STATIC_DATA.cities);
  if (method === "GET" && path === "/api/cities/alatau") {
    const base = window.STATIC_DATA.payloads.alatau;
    const settlements = base.settlements.map((item) => ({ ...item, ...(settlementEdits[item.id] || {}) }));
    return Promise.resolve({
      ...base,
      settlements,
      updates: localUpdates
    });
  }
  if (method === "POST" && path === "/api/updates") {
    const body = JSON.parse(options.body || "{}");
    const id = Date.now();
    const update = {
      id,
      city_id: 1,
      settlement_id: null,
      settlement_name: body.settlement || "",
      section: body.section || "Общее",
      text: body.text || "",
      source_url: body.source_url || "",
      date: body.date || "",
      author: body.author || "",
      attachment_path: "",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    localStorage.setItem("cityPassportUpdates", JSON.stringify([update, ...localUpdates]));
    return Promise.resolve({ ok: true, id });
  }
  if (method === "PUT" && path.startsWith("/api/updates/")) {
    const id = Number(path.split("/").pop());
    const body = JSON.parse(options.body || "{}");
    const next = localUpdates.map((item) => item.id === id ? {
      ...item,
      section: body.section || "Общее",
      text: body.text || "",
      source_url: body.source_url || "",
      date: body.date || "",
      author: body.author || "",
      updated_at: new Date().toISOString()
    } : item);
    localStorage.setItem("cityPassportUpdates", JSON.stringify(next));
    return Promise.resolve({ ok: true });
  }
  if (method === "PUT" && path.startsWith("/api/settlements/")) {
    const id = Number(path.split("/").pop());
    const body = JSON.parse(options.body || "{}");
    settlementEdits[id] = {
      ...(settlementEdits[id] || {}),
      comment: body.comment || "",
      potential: body.potential || "",
      provider_names: body.provider_names || ""
    };
    localStorage.setItem("cityPassportSettlementEdits", JSON.stringify(settlementEdits));
    return Promise.resolve({ ok: true });
  }
  return Promise.reject(new Error("Статическая версия не поддерживает этот запрос"));
}

async function init() {
  try {
    state.cities = await api("/api/cities");
    renderCities();
    await loadCity("alatau");
    bindEvents();
  } catch (error) {
    document.body.insertAdjacentHTML(
      "afterbegin",
      `<div class="panel" style="margin:16px auto;width:min(900px,calc(100% - 32px));padding:18px">` +
      `<strong>Нужно запустить импорт Excel.</strong><p>${error.message}</p></div>`
    );
  }
}

async function loadCity(slug) {
  const payload = await api(`/api/cities/${encodeURIComponent(slug)}`);
  state.city = payload.city;
  state.settlements = payload.settlements;
  state.photos = payload.photos;
  state.sources = payload.sources;
  state.updates = payload.updates;
  renderCity(payload);
}

function bindEvents() {
  $("#citySearch").addEventListener("input", renderCities);
  $("#openCity").addEventListener("click", () => {
    const query = $("#citySearch").value.trim().toLowerCase();
    const city = state.cities.find((item) => item.name.toLowerCase().includes(query)) || state.cities[0];
    if (city) location.hash = "city";
  });
  ["settlementFilter", "populationFilter", "priceFilter", "photoFilter", "sectionFilter"].forEach((id) => {
    $(`#${id}`).addEventListener("input", renderSettlements);
  });
  $("#photoSettlementFilter").addEventListener("input", renderPhotos);
  $("#updateForm").addEventListener("submit", submitUpdate);
  $("#settlementEditForm").addEventListener("submit", submitSettlementEdit);
  $("#cancelSettlementEdit").addEventListener("click", closeSettlementEdit);
  $("#resetForm").addEventListener("click", resetForm);
  $("#closeDialog").addEventListener("click", () => $("#photoDialog").close());
}

function renderCities() {
  const query = ($("#citySearch")?.value || "").trim().toLowerCase();
  const cities = state.cities.filter((city) => city.name.toLowerCase().includes(query));
  $("#cityList").innerHTML = cities.map((city) => `
    <article class="city-card">
      <div>
        <strong>${city.name}</strong>
        <span>${city.region || ""} · ${city.status || ""}</span>
      </div>
      <a class="secondary-button" href="#city">Открыть</a>
    </article>
  `).join("");
}

function renderCity(payload) {
  const { city, totals } = payload;
  $("#dataDate").textContent = city.data_date ? `Данные на ${city.data_date}` : "Данные из Excel";
  $("#cityTitle").textContent = `Паспорт города ${city.name}`;
  $("#totalPopulation").textContent = num(totals.population);
  $("#totalHouseholds").textContent = num(totals.households);
  $("#totalSettlements").textContent = num(totals.settlements);
  $("#totalPhotos").textContent = num(totals.photos);
  $("#avgHouse").textContent = money(totals.avgHouse);
  $("#avgSqm").textContent = money(totals.avgSqm);
  $("#analyticalNote").textContent = city.analytical_note || "Данные нужно дополнить.";
  $("#generalName").textContent = city.name;
  $("#generalRegion").textContent = city.region || "Данные нужно дополнить";
  $("#generalStatus").textContent = city.status || "Данные нужно дополнить";
  $("#generalDescription").textContent = city.description || "Данные нужно дополнить";

  renderFilterOptions();
  renderSettlements();
  renderHousing();
  renderTelecom();
  renderInfrastructure();
  renderCompetitors();
  renderPhotos();
  renderSources();
  renderUpdates();
}

function renderFilterOptions() {
  const options = [`<option value="">Все СНП</option>`].concat(
    state.settlements.map((item) => `<option>${item.name}</option>`)
  ).join("");
  $("#settlementFilter").innerHTML = options;
  $("#photoSettlementFilter").innerHTML = options;
  $("#formSettlement").innerHTML = [`<option value="">Без привязки</option>`].concat(
    state.settlements.map((item) => `<option>${item.name}</option>`)
  ).join("");
}

function filteredSettlements() {
  const settlement = $("#settlementFilter").value;
  const minPopulation = Number($("#populationFilter").value || 0);
  const maxPrice = Number($("#priceFilter").value || 0);
  const onlyPhotos = $("#photoFilter").checked;
  const section = $("#sectionFilter").value;
  return state.settlements.filter((item) => {
    const hasPhoto = state.photos.some((photo) => photo.settlement_id === item.id);
    if (settlement && item.name !== settlement) return false;
    if (minPopulation && (item.population || 0) < minPopulation) return false;
    if (maxPrice && (item.avg_sqm_price || 0) > maxPrice) return false;
    if (onlyPhotos && !hasPhoto) return false;
    if (section === "Телеком" && !item.broadband_b2c && !item.fttx && !item.xdsl) return false;
    if (section === "Конкуренты" && !item.provider_names) return false;
    if (section === "Жилье" && !item.avg_sqm_price) return false;
    return true;
  });
}

function renderSettlements() {
  const settlements = filteredSettlements();
  $("#visibleRows").textContent = `${settlements.length} строк`;
  $("#settlementCards").innerHTML = settlements.map((item) => {
    const photo = state.photos.find((entry) => entry.settlement_id === item.id);
    return `
      <article class="settlement-card">
        ${photo ? `<img src="${photo.src}" alt="${item.name}">` : `<div style="aspect-ratio:16/9;background:#eef3f5;display:grid;place-items:center;color:#5d6b78">Фото нужно добавить</div>`}
        <div class="settlement-card-body">
          <h3>${item.name}</h3>
          <div class="metric-pairs">
            <div><span>Население</span><strong>${num(item.population)}</strong></div>
            <div><span>Домохозяйства</span><strong>${num(item.households)}</strong></div>
            <div><span>Мин. кв.м</span><strong>${money(item.min_sqm_price)}</strong></div>
            <div><span>Макс. кв.м</span><strong>${money(item.max_sqm_price)}</strong></div>
          </div>
          <p>${item.comment || "Краткий комментарий нужно дополнить."}</p>
          <div class="tags">
            <span class="tag ${photo ? "good" : "warn"}">${photo ? "есть фото" : "нет фото"}</span>
            <span class="tag">ШПД: ${num(item.broadband_b2c)}</span>
            <span class="tag">Конкуренты: ${item.provider_count || "нет данных"}</span>
          </div>
          <button class="secondary-button edit-settlement-button" type="button" data-settlement-id="${item.id}">Изменить</button>
        </div>
      </article>
    `;
  }).join("");
  document.querySelectorAll("[data-settlement-id]").forEach((button) => {
    button.addEventListener("click", () => openSettlementEdit(Number(button.dataset.settlementId)));
  });
}

function renderHousing() {
  $("#housingTable").innerHTML = state.settlements.map((item) => `
    <tr>
      <td>${item.name}</td>
      <td>${money(item.min_sqm_price)}</td>
      <td>${money(item.max_sqm_price)}</td>
      <td>${money(item.avg_sqm_price)}</td>
      <td>${money(item.avg_house_price)}</td>
      <td>${item.examples || "Примеры домов нужно дополнить"}</td>
    </tr>
  `).join("");
}

function renderTelecom() {
  $("#telecomGrid").innerHTML = state.settlements.map((item) => `
    <article class="telecom-card">
      <h3>${item.name}</h3>
      <div class="metric-pairs">
        <div><span>ШПД</span><strong>${num(item.broadband_b2c)}</strong></div>
        <div><span>FTTx</span><strong>${num(item.fttx)}</strong></div>
        <div><span>xDSL</span><strong>${num(item.xdsl)}</strong></div>
        <div><span>ТВ</span><strong>${num(item.tv_b2c)}</strong></div>
      </div>
      <p><strong>Сеть Казахтелекома:</strong> ${item.has_kazakhtelecom || "Данные нужно дополнить"}</p>
      <p><strong>LTE/FWA:</strong> ${item.has_lte || "Данные нужно дополнить"} / ${item.has_fwa || "Данные нужно дополнить"}</p>
      <p><strong>Потенциал:</strong> ${item.potential || "Данные нужно дополнить"}</p>
    </article>
  `).join("");
}

function renderInfrastructure() {
  const fields = [
    ["Школы", "Данные нужно дополнить"],
    ["Детские сады", "Данные нужно дополнить"],
    ["Медицина", "Данные нужно дополнить"],
    ["Дороги", "Данные нужно дополнить"],
    ["Транспорт", "Данные нужно дополнить"],
    ["Социальные объекты", "Данные нужно дополнить"],
    ["Коммерческие объекты", "Данные нужно дополнить"]
  ];
  $("#infrastructureList").innerHTML = fields.map(([name, value]) => `
    <div class="todo-item"><strong>${name}</strong><span>${value}</span></div>
  `).join("");
}

function renderCompetitors() {
  $("#competitorList").innerHTML = state.settlements.map((item) => `
    <div class="todo-item">
      <strong>${item.name}</strong>
      <span>${item.provider_names || "Данные нужно дополнить"}</span>
    </div>
  `).join("");
}

function renderPhotos() {
  const settlement = $("#photoSettlementFilter").value;
  const photos = settlement
    ? state.photos.filter((photo) => photo.settlement_name === settlement)
    : state.photos;
  $("#photoGallery").innerHTML = photos.map((photo) => `
    <button class="photo-card" type="button" data-src="${photo.src}" data-caption="${photo.caption || photo.settlement_name || ""}">
      <img src="${photo.src}" alt="${photo.caption || photo.settlement_name || "Фото"}">
      <span>${photo.caption || photo.settlement_name || "Фото"}</span>
    </button>
  `).join("");
  document.querySelectorAll(".photo-card").forEach((button) => {
    button.addEventListener("click", () => {
      $("#dialogImage").src = button.dataset.src;
      $("#dialogCaption").textContent = button.dataset.caption;
      $("#photoDialog").showModal();
    });
  });
}

function renderSources() {
  $("#sourcesTable").innerHTML = state.sources.map((source) => `
    <tr>
      <td>${source.name || "-"}</td>
      <td>${source.url ? `<a href="${source.url}" target="_blank" rel="noreferrer">${source.url}</a>` : "-"}</td>
      <td>${source.date || "-"}</td>
      <td>${source.comment || "-"}</td>
      <td>${source.author || "-"}</td>
    </tr>
  `).join("");
}

function renderUpdates() {
  $("#updatesList").innerHTML = state.updates.length ? state.updates.map((item) => `
    <article class="update-card">
      <header>
        <div>
          <strong>${item.section || "Общее"} · ${item.settlement_name || state.city.name}</strong>
          <span class="tag">${item.author || "Автор не указан"}</span>
        </div>
        <button type="button" class="secondary-button" data-edit="${item.id}">Редактировать</button>
      </header>
      <p>${item.text || ""}</p>
      ${item.source_url ? `<a href="${item.source_url}" target="_blank" rel="noreferrer">${item.source_url}</a>` : ""}
    </article>
  `).join("") : `<div class="panel"><p>Пока нет ручных дополнений. Добавьте первую запись через форму.</p></div>`;

  document.querySelectorAll("[data-edit]").forEach((button) => {
    button.addEventListener("click", () => {
      const update = state.updates.find((item) => item.id === Number(button.dataset.edit));
      if (!update) return;
      $("#editId").value = update.id;
      $("#formSettlement").value = update.settlement_name || "";
      $("#formSection").value = update.section || "Общее";
      $("#formText").value = update.text || "";
      $("#formSource").value = update.source_url || "";
      $("#formDate").value = update.date || "";
      $("#formAuthor").value = update.author || "";
      location.hash = "add";
    });
  });
}

async function submitUpdate(event) {
  event.preventDefault();
  $("#formStatus").textContent = "Сохраняю...";
  const file = $("#formFile").files[0];
  const payload = {
    city: $("#formCity").value,
    settlement: $("#formSettlement").value,
    section: $("#formSection").value,
    text: $("#formText").value,
    source_url: $("#formSource").value,
    date: $("#formDate").value,
    author: $("#formAuthor").value
  };
  if (file) {
    payload.fileName = file.name;
    payload.fileData = await fileToDataUrl(file);
  }
  const editId = $("#editId").value;
  if (editId) {
    await api(`/api/updates/${editId}`, { method: "PUT", body: JSON.stringify(payload) });
  } else {
    await api("/api/updates", { method: "POST", body: JSON.stringify(payload) });
  }
  $("#formStatus").textContent = "Сохранено";
  resetForm(false);
  await loadCity("alatau");
}

function openSettlementEdit(id) {
  const settlement = state.settlements.find((item) => item.id === id);
  if (!settlement) return;
  $("#settlementEditId").value = settlement.id;
  $("#settlementEditName").value = settlement.name;
  $("#settlementEditComment").value = settlement.comment || "";
  $("#settlementEditPotential").value = settlement.potential || "";
  $("#settlementEditProviders").value = settlement.provider_names || "";
  $("#settlementEditForm").hidden = false;
  $("#settlementEditStatus").textContent = "";
  location.hash = "add";
  $("#settlementEditComment").focus();
}

function closeSettlementEdit() {
  $("#settlementEditForm").hidden = true;
  $("#settlementEditStatus").textContent = "";
}

async function submitSettlementEdit(event) {
  event.preventDefault();
  const id = $("#settlementEditId").value;
  $("#settlementEditStatus").textContent = "Сохраняю...";
  await api(`/api/settlements/${id}`, {
    method: "PUT",
    body: JSON.stringify({
      comment: $("#settlementEditComment").value,
      potential: $("#settlementEditPotential").value,
      provider_names: $("#settlementEditProviders").value
    })
  });
  $("#settlementEditStatus").textContent = "Изменения сохранены";
  await loadCity("alatau");
  $("#settlementEditForm").hidden = true;
}

function resetForm(clearStatus = true) {
  $("#editId").value = "";
  $("#formSettlement").value = "";
  $("#formSection").value = "Общее";
  $("#formText").value = "";
  $("#formSource").value = "";
  $("#formDate").value = "";
  $("#formAuthor").value = "";
  $("#formFile").value = "";
  if (clearStatus) $("#formStatus").textContent = "";
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

init();
