const STORAGE_KEY = "k10DinnerState.v1";
const TODAY_KEY = getLocalDateKey();
const K10_ORIGIN = "日月光半導體高雄廠 K10 高雄市楠梓區楠梓科技產業園區經三路26號";

const defaultPlaces = Array.isArray(window.K10_DINNER_DEFAULTS)
  ? window.K10_DINNER_DEFAULTS
  : [];
const LEGACY_TEMPLATE_IDS = new Set([
  "station-rice-box",
  "jiachang-noodles",
  "houchang-braised",
  "youchang-hotpot",
  "nanzih-station-beef-noodle",
  "youchang-sushi-don",
  "jiachang-duck-rice",
  "post-work-salad",
  "home-simple",
  "houchang-steak",
  "spicy-noodle",
  "congee-soft",
  "fried-chicken-night",
  "healthy-bento",
  "family-diner",
  "houchang-mcdonalds",
  "youchang-dandan",
  "youchang-mos",
  "youchang-dominos",
  "youchang-pizzahut",
  "juguang-market",
  "pxmart-nanzih-zhongtai",
  "seven-new-houchang",
  "family-houjing",
  "seven-new-houjing",
  "family-youchang",
  "seven-xinjianchang",
  "seven-xinhongchang",
  "seven-osmanthus",
  "seven-xinchang",
  "family-houxin",
  "houjing-night-market-spicy"
]);

const ui = {
  todayLabel: document.querySelector("#todayLabel"),
  scorePill: document.querySelector("#scorePill"),
  resultEmoji: document.querySelector("#resultEmoji"),
  resultKicker: document.querySelector("#resultKicker"),
  resultTitle: document.querySelector("#resultTitle"),
  resultReason: document.querySelector("#resultReason"),
  resultLinks: document.querySelector("#resultLinks"),
  resultFacts: document.querySelector("#resultFacts"),
  pickButton: document.querySelector("#pickButton"),
  acceptButton: document.querySelector("#acceptButton"),
  routeButton: document.querySelector("#routeButton"),
  skipButton: document.querySelector("#skipButton"),
  moodSelect: document.querySelector("#moodSelect"),
  hungerSelect: document.querySelector("#hungerSelect"),
  paceSelect: document.querySelector("#paceSelect"),
  avoidRecentToggle: document.querySelector("#avoidRecentToggle"),
  rainToggle: document.querySelector("#rainToggle"),
  searchInput: document.querySelector("#searchInput"),
  candidateCount: document.querySelector("#candidateCount"),
  candidateList: document.querySelector("#candidateList"),
  historyList: document.querySelector("#historyList"),
  clearHistoryButton: document.querySelector("#clearHistoryButton"),
  addForm: document.querySelector("#addForm"),
  placeGrid: document.querySelector("#placeGrid"),
  exportButton: document.querySelector("#exportButton"),
  importInput: document.querySelector("#importInput")
};

let state = loadState();
let currentPick = null;

init();

function init() {
  ui.todayLabel.textContent = new Intl.DateTimeFormat("zh-TW", {
    month: "short",
    day: "numeric",
    weekday: "short"
  }).format(new Date());

  if (state.blockedDate !== TODAY_KEY) {
    state.blockedDate = TODAY_KEY;
    state.blocked = [];
    saveState();
  }

  bindEvents();
  renderAll();

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

function bindEvents() {
  ui.pickButton.addEventListener("click", pickDinner);
  ui.acceptButton.addEventListener("click", acceptDinner);
  ui.skipButton.addEventListener("click", skipDinner);
  ui.searchInput.addEventListener("input", () => renderCandidates());
  ui.clearHistoryButton.addEventListener("click", clearHistory);
  ui.addForm.addEventListener("submit", addPlace);
  ui.exportButton.addEventListener("click", exportState);
  ui.importInput.addEventListener("change", importState);

  document.querySelectorAll("input[name='transport'], input[name='budget']").forEach((input) => {
    input.addEventListener("change", handleSettingsChange);
  });

  [ui.moodSelect, ui.hungerSelect, ui.paceSelect, ui.avoidRecentToggle, ui.rainToggle].forEach(
    (control) => control.addEventListener("change", handleSettingsChange)
  );
}

function handleSettingsChange() {
  renderCandidates();
  if (currentPick) {
    setRouteLink(currentPick.place);
    renderResultLinks(currentPick.place);
  }
}

function loadState() {
  const fallback = {
    places: defaultPlaces.map(normalizePlace),
    history: [],
    blocked: [],
    blockedDate: TODAY_KEY
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;

    const saved = JSON.parse(raw);
    const savedPlaces = Array.isArray(saved.places) ? saved.places.map(normalizePlace) : [];
    const savedById = new Map(savedPlaces.map((place) => [place.id, place]));
    const defaultIds = new Set(defaultPlaces.map((place) => place.id));

    const mergedDefaults = defaultPlaces.map((place) => {
      const savedPlace = savedById.get(place.id);
      return normalizePlace({
        ...place,
        favorite: Boolean(savedPlace?.favorite),
        disabled: Boolean(savedPlace?.disabled)
      });
    });

    const customPlaces = savedPlaces.filter(
      (place) => !defaultIds.has(place.id) && !LEGACY_TEMPLATE_IDS.has(place.id)
    );

    return {
      places: [...mergedDefaults, ...customPlaces],
      history: Array.isArray(saved.history) ? saved.history.slice(0, 40) : [],
      blocked: Array.isArray(saved.blocked) ? saved.blocked : [],
      blockedDate: saved.blockedDate || TODAY_KEY
    };
  } catch {
    return fallback;
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function normalizePlace(place) {
  const minutes = place.minutes || {};
  const scooter = Number(minutes.scooter ?? place.minutes ?? 8);

  return {
    id: String(place.id || makeId("place")),
    title: String(place.title || "未命名晚餐"),
    area: String(place.area || "未設定"),
    emoji: String(place.emoji || "🍽️"),
    budget: clamp(Number(place.budget || 150), 40, 1000),
    minutes: {
      walk: clamp(Number(minutes.walk ?? scooter * 2.5), 0, 90),
      scooter: clamp(scooter, 0, 90),
      mrt: clamp(Number(minutes.mrt ?? scooter * 1.8), 0, 90)
    },
    moods: Array.isArray(place.moods) ? place.moods : ["any"],
    tags: Array.isArray(place.tags) ? place.tags : [],
    portion: place.portion || "normal",
    pace: Array.isArray(place.pace) ? place.pace : ["quick", "relaxed"],
    indoor: Boolean(place.indoor),
    parking: place.parking || "normal",
    source: place.source || "自訂",
    note: place.note || "",
    mapQuery: String(
      place.mapQuery || [place.title, place.area, "高雄市楠梓區"].filter(Boolean).join(" ")
    ),
    mapsUrl: normalizeMapsUrl(place.mapsUrl),
    favorite: Boolean(place.favorite),
    disabled: Boolean(place.disabled),
    custom: Boolean(place.custom)
  };
}

function getSettings() {
  const transport = document.querySelector("input[name='transport']:checked")?.value || "scooter";
  const budget = Number(document.querySelector("input[name='budget']:checked")?.value || 180);

  return {
    transport,
    budget,
    mood: ui.moodSelect.value,
    hunger: ui.hungerSelect.value,
    pace: ui.paceSelect.value,
    avoidRecent: ui.avoidRecentToggle.checked,
    rain: ui.rainToggle.checked
  };
}

function scorePlace(place, settings) {
  const reasons = [];
  const travel = place.minutes[settings.transport] ?? place.minutes.scooter;
  let score = 50;

  if (place.disabled) return { score: -999, reasons: ["已停用"] };
  if (state.blocked.includes(place.id)) return { score: -999, reasons: ["今日排除"] };

  const budgetGap = settings.budget - place.budget;
  if (budgetGap >= 0) {
    score += Math.min(16, budgetGap / 18);
    reasons.push(`約 $${place.budget}`);
  } else {
    score -= Math.min(38, Math.abs(budgetGap) / 4);
    reasons.push(`超出預算 $${Math.abs(budgetGap)}`);
  }

  const targetMinutes = getTargetMinutes(settings.transport, settings.pace);
  if (travel <= targetMinutes) {
    score += Math.min(18, (targetMinutes - travel + 2) * 1.4);
    reasons.push(`${transportLabel(settings.transport)}約 ${travel} 分`);
  } else {
    score -= Math.min(30, (travel - targetMinutes) * 2.3);
    reasons.push(`${travel} 分，稍遠`);
  }

  if (settings.mood !== "any") {
    if (place.moods.includes(settings.mood)) {
      score += 24;
      reasons.push(moodReason(settings.mood));
    } else if (place.moods.includes("any")) {
      score += 4;
    } else {
      score -= 12;
    }
  }

  if (settings.hunger === "hungry") {
    if (place.portion === "filling") {
      score += 18;
      reasons.push("飽足感高");
    }
    if (place.portion === "light") score -= 12;
  }

  if (settings.hunger === "light") {
    if (place.portion === "light") {
      score += 18;
      reasons.push("負擔較輕");
    }
    if (place.portion === "filling") score -= 10;
  }

  if (place.pace.includes(settings.pace)) {
    score += 14;
    if (settings.pace === "quick") reasons.push("省時間");
    if (settings.pace === "late") reasons.push("偏晚友善");
  }

  if (settings.rain) {
    if (place.indoor) {
      score += 12;
      reasons.push("雨天友善");
    } else {
      score -= 14;
    }
    if (place.parking === "busy") score -= 6;
    if (place.parking === "easy") score += 4;
  }

  if (settings.avoidRecent) {
    const recentIds = state.history.slice(0, 4).map((item) => item.id);
    const recentIndex = recentIds.indexOf(place.id);
    if (recentIndex >= 0) {
      score -= 75 - recentIndex * 12;
      reasons.push("最近吃過");
    }
  }

  if (place.favorite) {
    score += 8;
    reasons.push("收藏");
  }

  score += dailyJitter(place.id) * 10;

  return {
    score,
    reasons: dedupe(reasons).slice(0, 4)
  };
}

function getRankedPlaces() {
  const settings = getSettings();

  return state.places
    .map((place) => {
      const result = scorePlace(place, settings);
      return { place, score: result.score, reasons: result.reasons };
    })
    .filter((item) => item.score > -100)
    .sort((a, b) => b.score - a.score);
}

function pickDinner() {
  const ranked = getRankedPlaces().filter((item) => item.score > 5);

  if (ranked.length === 0) {
    currentPick = null;
    ui.scorePill.textContent = "無候選";
    ui.resultEmoji.textContent = "🍽️";
    ui.resultKicker.textContent = "條件太嚴格";
    ui.resultTitle.textContent = "先放寬一個條件";
    ui.resultReason.textContent = "今日排除或預算限制可能把候選清空了。";
    ui.acceptButton.disabled = true;
    ui.skipButton.disabled = true;
    setRouteLink(null);
    renderResultLinks(null);
    renderCandidates();
    return;
  }

  const shortList = ranked.slice(0, Math.min(8, ranked.length));
  const total = shortList.reduce((sum, item) => sum + Math.max(1, item.score), 0);
  let cursor = Math.random() * total;
  let selected = shortList[0];

  for (const item of shortList) {
    cursor -= Math.max(1, item.score);
    if (cursor <= 0) {
      selected = item;
      break;
    }
  }

  currentPick = selected;
  renderResult(selected);
  renderCandidates();
}

function renderResult(item) {
  const { place, score, reasons } = item;
  const settings = getSettings();
  const travel = place.minutes[settings.transport] ?? place.minutes.scooter;

  ui.scorePill.textContent = `${Math.round(Math.max(0, score))} 分`;
  ui.resultEmoji.textContent = place.emoji;
  ui.resultKicker.textContent = `${place.area} · 約 $${place.budget}`;
  ui.resultTitle.textContent = place.title;
  ui.resultReason.textContent = [reasons.join(" · "), place.note].filter(Boolean).join("。");
  ui.acceptButton.disabled = false;
  ui.skipButton.disabled = false;
  setRouteLink(place);
  renderResultLinks(place);

  replaceFacts([
    {
      icon: "icon-map",
      label: "區域",
      value: place.area
    },
    {
      icon: "icon-wallet",
      label: "預算",
      value: `約 $${place.budget}`
    },
    {
      icon: "icon-clock",
      label: "時間",
      value: `${transportLabel(settings.transport)} ${travel} 分`
    }
  ]);
}

function replaceFacts(facts) {
  ui.resultFacts.replaceChildren(
    ...facts.map((fact) => {
      const item = document.createElement("span");
      const icon = createIcon(fact.icon);
      const label = document.createElement("b");
      label.textContent = fact.label;
      item.append(icon, label, document.createTextNode(` ${fact.value}`));
      return item;
    })
  );
}

function acceptDinner() {
  if (!currentPick) return;

  const { place } = currentPick;
  state.history.unshift({
    id: place.id,
    title: place.title,
    area: place.area,
    emoji: place.emoji,
    budget: place.budget,
    mapQuery: place.mapQuery,
    mapsUrl: place.mapsUrl,
    date: new Date().toISOString()
  });
  state.history = state.history.slice(0, 30);
  saveState();

  ui.acceptButton.disabled = true;
  ui.resultKicker.textContent = "已記錄";
  renderAll();
}

function skipDinner() {
  if (!currentPick) return;
  state.blocked = dedupe([...state.blocked, currentPick.place.id]);
  saveState();
  pickDinner();
}

function clearHistory() {
  if (state.history.length === 0) return;
  if (!window.confirm("要清除最近紀錄嗎？")) return;
  state.history = [];
  saveState();
  renderAll();
}

function addPlace(event) {
  event.preventDefault();

  const formData = new FormData(event.currentTarget);
  const mood = formData.get("mood") || "any";
  const budget = clamp(Number(formData.get("budget") || 150), 40, 1000);
  const minutes = clamp(Number(formData.get("minutes") || 8), 1, 60);
  const title = String(formData.get("title") || "").trim();
  const area = String(formData.get("area") || "").trim();
  const mapInput = String(formData.get("mapQuery") || "").trim();
  const mapsUrl = normalizeMapsUrl(mapInput);
  const mapQuery = mapsUrl ? `${title} ${area} 高雄市楠梓區` : mapInput;

  if (!title || !area) return;

  const place = normalizePlace({
    id: `custom-${Date.now()}`,
    title,
    area,
    emoji: moodEmoji(mood),
    budget,
    minutes: {
      walk: Math.max(5, Math.round(minutes * 2.5)),
      scooter: minutes,
      mrt: Math.max(5, Math.round(minutes * 1.7))
    },
    moods: mood === "any" ? ["any"] : [mood],
    tags: ["自訂"],
    portion: mood === "light" ? "light" : "normal",
    pace: minutes <= 8 ? ["quick", "late"] : ["relaxed"],
    indoor: true,
    parking: "normal",
    source: "自訂",
    note: "你新增的常吃選項。",
    mapQuery,
    mapsUrl,
    custom: true
  });

  state.places.unshift(place);
  saveState();
  event.currentTarget.reset();
  renderAll();
}

function toggleFavorite(id) {
  updatePlace(id, (place) => {
    place.favorite = !place.favorite;
  });
}

function toggleDisabled(id) {
  updatePlace(id, (place) => {
    place.disabled = !place.disabled;
  });
}

function deletePlace(id) {
  const place = state.places.find((item) => item.id === id);
  if (!place?.custom) return;
  state.places = state.places.filter((item) => item.id !== id);
  state.history = state.history.filter((item) => item.id !== id);
  saveState();
  renderAll();
}

function updatePlace(id, mutator) {
  const place = state.places.find((item) => item.id === id);
  if (!place) return;
  mutator(place);
  saveState();
  renderAll();
}

function renderAll() {
  renderCandidates();
  renderHistory();
  renderPlaceGrid();
}

function renderCandidates() {
  const query = ui.searchInput.value.trim().toLowerCase();
  const ranked = getRankedPlaces();
  const visible = ranked.filter(({ place }) => {
    if (!query) return true;
    return [place.title, place.area, place.mapQuery, place.tags.join(" "), place.moods.join(" ")]
      .join(" ")
      .toLowerCase()
      .includes(query);
  });

  ui.candidateCount.textContent = String(visible.length);

  if (visible.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "沒有符合的候選。";
    ui.candidateList.replaceChildren(empty);
    return;
  }

  ui.candidateList.replaceChildren(
    ...visible.slice(0, 8).map(({ place, score, reasons }) => {
      const item = document.createElement("article");
      item.className = "candidate-card";

      const top = document.createElement("div");
      top.className = "candidate-top";

      const title = document.createElement("h3");
      title.textContent = `${place.emoji} ${place.title}`;

      const scoreTag = document.createElement("span");
      scoreTag.textContent = `${Math.round(Math.max(0, score))}`;

      top.append(title, scoreTag);

      const meta = document.createElement("p");
      meta.textContent = `${place.area} · 約 $${place.budget}`;

      const reason = document.createElement("p");
      reason.className = "candidate-reason";
      reason.textContent = reasons.slice(0, 3).join(" · ") || place.note;

      const links = document.createElement("div");
      links.className = "candidate-links";
      links.append(
        createMapAnchor(place, "icon-map", "地圖", getMapsUrl(place)),
        createMapAnchor(place, "icon-navigation", "導航", getDirectionsUrl(place, getSettings().transport))
      );

      const meter = document.createElement("div");
      meter.className = "score-meter";
      meter.style.setProperty("--score", `${clamp(score, 0, 120) / 1.2}%`);

      item.append(top, meta, reason, links, meter);
      item.addEventListener("click", () => {
        currentPick = { place, score, reasons };
        renderResult(currentPick);
      });

      return item;
    })
  );
}

function renderHistory() {
  if (state.history.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "還沒有紀錄。";
    ui.historyList.replaceChildren(empty);
    return;
  }

  ui.historyList.replaceChildren(
    ...state.history.slice(0, 6).map((entry) => {
      const item = document.createElement("article");
      item.className = "history-item";

      const title = document.createElement("strong");
      title.textContent = `${entry.emoji || "🍽️"} ${entry.title}`;

      const meta = document.createElement("span");
      meta.textContent = `${formatHistoryDate(entry.date)} · ${entry.area}`;

      item.append(title, meta);
      return item;
    })
  );
}

function renderPlaceGrid() {
  const sorted = [...state.places].sort((a, b) => {
    if (a.custom !== b.custom) return a.custom ? -1 : 1;
    if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
    return a.title.localeCompare(b.title, "zh-Hant");
  });

  ui.placeGrid.replaceChildren(
    ...sorted.map((place) => {
      const card = document.createElement("article");
      card.className = `place-card${place.disabled ? " disabled" : ""}`;

      const head = document.createElement("div");
      head.className = "place-head";

      const titleBlock = document.createElement("div");
      const title = document.createElement("h3");
      title.textContent = `${place.emoji} ${place.title}`;
      const meta = document.createElement("p");
      meta.textContent = `${place.area} · 約 $${place.budget}`;
      titleBlock.append(title, meta);

      const actions = document.createElement("div");
      actions.className = "mini-actions";

      const map = createMapAnchor(place, "icon-map", "開 Google Maps", getMapsUrl(place), true);
      const route = createMapAnchor(
        place,
        "icon-navigation",
        "從 K10 導航",
        getDirectionsUrl(place, getSettings().transport),
        true
      );

      const favorite = document.createElement("button");
      favorite.type = "button";
      favorite.className = `icon-button tiny${place.favorite ? " active" : ""}`;
      favorite.title = place.favorite ? "取消收藏" : "收藏";
      favorite.append(createIcon("icon-star"));
      favorite.addEventListener("click", () => toggleFavorite(place.id));

      const disable = document.createElement("button");
      disable.type = "button";
      disable.className = "icon-button tiny";
      disable.title = place.disabled ? "啟用" : "停用";
      disable.append(createIcon("icon-filter"));
      disable.addEventListener("click", () => toggleDisabled(place.id));

      actions.append(map, route, favorite, disable);

      if (place.custom) {
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "icon-button tiny danger";
        remove.title = "刪除自訂選項";
        remove.append(createIcon("icon-trash"));
        remove.addEventListener("click", () => deletePlace(place.id));
        actions.append(remove);
      }

      head.append(titleBlock, actions);

      const tags = document.createElement("div");
      tags.className = "tag-row";
      place.tags.slice(0, 4).forEach((tagText) => {
        const tag = document.createElement("span");
        tag.textContent = tagText;
        tags.append(tag);
      });

      card.append(head, tags);
      return card;
    })
  );
}

function exportState() {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    places: state.places,
    history: state.history
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `k10-dinner-${TODAY_KEY}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function importState(event) {
  const [file] = event.target.files;
  if (!file) return;

  const reader = new FileReader();
  reader.addEventListener("load", () => {
    try {
      const data = JSON.parse(String(reader.result || "{}"));
      const importedPlaces = Array.isArray(data.places) ? data.places.map(normalizePlace) : [];
      const merged = new Map(state.places.map((place) => [place.id, place]));
      importedPlaces.forEach((place) => merged.set(place.id, place));
      state.places = [...merged.values()];
      state.history = Array.isArray(data.history) ? data.history.slice(0, 30) : state.history;
      saveState();
      renderAll();
    } catch {
      window.alert("匯入失敗，請確認檔案格式。");
    } finally {
      event.target.value = "";
    }
  });
  reader.readAsText(file);
}

function setRouteLink(place) {
  if (!ui.routeButton) return;

  if (!place) {
    ui.routeButton.removeAttribute("href");
    ui.routeButton.classList.add("disabled");
    ui.routeButton.setAttribute("aria-disabled", "true");
    return;
  }

  ui.routeButton.href = getDirectionsUrl(place, getSettings().transport);
  ui.routeButton.classList.remove("disabled");
  ui.routeButton.setAttribute("aria-disabled", "false");
}

function renderResultLinks(place) {
  if (!ui.resultLinks) return;

  if (!place) {
    ui.resultLinks.replaceChildren();
    return;
  }

  ui.resultLinks.replaceChildren(
    createMapAnchor(place, "icon-map", "開 Google Maps", getMapsUrl(place)),
    createMapAnchor(place, "icon-navigation", "從 K10 導航", getDirectionsUrl(place, getSettings().transport))
  );
}

function createMapAnchor(place, iconId, label, href, iconOnly = false) {
  const anchor = document.createElement("a");
  anchor.className = iconOnly ? "icon-button tiny map-link" : "button map-link";
  anchor.href = href;
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
  anchor.title = label;
  anchor.setAttribute("aria-label", `${label}：${place.title}`);
  anchor.append(createIcon(iconId));
  if (!iconOnly) anchor.append(document.createTextNode(label));
  anchor.addEventListener("click", (event) => event.stopPropagation());
  return anchor;
}

function getMapsUrl(place) {
  if (place.mapsUrl) return place.mapsUrl;
  const query = place.mapQuery || `${place.title} ${place.area} 高雄市楠梓區`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function getDirectionsUrl(place, transport) {
  const destination = place.mapQuery || `${place.title} ${place.area} 高雄市楠梓區`;
  const params = new URLSearchParams({
    api: "1",
    origin: K10_ORIGIN,
    destination,
    travelmode: getTravelMode(transport)
  });

  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

function getTravelMode(transport) {
  return {
    walk: "walking",
    scooter: "driving",
    mrt: "transit"
  }[transport] || "driving";
}

function normalizeMapsUrl(value) {
  if (!value || typeof value !== "string" || !value.startsWith("http")) return "";

  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    const isGoogleMaps =
      (host === "www.google.com" || host === "google.com") && url.pathname.startsWith("/maps");
    const isShortMaps = host === "maps.app.goo.gl" || host === "goo.gl";

    return isGoogleMaps || isShortMaps ? url.toString() : "";
  } catch {
    return "";
  }
}

function createIcon(id) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `#${id}`);
  svg.append(use);
  return svg;
}

function getTargetMinutes(transport, pace) {
  const matrix = {
    quick: { walk: 12, scooter: 8, mrt: 12 },
    relaxed: { walk: 34, scooter: 16, mrt: 24 },
    late: { walk: 16, scooter: 9, mrt: 14 }
  };
  return matrix[pace]?.[transport] ?? 12;
}

function transportLabel(transport) {
  return {
    walk: "走路",
    scooter: "機車",
    mrt: "捷運"
  }[transport];
}

function moodReason(mood) {
  return {
    rice: "符合想吃飯",
    noodle: "符合想吃麵",
    soup: "有熱湯",
    spicy: "辣味命中",
    light: "清爽取向",
    snack: "小吃宵夜"
  }[mood];
}

function moodEmoji(mood) {
  return {
    rice: "🍚",
    noodle: "🍜",
    soup: "🍲",
    spicy: "🌶️",
    light: "🥗",
    snack: "🍢",
    any: "🍽️"
  }[mood];
}

function formatHistoryDate(dateString) {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("zh-TW", {
    month: "numeric",
    day: "numeric",
    weekday: "short"
  }).format(date);
}

function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dailyJitter(id) {
  const text = `${TODAY_KEY}:${id}`;
  let hash = 0;

  for (let index = 0; index < text.length; index += 1) {
    hash = (hash * 31 + text.charCodeAt(index)) >>> 0;
  }

  return (hash % 1000) / 1000;
}

function makeId(prefix) {
  if (globalThis.crypto?.randomUUID) return `${prefix}-${globalThis.crypto.randomUUID()}`;
  return `${prefix}-${Date.now()}-${Math.round(Math.random() * 100000)}`;
}

function clamp(value, min, max) {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function dedupe(items) {
  return [...new Set(items.filter(Boolean))];
}
