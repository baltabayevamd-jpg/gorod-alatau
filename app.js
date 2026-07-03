(function () {
  const data = window.ALATAU_DATA;
  const state = {
    query: "",
    selected: data.places[0],
    galleryPlace: "all",
  };

  const el = {
    dataDate: document.getElementById("dataDate"),
    placeCount: document.getElementById("placeCount"),
    photoCount: document.getElementById("photoCount"),
    totalPopulation: document.getElementById("totalPopulation"),
    totalHouseholds: document.getElementById("totalHouseholds"),
    avgHouse: document.getElementById("avgHouse"),
    avgSqm: document.getElementById("avgSqm"),
    broadbandPenetration: document.getElementById("broadbandPenetration"),
    searchInput: document.getElementById("searchInput"),
    clearSearch: document.getElementById("clearSearch"),
    placeList: document.getElementById("placeList"),
    selectedDistrict: document.getElementById("selectedDistrict"),
    selectedName: document.getElementById("selectedName"),
    dPopulation: document.getElementById("dPopulation"),
    dHouseholds: document.getElementById("dHouseholds"),
    dAds: document.getElementById("dAds"),
    dBroadband: document.getElementById("dBroadband"),
    dAvgHouse: document.getElementById("dAvgHouse"),
    dAvgSqm: document.getElementById("dAvgSqm"),
    dFixed: document.getElementById("dFixed"),
    dTv: document.getElementById("dTv"),
    dFms: document.getElementById("dFms"),
    dAccounts: document.getElementById("dAccounts"),
    dCompetitors: document.getElementById("dCompetitors"),
    dComment: document.getElementById("dComment"),
    summaryTable: document.getElementById("summaryTable"),
    visibleCount: document.getElementById("visibleCount"),
    galleryFilter: document.getElementById("galleryFilter"),
    gallery: document.getElementById("gallery"),
    photoDialog: document.getElementById("photoDialog"),
    closeDialog: document.getElementById("closeDialog"),
    dialogImage: document.getElementById("dialogImage"),
    dialogCaption: document.getElementById("dialogCaption"),
  };

  function formatNumber(value) {
    if (value === null || value === undefined || value === "") return "нет данных";
    return new Intl.NumberFormat("ru-RU").format(value);
  }

  function formatCurrency(value) {
    if (value === null || value === undefined || value === "") return "нет данных";
    return `${formatNumber(value)} тг`;
  }

  function formatPercent(value) {
    if (value === null || value === undefined || value === "") return "нет данных";
    return `${String(value).replace(".", ",")}%`;
  }

  function normalize(text) {
    return String(text || "").toLowerCase().replace(/\s+/g, " ").trim();
  }

  function priority(place) {
    const population = place.population || 0;
    const penetration = place.penetration ?? 100;
    if (population >= 3000 && penetration < 45) return ["высокий", "high"];
    if (population >= 1000 && penetration < 65) return ["средний", "medium"];
    return ["низкий", "low"];
  }

  function filteredPlaces() {
    const query = normalize(state.query);
    return data.places.filter((place) => {
      if (!query) return true;
      return [place.name, place.district, place.comment, place.competitorNames]
        .map(normalize)
        .some((value) => value.includes(query));
    });
  }

  function setTotals() {
    el.dataDate.textContent = data.totals.date;
    el.placeCount.textContent = formatNumber(data.places.length);
    el.photoCount.textContent = formatNumber(data.totals.photos);
    el.totalPopulation.textContent = formatNumber(data.totals.population);
    el.totalHouseholds.textContent = formatNumber(data.totals.households);
    el.avgHouse.textContent = formatCurrency(data.totals.avgHouse);
    el.avgSqm.textContent = formatCurrency(data.totals.avgSqm);
    el.broadbandPenetration.textContent = formatPercent(data.totals.penetration);
  }

  function renderPlaceList() {
    const places = filteredPlaces();
    el.placeList.innerHTML = "";

    places.forEach((place) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `place-button${place.name === state.selected?.name ? " is-active" : ""}`;
      button.innerHTML = `
        <span>
          <strong>${place.name}</strong><br>
          <span>${place.district || "нет данных"}</span>
        </span>
        <span>${formatNumber(place.population)}</span>
      `;
      button.addEventListener("click", () => {
        state.selected = place;
        render();
      });
      el.placeList.appendChild(button);
    });

    if (!places.includes(state.selected) && places.length) {
      state.selected = places[0];
    }
  }

  function renderDetail() {
    const place = state.selected || data.places[0];
    const competitorText = place.competitorNames || place.competitors || "нет данных";
    el.selectedDistrict.textContent = place.district || "Алматинская область";
    el.selectedName.textContent = place.name;
    el.dPopulation.textContent = formatNumber(place.population);
    el.dHouseholds.textContent = formatNumber(place.households);
    el.dAds.textContent = formatNumber(place.ads);
    el.dBroadband.textContent = formatNumber(place.broadband);
    el.dAvgHouse.textContent = formatCurrency(place.avgHouse);
    el.dAvgSqm.textContent = formatCurrency(place.avgSqm);
    el.dFixed.textContent = formatNumber(place.fixedB2C);
    el.dTv.textContent = formatNumber(place.tv);
    el.dFms.textContent = formatNumber(place.fms);
    el.dAccounts.textContent = formatNumber(place.accounts);
    el.dCompetitors.textContent = competitorText;
    el.dComment.textContent = place.comment || "нет данных";
  }

  function renderTable() {
    const places = filteredPlaces();
    el.visibleCount.textContent = `${formatNumber(places.length)} строк`;
    el.summaryTable.innerHTML = "";

    places.forEach((place) => {
      const [label, level] = priority(place);
      const row = document.createElement("tr");
      row.innerHTML = `
        <td><strong>${place.name}</strong><br><span>${place.district || ""}</span></td>
        <td class="num">${formatNumber(place.population)}</td>
        <td class="num">${formatNumber(place.households)}</td>
        <td class="num">${formatNumber(place.broadband)}</td>
        <td class="num"><span class="signal ${level}">${formatPercent(place.penetration)}</span></td>
        <td class="num">${formatCurrency(place.avgHouse)}</td>
        <td class="num">${formatCurrency(place.avgSqm)}</td>
        <td>${place.competitors || "нет данных"}</td>
      `;
      row.addEventListener("click", () => {
        state.selected = place;
        render();
        document.querySelector(".detail").scrollIntoView({ behavior: "smooth", block: "start" });
      });
      el.summaryTable.appendChild(row);
    });
  }

  function renderGalleryFilter() {
    const current = el.galleryFilter.value || state.galleryPlace;
    const placesWithPhotos = Array.from(new Set(data.gallery.map((item) => item.place))).sort((a, b) =>
      a.localeCompare(b, "ru")
    );
    el.galleryFilter.innerHTML = `<option value="all">Все фото</option>`;
    placesWithPhotos.forEach((place) => {
      const option = document.createElement("option");
      option.value = place;
      option.textContent = place;
      el.galleryFilter.appendChild(option);
    });
    el.galleryFilter.value = placesWithPhotos.includes(current) ? current : "all";
  }

  function renderGallery() {
    const items =
      state.galleryPlace === "all"
        ? data.gallery
        : data.gallery.filter((item) => item.place === state.galleryPlace);
    el.gallery.innerHTML = "";

    items.forEach((item) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "photo-card";
      button.innerHTML = `<img src="${item.src}" alt="${item.caption}" loading="lazy"><span>${item.caption}</span>`;
      button.addEventListener("click", () => {
        el.dialogImage.src = item.src;
        el.dialogImage.alt = item.caption;
        el.dialogCaption.textContent = item.caption;
        el.photoDialog.showModal();
      });
      el.gallery.appendChild(button);
    });
  }

  function render() {
    renderPlaceList();
    renderDetail();
    renderTable();
    renderGallery();
  }

  el.searchInput.addEventListener("input", (event) => {
    state.query = event.target.value;
    render();
  });

  el.clearSearch.addEventListener("click", () => {
    state.query = "";
    el.searchInput.value = "";
    state.galleryPlace = "all";
    el.galleryFilter.value = "all";
    state.selected = data.places[0];
    render();
  });

  el.galleryFilter.addEventListener("change", (event) => {
    state.galleryPlace = event.target.value;
    renderGallery();
  });

  el.closeDialog.addEventListener("click", () => {
    el.photoDialog.close();
  });

  el.photoDialog.addEventListener("click", (event) => {
    if (event.target === el.photoDialog) {
      el.photoDialog.close();
    }
  });

  setTotals();
  renderGalleryFilter();
  render();
})();
