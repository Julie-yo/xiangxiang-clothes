import {
  addItem,
  addJewelryItem,
  confirmOutfitWorn,
  createWardrobeStore,
  deleteItem,
  deleteJewelryItem,
  getOutfitForDate,
  getUsageSummary,
  hasPhoto,
  hydrateOutfit,
  normalizeTags,
  planOutfit,
} from "./wardrobe.mjs";

const storageKey = "xiangxiang-wardrobe-v1";
const today = new Date().toISOString().slice(0, 10);
const colorMap = new Map([
  ["白色", "#efe9dd"],
  ["黑色", "#413d38"],
  ["金色", "#d8b46c"],
  ["银色", "#c8c8c8"],
  ["绿色", "#9daa91"],
  ["粉色", "#c99d94"],
  ["米色", "#d8c4a8"],
  ["蓝色", "#9fb0c7"],
]);

let store = loadStore();
let activeTab = "today";
let statsFilter = "all";
let itemPlannerCategory = "全部";
let jewelryPlannerType = "全部";

const screen = document.querySelector("#screen");
const title = document.querySelector("#screen-title");

document.querySelectorAll(".tab").forEach((button) => {
  button.addEventListener("click", () => {
    activeTab = button.dataset.tab;
    render();
  });
});

document.querySelector("#add-entry-button").addEventListener("click", () => {
  activeTab = "closet";
  render();
});

render();
registerServiceWorker();

function render() {
  document.querySelectorAll(".tab").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.tab === activeTab);
  });

  const views = {
    today: renderToday,
    closet: renderCloset,
    jewelry: renderJewelry,
    calendar: renderCalendar,
    stats: renderStats,
  };
  views[activeTab]();
}

function renderToday() {
  title.textContent = "今天穿搭";
  const outfit = getOutfitForDate(store, today);
  const hydrated = hydrateOutfit(store, outfit);

  screen.innerHTML = `
    <article class="hero-card">
      <div class="hero-row">
        <div>
          <p class="date">${formatDate(today)}</p>
          <h2>${outfit ? "今日已安排" : "还没有安排今天"}</h2>
        </div>
        <span class="status ${outfit?.status === "worn" ? "worn" : ""}">
          ${outfit?.status === "worn" ? "已穿" : "计划中"}
        </span>
      </div>
      <div class="actions">
        <button class="secondary-button" type="button" data-action="plan-today">
          添加/修改
        </button>
        <button class="primary-button" type="button" data-action="confirm-today" ${
          !outfit || outfit.status === "worn" ? "disabled" : ""
        }>
          确认已穿
        </button>
      </div>
    </article>
    ${renderOutfitSection("衣物与配饰", hydrated.items, "还没有选择衣物")}
    ${renderOutfitSection("首饰", hydrated.jewelryItems, "还没有选择首饰")}
  `;

  screen.querySelector('[data-action="plan-today"]').addEventListener("click", () => {
    renderPlanner(today);
  });
  screen.querySelector('[data-action="confirm-today"]').addEventListener("click", () => {
    if (outfit) {
      confirmOutfitWorn(store, outfit.id);
      saveStore();
      renderToday();
    }
  });
}

function renderCloset() {
  title.textContent = "衣橱";
  screen.innerHTML = `
    <form class="form-card" id="item-form">
      <h2>录入衣物/配饰</h2>
      ${photoField("item-photo", "衣物图片")}
      ${field("item-name", "名称", "白衬衫")}
      ${selectField("item-category", "品类", ["上装", "下装", "外套", "连衣裙", "鞋包", "围巾"])}
      ${field("item-color", "颜色", "白色")}
      ${field("item-seasons", "季节", "春, 夏")}
      ${field("item-scenes", "场景", "通勤, 约会")}
      <label class="field"><span>备注</span><textarea id="item-notes" placeholder="材质、版型、洗护提醒"></textarea></label>
      <button class="primary-button" type="submit">保存到衣橱</button>
    </form>
    <section class="section">
      <div class="section-head"><h2>衣物与配饰</h2><span class="muted">${store.items.length} 件</span></div>
      ${renderItemList(store.items, "还没有衣物，先录入一件。", "item")}
    </section>
  `;

  bindPhotoPreview("item-photo");
  screen.querySelector("#item-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const itemName = value("#item-name") || "未命名单品";
    if (!window.confirm(`确认添加「${itemName}」到衣橱吗？`)) {
      return;
    }

    addItem(store, {
      name: itemName,
      photo: await readImageInput("#item-photo"),
      category: value("#item-category"),
      color: value("#item-color"),
      seasons: normalizeTags(value("#item-seasons")),
      scenes: normalizeTags(value("#item-scenes")),
      notes: value("#item-notes"),
    });
    saveStore();
    renderCloset();
  });
  bindDeleteButtons();
}

function renderJewelry() {
  title.textContent = "首饰盒";
  screen.innerHTML = `
    <form class="form-card" id="jewelry-form">
      <h2>录入首饰</h2>
      ${photoField("jewelry-photo", "首饰图片")}
      ${field("jewelry-name", "名称", "金色耳环")}
      ${selectField("jewelry-type", "类型", ["耳环", "项链", "戒指", "手链", "胸针", "发饰"])}
      ${field("jewelry-color", "颜色", "金色")}
      ${field("jewelry-material", "材质", "珍珠 / 银 / 镀金")}
      ${field("jewelry-styles", "风格", "精致, 优雅")}
      ${field("jewelry-scenes", "场景", "通勤, 晚宴")}
      <button class="primary-button" type="submit">保存到首饰盒</button>
    </form>
    <section class="section">
      <div class="section-head"><h2>首饰</h2><span class="muted">${store.jewelryItems.length} 件</span></div>
      ${renderItemList(store.jewelryItems, "还没有首饰，先录入一件。", "jewelry")}
    </section>
  `;

  bindPhotoPreview("jewelry-photo");
  screen.querySelector("#jewelry-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const itemName = value("#jewelry-name") || "未命名首饰";
    if (!window.confirm(`确认添加「${itemName}」到首饰盒吗？`)) {
      return;
    }

    addJewelryItem(store, {
      name: itemName,
      photo: await readImageInput("#jewelry-photo"),
      type: value("#jewelry-type"),
      color: value("#jewelry-color"),
      material: value("#jewelry-material"),
      styles: normalizeTags(value("#jewelry-styles")),
      scenes: normalizeTags(value("#jewelry-scenes")),
    });
    saveStore();
    renderJewelry();
  });
  bindDeleteButtons();
}

function renderCalendar() {
  title.textContent = "穿搭日历";
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() + index);
    return date.toISOString().slice(0, 10);
  });

  screen.innerHTML = `
    <section class="panel">
      <h2>未来 7 天</h2>
      ${days
        .map((date) => {
          const outfit = getOutfitForDate(store, date);
          const count = (outfit?.itemIds.length ?? 0) + (outfit?.jewelryIds.length ?? 0);
          return `
            <div class="calendar-row">
              <div>
                <strong>${formatDate(date)}</strong>
                <p class="muted">${outfit ? `${count} 件单品` : "未安排"}</p>
              </div>
              <button class="secondary-button" type="button" data-plan-date="${date}">
                规划
              </button>
            </div>
          `;
        })
        .join("")}
    </section>
  `;

  screen.querySelectorAll("[data-plan-date]").forEach((button) => {
    button.addEventListener("click", () => renderPlanner(button.dataset.planDate));
  });
}

function renderStats() {
  title.textContent = "使用统计";
  const summary = getUsageSummary(store, statsFilter);
  const max = Math.max(1, ...summary.map((entry) => entry.usageCount));

  screen.innerHTML = `
    <section class="panel">
      <h2>使用频率</h2>
      <div class="chip-row">
        ${filterChip("all", "全部")}
        ${filterChip("items", "衣物")}
        ${filterChip("jewelry", "首饰")}
      </div>
      ${
        summary.length
          ? summary
              .map(
                (entry) => `
                  <div class="stat-row">
                    <div>
                      <strong>${entry.name}</strong>
                      <p class="muted">${entry.group} · 最近 ${entry.lastUsedDate || "未使用"}</p>
                    </div>
                    <div class="bar" aria-label="使用 ${entry.usageCount} 次">
                      <span style="width:${Math.max(8, (entry.usageCount / max) * 100)}%"></span>
                    </div>
                    <span class="usage-pill">${entry.usageCount} 次</span>
                  </div>
                `,
              )
              .join("")
          : emptyCard("暂无统计", "确认穿搭后，这里会显示衣物和首饰的使用频率。")
      }
    </section>
  `;

  screen.querySelectorAll("[data-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      statsFilter = button.dataset.filter;
      renderStats();
    });
  });
}

function renderPlanner(date) {
  title.textContent = "规划穿搭";
  const outfit = getOutfitForDate(store, date);

  screen.innerHTML = `
    <form class="form-card" id="planner-form">
      <h2>${formatDate(date)}</h2>
      <p class="muted">保存计划不会增加使用次数，只有回到“今天”确认已穿后才计数。</p>
      <h3>衣物与配饰</h3>
      ${plannerFilter("item-category-filter", itemPlannerCategory, ["全部", ...uniqueValues(store.items, "category")])}
      ${pickerGrid(
        filterByValue(store.items, "category", itemPlannerCategory),
        outfit?.itemIds ?? [],
        "item",
      )}
      <h3>首饰</h3>
      ${plannerFilter("jewelry-type-filter", jewelryPlannerType, ["全部", ...uniqueValues(store.jewelryItems, "type")])}
      ${pickerGrid(
        filterByValue(store.jewelryItems, "type", jewelryPlannerType),
        outfit?.jewelryIds ?? [],
        "jewelry",
      )}
      <button class="primary-button" type="submit">保存穿搭计划</button>
      <button class="secondary-button" type="button" data-action="back">返回</button>
    </form>
  `;

  screen.querySelector("#item-category-filter").addEventListener("change", (event) => {
    itemPlannerCategory = event.target.value;
    renderPlanner(date);
  });
  screen.querySelector("#jewelry-type-filter").addEventListener("change", (event) => {
    jewelryPlannerType = event.target.value;
    renderPlanner(date);
  });

  screen.querySelector("#planner-form").addEventListener("submit", (event) => {
    event.preventDefault();
    planOutfit(store, {
      date,
      itemIds: checkedValues("item"),
      jewelryIds: checkedValues("jewelry"),
    });
    saveStore();
    activeTab = date === today ? "today" : "calendar";
    render();
  });

  screen.querySelector('[data-action="back"]').addEventListener("click", render);
}

function renderOutfitSection(label, entries, emptyText) {
  return `
    <section class="section">
      <div class="section-head"><h2>${label}</h2><span class="muted">${entries.length} 件</span></div>
      ${renderItemList(entries, emptyText)}
    </section>
  `;
}

function renderItemList(entries, emptyText, deletableKind = "") {
  if (!entries.length) {
    return emptyCard("暂无内容", emptyText);
  }
  return `<div class="item-list">${entries.map((entry) => renderItemRow(entry, deletableKind)).join("")}</div>`;
}

function renderItemRow(entry, deletableKind = "") {
  const subtitle =
    entry.kind === "jewelry"
      ? `${entry.type} · ${entry.material || entry.color || "未填写"}`
      : `${entry.category} · ${entry.color || "未填写"}`;
  const icon = entry.kind === "jewelry" ? "✦" : "◐";
  return `
    <article class="item-row">
      ${
        hasPhoto(entry)
          ? `<img class="photo-thumb" src="${entry.photo}" alt="${entry.name}" />`
          : `<div class="swatch" style="--tone:${tone(entry.color)}">${icon}</div>`
      }
      <div class="item-meta">
        <strong>${entry.name}</strong>
        <span>${subtitle}</span>
      </div>
      <span class="usage-pill">${entry.usageCount} 次</span>
      ${
        deletableKind
          ? `<button class="delete-button" type="button" data-delete-kind="${deletableKind}" data-delete-id="${entry.id}">删除</button>`
          : ""
      }
    </article>
  `;
}

function pickerGrid(entries, selectedIds, name) {
  if (!entries.length) {
    return emptyCard("暂无可选单品", name === "item" ? "请先到衣橱录入衣物。" : "请先到首饰盒录入首饰。");
  }
  return `
    <div class="picker-grid">
      ${entries
        .map(
          (entry) => `
            <label class="picker-option">
              <input type="checkbox" name="${name}" value="${entry.id}" ${
                selectedIds.includes(entry.id) ? "checked" : ""
              } />
              <span>${entry.name}</span>
            </label>
          `,
        )
        .join("")}
    </div>
  `;
}

function plannerFilter(id, value, options) {
  return `
    <label class="field compact-field">
      <span>分类筛选</span>
      <select id="${id}">
        ${options
          .map(
            (option) =>
              `<option ${option === value ? "selected" : ""}>${option}</option>`,
          )
          .join("")}
      </select>
    </label>
  `;
}

function field(id, label, placeholder) {
  return `<label class="field"><span>${label}</span><input id="${id}" placeholder="${placeholder}" /></label>`;
}

function photoField(id, label) {
  return `
    <label class="photo-picker" for="${id}">
      <input id="${id}" type="file" accept="image/*" />
      <span class="photo-preview" data-preview="${id}">＋</span>
      <strong>${label}</strong>
      <small>选择或拍摄一张照片</small>
    </label>
  `;
}

function selectField(id, label, options) {
  return `
    <label class="field">
      <span>${label}</span>
      <select id="${id}">
        ${options.map((option) => `<option>${option}</option>`).join("")}
      </select>
    </label>
  `;
}

function filterChip(filter, label) {
  return `<button class="chip ${statsFilter === filter ? "is-active" : ""}" type="button" data-filter="${filter}">${label}</button>`;
}

function emptyCard(heading, text) {
  return `<article class="empty-card"><div class="empty-mark">◇</div><h2>${heading}</h2><p class="muted">${text}</p></article>`;
}

function checkedValues(name) {
  return [...screen.querySelectorAll(`input[name="${name}"]:checked`)].map(
    (input) => input.value,
  );
}

function value(selector) {
  return screen.querySelector(selector).value.trim();
}

function bindDeleteButtons() {
  screen.querySelectorAll("[data-delete-id]").forEach((button) => {
    button.addEventListener("click", () => {
      const entry = findEntry(button.dataset.deleteKind, button.dataset.deleteId);
      if (!entry || !window.confirm(`确认删除「${entry.name}」吗？相关穿搭计划也会移除它。`)) {
        return;
      }

      if (button.dataset.deleteKind === "item") {
        deleteItem(store, button.dataset.deleteId);
        saveStore();
        renderCloset();
      } else {
        deleteJewelryItem(store, button.dataset.deleteId);
        saveStore();
        renderJewelry();
      }
    });
  });
}

function findEntry(kind, id) {
  const entries = kind === "item" ? store.items : store.jewelryItems;
  return entries.find((entry) => entry.id === id);
}

function uniqueValues(entries, key) {
  return [...new Set(entries.map((entry) => entry[key]).filter(Boolean))];
}

function filterByValue(entries, key, value) {
  if (value === "全部") {
    return entries;
  }
  return entries.filter((entry) => entry[key] === value);
}

function bindPhotoPreview(id) {
  const input = screen.querySelector(`#${id}`);
  const preview = screen.querySelector(`[data-preview="${id}"]`);
  input.addEventListener("change", async () => {
    const image = await readImageInput(`#${id}`);
    preview.innerHTML = image ? `<img src="${image}" alt="" />` : "＋";
  });
}

function readImageInput(selector) {
  const file = screen.querySelector(selector).files?.[0];
  if (!file) {
    return Promise.resolve("");
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(String(reader.result)));
    reader.addEventListener("error", () => reject(reader.error));
    reader.readAsDataURL(file);
  });
}

function tone(color) {
  return colorMap.get(color) ?? "#d9c9b0";
}

function formatDate(date) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(new Date(`${date}T12:00:00`));
}

function loadStore() {
  const raw = localStorage.getItem(storageKey);
  if (!raw) {
    return createWardrobeStore();
  }
  try {
    return createWardrobeStore(JSON.parse(raw));
  } catch {
    return createWardrobeStore();
  }
}

function saveStore() {
  localStorage.setItem(storageKey, JSON.stringify(store));
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }

  if (!["http:", "https:"].includes(window.location.protocol)) {
    return;
  }

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // The app still works without offline caching.
    });
  });
}
