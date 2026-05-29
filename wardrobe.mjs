const itemDefaults = {
  photo: "",
  category: "上装",
  color: "",
  seasons: [],
  scenes: [],
  notes: "",
  usageCount: 0,
  lastUsedDate: "",
};

const jewelryDefaults = {
  photo: "",
  type: "耳环",
  color: "",
  material: "",
  styles: [],
  scenes: [],
  usageCount: 0,
  lastUsedDate: "",
};

export function createWardrobeStore(seed = {}) {
  return {
    items: seed.items ? [...seed.items] : [],
    jewelryItems: seed.jewelryItems ? [...seed.jewelryItems] : [],
    outfits: seed.outfits ? [...seed.outfits] : [],
  };
}

export function addItem(store, input) {
  const item = {
    id: input.id ?? createId("item"),
    name: input.name.trim(),
    ...itemDefaults,
    ...input,
    seasons: normalizeTags(input.seasons),
    scenes: normalizeTags(input.scenes),
    kind: "item",
  };
  store.items.push(item);
  return item;
}

export function addJewelryItem(store, input) {
  const item = {
    id: input.id ?? createId("jewelry"),
    name: input.name.trim(),
    ...jewelryDefaults,
    ...input,
    styles: normalizeTags(input.styles),
    scenes: normalizeTags(input.scenes),
    kind: "jewelry",
  };
  store.jewelryItems.push(item);
  return item;
}

export function deleteItem(store, itemId) {
  store.items = store.items.filter((item) => item.id !== itemId);
  for (const outfit of store.outfits) {
    outfit.itemIds = outfit.itemIds.filter((id) => id !== itemId);
  }
}

export function deleteJewelryItem(store, itemId) {
  store.jewelryItems = store.jewelryItems.filter((item) => item.id !== itemId);
  for (const outfit of store.outfits) {
    outfit.jewelryIds = outfit.jewelryIds.filter((id) => id !== itemId);
  }
}

export function planOutfit(store, input) {
  const outfit = {
    id: input.id ?? createId("outfit"),
    date: input.date,
    itemIds: [...(input.itemIds ?? [])],
    jewelryIds: [...(input.jewelryIds ?? [])],
    status: input.status ?? "planned",
  };
  store.outfits = store.outfits.filter((entry) => entry.date !== outfit.date);
  store.outfits.push(outfit);
  return outfit;
}

export function confirmOutfitWorn(store, outfitId) {
  const outfit = store.outfits.find((entry) => entry.id === outfitId);
  if (!outfit || outfit.status === "worn") {
    return outfit;
  }

  for (const item of store.items) {
    if (outfit.itemIds.includes(item.id)) {
      item.usageCount += 1;
      item.lastUsedDate = outfit.date;
    }
  }

  for (const item of store.jewelryItems) {
    if (outfit.jewelryIds.includes(item.id)) {
      item.usageCount += 1;
      item.lastUsedDate = outfit.date;
    }
  }

  outfit.status = "worn";
  return outfit;
}

export function getUsageSummary(store, filter = "all") {
  const items =
    filter === "jewelry"
      ? []
      : store.items.map((entry) => ({ ...entry, group: "衣物配饰" }));
  const jewelry =
    filter === "items"
      ? []
      : store.jewelryItems.map((entry) => ({ ...entry, group: "首饰" }));

  return [...items, ...jewelry].sort((a, b) => b.usageCount - a.usageCount);
}

export function hasPhoto(entry) {
  return typeof entry?.photo === "string" && entry.photo.trim().length > 0;
}

export function getOutfitForDate(store, date) {
  return store.outfits.find((entry) => entry.date === date);
}

export function hydrateOutfit(store, outfit) {
  if (!outfit) {
    return { items: [], jewelryItems: [] };
  }
  return {
    items: store.items.filter((item) => outfit.itemIds.includes(item.id)),
    jewelryItems: store.jewelryItems.filter((item) =>
      outfit.jewelryIds.includes(item.id),
    ),
  };
}

export function normalizeTags(value) {
  if (Array.isArray(value)) {
    return value.map((entry) => String(entry).trim()).filter(Boolean);
  }
  return String(value ?? "")
    .split(/[，,]/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function createId(prefix) {
  if (globalThis.crypto?.randomUUID) {
    return `${prefix}-${globalThis.crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
