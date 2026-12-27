/* ========================================
   TablissNG 同步数据模型（版本 3）

   这个文件同时给两类调用方使用：

   1. shortcuts.html 通过 <script> 引入，
      挂到 window.TablissSyncModel。
   2. tests/ 下的 Node 测试直接加载，
      校验迁移与合并逻辑。

   版本 3 在版本 1 / 2 的基础上增加：

   - 每条快捷方式的稳定键 key（旧版已有）
     与独立更新时间 updatedAt。
   - groupOrder：每个分组自己的顺序列表
     与独立更新时间，改名、换图标不再
     触碰排序信息。
   - trash：已删除快捷方式的墓碑记录，
     防止其他设备把删除的网站“复活”。

   版本 1 / 2 的文档仍然可以完整读取，
   迁移时不会把任何现有快捷方式
   误判为已删除。
   ======================================== */

(function () {

  const SITE_MODEL_VERSION = 3;
  const SYNC_SCHEMA_V4 = 4;

  /* 回收站保留规则：最多 100 条，且只保留 30 天内的记录。 */

  const TRASH_MAX_ENTRIES = 100;
  const TRASH_RETENTION_DAYS = 30;

  const SITE_FIELD_LIMITS = {
    key: 100,
    label: 50,
    url: 2048,
    icon: 2048,
    groupId: 50,
    subgroupId: 50,
    updatedAt: 40
  };

  const GROUP_ORDER_LIMITS = {
    groups: 60,
    maxGroups: 60,
    itemsPerGroup: 200,
    subgroupsPerGroup: 12
  };

  const TRASH_FIELD_LIMITS = {
    ...SITE_FIELD_LIMITS,
    deletedAt: 40,
    originalIndex: 200
  };

  function isPlainObject(value) {
    return (
      Boolean(value)
      && typeof value === "object"
      && !Array.isArray(value)
    );
  }

  function clampString(value, limit) {
    return String(value ?? "").slice(0, limit);
  }

  function normaliseTimestamp(value, fallback = "") {
    const text = typeof value === "string" ? value : "";
    return text && text.length <= 40 ? text : fallback;
  }

  function normaliseSiteIcon(value) {
    const raw = String(value ?? "").trim();
    return /^https:\/\//i.test(raw) ? raw.slice(0, SITE_FIELD_LIMITS.icon) : "";
  }

  function normaliseSiteEntry(entry, fallbackTimestamp = "") {
    if (!isPlainObject(entry)) {
      return null;
    }

    const key = clampString(entry.key, SITE_FIELD_LIMITS.key);
    const label = clampString(entry.label, SITE_FIELD_LIMITS.label).trim();
    const url = clampString(entry.url, SITE_FIELD_LIMITS.url).trim();
    const groupId = clampString(entry.groupId, SITE_FIELD_LIMITS.groupId);
    const subgroupId = clampString(entry.subgroupId, SITE_FIELD_LIMITS.subgroupId).trim();
    const icon = normaliseSiteIcon(entry.icon);
    const updatedAt = normaliseTimestamp(entry.updatedAt, fallbackTimestamp);

    if (!key || !label || !groupId || !/^https?:\/\//i.test(url)) {
      return null;
    }

    const next = { key, label, url, groupId, icon, updatedAt };
    if (subgroupId) {
      next.subgroupId = subgroupId;
    }
    return next;
  }

  /* 保持原有 v1/v2 的站点字段规则，再补上 updatedAt。 */

  function normaliseSiteList(value, fallbackTimestamp = "") {
    if (!Array.isArray(value)) {
      return [];
    }

    const seenKeys = new Set();
    const sites = [];

    for (const entry of value.slice(0, 200)) {
      const site = normaliseSiteEntry(entry, fallbackTimestamp);

      if (!site || seenKeys.has(site.key)) {
        continue;
      }

      seenKeys.add(site.key);
      sites.push(site);
    }

    return sites;
  }

  function normaliseIconOverrides(value) {
    if (!isPlainObject(value)) {
      return {};
    }

    const overrides = {};

    for (const [key, icon] of Object.entries(value).slice(0, 300)) {
      const safeKey = clampString(key, SITE_FIELD_LIMITS.key);
      const safeIcon = String(icon ?? "");

      if (
        safeKey
        && (
          safeIcon.startsWith("data:image/")
          || /^https:\/\//i.test(safeIcon)
        )
      ) {
        overrides[safeKey] = safeIcon.slice(0, 500_000);
      }
    }

    return overrides;
  }

  function normaliseGroupOrder(value, fallbackTimestamp = "") {
    const order = {};

    if (!isPlainObject(value)) {
      return order;
    }

    for (const [groupId, entry] of Object.entries(value).slice(0, GROUP_ORDER_LIMITS.groups)) {
      const safeGroupId = clampString(groupId, SITE_FIELD_LIMITS.groupId);

      if (!safeGroupId || !isPlainObject(entry) || !Array.isArray(entry.items)) {
        continue;
      }

      const items = [];

      for (const item of entry.items.slice(0, GROUP_ORDER_LIMITS.itemsPerGroup)) {
        const key = clampString(item, SITE_FIELD_LIMITS.key);

        if (key && !items.includes(key)) {
          items.push(key);
        }
      }

      order[safeGroupId] = {
        items,
        updatedAt: normaliseTimestamp(entry.updatedAt, fallbackTimestamp)
      };
    }

    return order;
  }

  function normaliseSubgroups(value, fallbackTimestamp = "") {
    if (!Array.isArray(value)) {
      return [];
    }

    const seen = new Set();
    const out = [];

    for (const item of value.slice(0, GROUP_ORDER_LIMITS.subgroupsPerGroup)) {
      if (!isPlainObject(item)) {
        continue;
      }

      const id = clampString(item.id, SITE_FIELD_LIMITS.subgroupId).trim();
      const label = clampString(item.label, 40).trim();
      const en = clampString(item.en, 40).trim();

      if (!id || !label || seen.has(id)) {
        continue;
      }

      seen.add(id);
      const next = {
        id,
        label,
        updatedAt: normaliseTimestamp(item.updatedAt, fallbackTimestamp)
      };
      if (en) {
        next.en = en;
      }
      out.push(next);
    }

    return out;
  }

  function normaliseGroups(value, fallbackTimestamp = "") {
    if (!Array.isArray(value)) {
      return [];
    }

    const seen = new Set();
    const out = [];

    for (const item of value.slice(0, GROUP_ORDER_LIMITS.maxGroups)) {
      if (!isPlainObject(item)) {
        continue;
      }

      const id = clampString(item.id, SITE_FIELD_LIMITS.groupId).trim();
      const label = clampString(item.label, 40).trim();
      const en = clampString(item.en, 40).trim();
      const subgroups = normaliseSubgroups(item.subgroups, fallbackTimestamp);

      if (!id || !label || seen.has(id)) {
        continue;
      }

      seen.add(id);
      const next = {
        id,
        label,
        updatedAt: normaliseTimestamp(item.updatedAt, fallbackTimestamp)
      };
      if (en) {
        next.en = en;
      }
      if (subgroups.length > 0) {
        next.subgroups = subgroups;
      }
      out.push(next);
    }

    return out;
  }

  function reconcileSiteSubgroups(sites, groups) {
    if (!Array.isArray(sites) || !Array.isArray(groups) || groups.length === 0) {
      return Array.isArray(sites) ? sites : [];
    }

    const groupSubMap = new Map();
    for (const g of groups) {
      if (!g || !g.id) continue;
      const subSet = new Set(Array.isArray(g.subgroups) ? g.subgroups.map(sg => sg.id) : []);
      groupSubMap.set(g.id, subSet);
    }

    return sites.map(site => {
      if (!site || !site.subgroupId) return site;
      const subSet = groupSubMap.get(site.groupId);
      if (subSet && !subSet.has(site.subgroupId)) {
        const cleaned = { ...site };
        delete cleaned.subgroupId;
        return cleaned;
      }
      return site;
    });
  }

  function normaliseTrashEntry(entry) {
    if (!isPlainObject(entry)) {
      return null;
    }

    const key = clampString(entry.key, TRASH_FIELD_LIMITS.key);
    const deletedAt = normaliseTimestamp(entry.deletedAt);
    const purged = entry.purged === true;
    const purgedAt = normaliseTimestamp(entry.purgedAt);

    if (!key || !deletedAt) {
      return null;
    }

    /*
       精简墓碑（purged）：只保留 key 与时间戳，
       不携带名称、链接、分组、图标等任何站点内容，
       不可恢复，仅用于同步冲突判断。
    */

    if (purged) {
      return { key, deletedAt, purged: true, purgedAt: purgedAt || deletedAt };
    }

    const label = clampString(entry.label, TRASH_FIELD_LIMITS.label).trim();
    const url = clampString(entry.url, TRASH_FIELD_LIMITS.url).trim();
    const groupId = clampString(entry.groupId, TRASH_FIELD_LIMITS.groupId);
    const icon = normaliseSiteIcon(entry.icon);
    const originalGroupId = clampString(
      entry.originalGroupId ?? entry.groupId,
      TRASH_FIELD_LIMITS.groupId
    );
    const originalSubgroupId = typeof entry.originalSubgroupId === "string"
      ? entry.originalSubgroupId.trim().slice(0, TRASH_FIELD_LIMITS.subgroupId)
      : "";
    const originalIndex = Number.isFinite(Number(entry.originalIndex))
      ? Math.max(0, Math.min(TRASH_FIELD_LIMITS.originalIndex, Number(entry.originalIndex)))
      : 0;

    if (!label || !groupId || !/^https?:\/\//i.test(url)) {
      return null;
    }

    const normalised = { key, label, url, groupId, icon, deletedAt, originalGroupId, originalIndex, purged: false };
    if (originalSubgroupId) normalised.originalSubgroupId = originalSubgroupId;
    return normalised;
  }

  function normaliseTrashEntries(value, now = Date.now()) {
    if (!Array.isArray(value)) {
      return [];
    }

    const seenKeys = new Set();
    const entries = [];

    for (const entry of value.slice(0, 1000)) {
      const safeEntry = normaliseTrashEntry(entry);

      if (!safeEntry || seenKeys.has(safeEntry.key)) {
        continue;
      }

      seenKeys.add(safeEntry.key);
      entries.push(safeEntry);
    }

    return pruneTrashEntries(entries, now);
  }

  /* 回收站保留规则（对用户可见，必须与文档一致）：

     普通墓碑（可恢复）：
     1. 同一个 key 只保留删除时间最新的一条。
     2. 按删除时间从新到旧保留最近 100 条。
     3. 早于 30 天的记录直接丢弃。

     精简墓碑（purged，永久删除后的同步删除标记，
     不可恢复，用于防止离线旧设备把网站复活）：
     1. 只保存 key 与时间戳，不保存名称、链接、图标。
     2. 按永久删除时间从新到旧保留最近 500 条。
     3. 早于 180 天的记录直接丢弃
        （远长于普通墓碑，覆盖合理的离线窗口）。 */

  const PURGED_MAX_ENTRIES = 500;
  const PURGED_RETENTION_DAYS = 180;

  function pruneTrashEntries(entries, now = Date.now()) {
    const byKey = new Map();

    for (const entry of entries) {
      const existing = byKey.get(entry.key);

      if (
        !existing
        || (existing.purged === false && entry.purged === true)
        || (
          existing.purged === entry.purged
          && entry.deletedAt > existing.deletedAt
        )
      ) {
        byKey.set(entry.key, entry);
      }
    }

    const plainCutoff = new Date(now - TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();
    const purgedCutoff = new Date(now - PURGED_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();

    const plain = [];
    const purged = [];

    for (const entry of byKey.values()) {
      if (entry.purged) {
        if ((entry.purgedAt || entry.deletedAt) >= purgedCutoff) {
          purged.push(entry);
        }
      }

      else if (entry.deletedAt >= plainCutoff) {
        plain.push(entry);
      }
    }

    return [
      ...plain
        .sort((left, right) => right.deletedAt.localeCompare(left.deletedAt))
        .slice(0, TRASH_MAX_ENTRIES),
      ...purged
        .sort((left, right) => (right.purgedAt || right.deletedAt).localeCompare(left.purgedAt || left.deletedAt))
        .slice(0, PURGED_MAX_ENTRIES)
    ];
  }

  /* ========================================
     版本 1 / 2 → 版本 3 迁移

     迁移只补时间戳、构建排序、清空回收站，
     绝不会制造删除记录。
     ======================================== */

  function upgradeSitesToV3(sites, { timestamp } = {}) {
    const now = normaliseTimestamp(timestamp) || new Date().toISOString();
    const stamped = normaliseSiteList(sites, now).map(site => ({
      ...site,
      updatedAt: normaliseTimestamp(site.updatedAt) || now
    }));

    return {
      sites: stamped,
      groupOrder: buildGroupOrderFromSites(stamped, now),
      trash: []
    };
  }

  /* v1 与 v2 → v3 的统一升级入口。

     - v1（storedVersion < 2）：旧 customSites 只包含
       用户自建网站，预设需要并入 —— presetSites 优先，
       用户自建中与预设同 key 的记录按 v1 语义忽略。
     - v2 → v3：customSites 已是统一管理的权威数据。
       用户改名、改链接、移动分组、删除预设的结果
       必须原样保留，绝不重新并入预设，
       只补 updatedAt、构建排序。

     传入的 presetSites 仅在 v1 路径使用。
  */

  function upgradeCustomSitesToV3(storedVersion, entries, presetSites, { timestamp } = {}) {
    const now = normaliseTimestamp(timestamp) || new Date().toISOString();
    let base = Array.isArray(entries) ? entries : [];

    if (Number(storedVersion) < 2) {
      const presets = normaliseSiteList(presetSites, now);
      const presetKeys = new Set(presets.map(site => site.key));

      base = [
        ...presets,
        ...normaliseSiteList(base, now).filter(site => !presetKeys.has(site.key))
      ];
    }

    return upgradeSitesToV3(base, { timestamp: now });
  }

  function buildGroupOrderFromSites(sites, timestamp) {
    const order = {};

    for (const site of sites) {
      if (!order[site.groupId]) {
        order[site.groupId] = {
          items: [],
          updatedAt: timestamp
        };
      }

      if (!order[site.groupId].items.includes(site.key)) {
        order[site.groupId].items.push(site.key);
      }
    }

    return order;
  }

  /* 把任意旧版/新版云端文档规整成版本 3 结构。
     旧版文档不会产生删除记录。 */

  function normaliseV3Document(document, { now = Date.now(), fallbackTimestamp } = {}) {
    const doc = isPlainObject(document) ? document : {};
    const fallback = normaliseTimestamp(fallbackTimestamp)
      || normaliseTimestamp(doc.updatedAt)
      || new Date(now).toISOString();
    const version = Number(doc.version ?? doc.modelVersion ?? 1);

    if (version >= 3) {
      const normalisedGroups = Array.isArray(doc.groups)
        ? normaliseGroups(doc.groups, fallback)
        : null;
      const normalisedSites = normaliseSiteList(doc.customSites, fallback);
      const reconciledSites = normalisedGroups
        ? reconcileSiteSubgroups(normalisedSites, normalisedGroups)
        : normalisedSites;
      const result = {
        version: version >= 4 ? SYNC_SCHEMA_V4 : 3,
        updatedAt: fallback,
        customSites: reconciledSites,
        iconOverrides: normaliseIconOverrides(doc.iconOverrides),
        groupOrder: normaliseGroupOrder(doc.groupOrder, fallback),
        trash: normaliseTrashEntries(doc.trash, now)
      };

      if (normalisedGroups) {
        result.groups = normalisedGroups;
        result.groupsUpdatedAt = normaliseTimestamp(doc.groupsUpdatedAt, fallback);
      }

      return result;
    }

    const upgraded = upgradeSitesToV3(doc.customSites || [], { timestamp: fallback });

    return {
      version: 3,
      updatedAt: fallback,
      customSites: upgraded.sites,
      iconOverrides: normaliseIconOverrides(doc.iconOverrides),
      groupOrder: upgraded.groupOrder,
      trash: []
    };
  }

  /* ========================================
     自动合并

     规则（与 PR 描述一致）：

     - 快捷方式按稳定 key 合并，
       updatedAt 新的一方胜出。
     - 一方删除、另一方编辑时，
       时间新的意图胜出：
       删除时间更新 → 保持删除；
       编辑时间更新 → 恢复网站。
     - 分组排序按 groupOrder[groupId].updatedAt
       独立比较，不受改名影响。
     - 双方 updatedAt 相同但内容不同时，
       无法判定谁对，记入 conflicts，
       由冲突窗口交给用户选择。
     ======================================== */

  function mergeSyncDocuments(localDocument, cloudDocument, { now = Date.now() } = {}) {
    const local = normaliseV3Document(localDocument, { now });
    const cloud = normaliseV3Document(cloudDocument, { now });
    const conflicts = [];

    const localSites = new Map(local.customSites.map(site => [site.key, site]));
    const cloudSites = new Map(cloud.customSites.map(site => [site.key, site]));
    const localTrash = new Map(local.trash.map(entry => [entry.key, entry]));
    const cloudTrash = new Map(cloud.trash.map(entry => [entry.key, entry]));
    const mergedTrash = [];
    const mergedSites = [];
    const siteWinner = new Map();

    const allKeys = new Set([
      ...localSites.keys(),
      ...cloudSites.keys(),
      ...localTrash.keys(),
      ...cloudTrash.keys()
    ]);

    for (const key of allKeys) {
      const localLive = localSites.get(key);
      const cloudLive = cloudSites.get(key);
      const localDead = localTrash.get(key);
      const cloudDead = cloudTrash.get(key);

      if (localLive && cloudLive) {
        const winner =
          localLive.updatedAt > cloudLive.updatedAt
            ? localLive
            : cloudLive.updatedAt > localLive.updatedAt
              ? cloudLive
              : null;

        if (winner) {
          mergedSites.push({ ...winner });
          siteWinner.set(key, winner === localLive ? "local" : "cloud");
          continue;
        }

        if (sameSiteContent(localLive, cloudLive)) {
          mergedSites.push({ ...cloudLive });
          siteWinner.set(key, "cloud");
          continue;
        }

        conflicts.push({
          type: "site",
          id: key,
          message: `「${localLive.label}」在两台设备上都被修改，且无法判断先后`
        });

        const fallback = { ...cloudLive };
        mergedSites.push(fallback);
        siteWinner.set(key, "cloud");
        continue;
      }

      if (localLive || cloudLive) {
        const live = localLive || cloudLive;
        const tombstone = localLive ? cloudDead : localDead;
        const side = localLive ? "local" : "cloud";

        if (!tombstone) {
          mergedSites.push({ ...live });
          siteWinner.set(key, side);
          continue;
        }

        /*
           永久删除的精简墓碑（purged）代表用户
           明确的"永远不要这个网站"意图：
           无论另一台设备上的副本多新，一律不复活。
        */

        if (tombstone.purged) {
          mergedTrash.push({ ...tombstone });
          continue;
        }

        if (live.updatedAt > tombstone.deletedAt) {
          mergedSites.push({ ...live });
          siteWinner.set(key, side);
          continue;
        }

        if (live.updatedAt < tombstone.deletedAt) {
          mergedTrash.push({ ...tombstone });
          continue;
        }

        conflicts.push({
          type: "delete",
          id: key,
          message: `「${live.label}」在一台设备上被删除、另一台设备被修改，时间相同无法判断`
        });

        mergedTrash.push({ ...tombstone });
        continue;
      }

      /*
         两侧都有墓碑时：purged 永远压过普通墓碑
         （永久删除的意图不可被普通删除覆盖），
         同类之间取删除时间新的一方；
         只有一侧有墓碑时直接保留。
      */

      if (localDead && cloudDead) {
        if (localDead.purged !== cloudDead.purged) {
          mergedTrash.push({ ...(localDead.purged ? localDead : cloudDead) });
          continue;
        }

        const localDeleted = localDead.deletedAt || "";
        const cloudDeleted = cloudDead.deletedAt || "";
        const winner = localDeleted >= cloudDeleted ? localDead : cloudDead;
        const other = winner === localDead ? cloudDead : localDead;

        if (winner) {
          const mergedDead = { ...winner };
          if (
            !mergedDead.originalSubgroupId &&
            other &&
            !other.purged &&
            other.originalSubgroupId &&
            (other.deletedAt || "") === (winner.deletedAt || "") &&
            (other.originalGroupId || other.groupId) === (winner.originalGroupId || winner.groupId)
          ) {
            mergedDead.originalSubgroupId = other.originalSubgroupId;
          }
          mergedTrash.push(mergedDead);
        }

        continue;
      }

      const tombstone = localDead || cloudDead;

      if (tombstone) {
        mergedTrash.push({ ...tombstone });
      }
    }

    /* 分组排序：只比较排序自己的 updatedAt。 */

    const mergedOrder = {};
    const allGroupIds = new Set([
      ...Object.keys(local.groupOrder),
      ...Object.keys(cloud.groupOrder)
    ]);

    for (const groupId of allGroupIds) {
      const localOrder = local.groupOrder[groupId];
      const cloudOrder = cloud.groupOrder[groupId];

      if (localOrder && cloudOrder) {
        if (localOrder.updatedAt > cloudOrder.updatedAt) {
          mergedOrder[groupId] = { ...localOrder, items: [...localOrder.items] };
          continue;
        }

        if (cloudOrder.updatedAt > localOrder.updatedAt) {
          mergedOrder[groupId] = { ...cloudOrder, items: [...cloudOrder.items] };
          continue;
        }

        if (sameItemList(localOrder.items, cloudOrder.items)) {
          mergedOrder[groupId] = { ...cloudOrder, items: [...cloudOrder.items] };
          continue;
        }

        conflicts.push({
          type: "order",
          id: groupId,
          message: `分组「${groupId}」在两台设备上都被重新排序，且无法判断先后`
        });

        mergedOrder[groupId] = { ...cloudOrder, items: [...cloudOrder.items] };
        continue;
      }

      const single = localOrder || cloudOrder;

      if (single) {
        mergedOrder[groupId] = { ...single, items: [...single.items] };
      }
    }

    /* 把合并后仍然存在的网站补进排序，
       并剔除已被删除或已不存在的 key。 */

    const mergedSiteIds = new Set(mergedSites.map(site => site.key));

    for (const site of mergedSites) {
      const group = mergedOrder[site.groupId];

      if (!group) {
        mergedOrder[site.groupId] = {
          items: [site.key],
          updatedAt: site.updatedAt
        };
        continue;
      }

      if (!group.items.includes(site.key)) {
        group.items.push(site.key);
      }
    }

    for (const group of Object.values(mergedOrder)) {
      group.items = group.items.filter(key => mergedSiteIds.has(key));
    }

    /* 图标覆盖：跟随对应网站的胜者。

       覆盖的"存在"与"删除"都参与合并：

       - 对应网站本机胜出：本机有就用本机，
         本机没有（恢复自动图标）就删除云端旧覆盖；
       - 云端胜出：对称，采用相同规则；
       - 对应网站已不存在（被删除）：
         不残留任何图标覆盖，
         尤其是较大的本地 data URL。
    */

    const allIconKeys = new Set([
      ...Object.keys(local.iconOverrides),
      ...Object.keys(cloud.iconOverrides)
    ]);

    const mergedIconOverrides = {};

    for (const key of allIconKeys) {
      /*
         对应网站已不存在时：
         只有确认被删除（存在墓碑）才清理覆盖，
         防止残留较大的本地 data URL；
         无站点也无墓碑的孤儿覆盖保持原样。
      */

      if (
        !mergedSiteIds.has(key)
        && (
          localTrash.has(key)
          || cloudTrash.has(key)
        )
      ) {
        continue;
      }

      const hasLocal = Object.prototype.hasOwnProperty.call(local.iconOverrides, key);
      const hasCloud = Object.prototype.hasOwnProperty.call(cloud.iconOverrides, key);
      const localIcon = hasLocal ? local.iconOverrides[key] : undefined;
      const cloudIcon = hasCloud ? cloud.iconOverrides[key] : undefined;
      const winner = siteWinner.get(key);

      let chosen;

      if (winner === "local") {
        chosen = hasLocal ? localIcon : undefined;
      }

      else if (winner === "cloud") {
        chosen = hasCloud ? cloudIcon : undefined;
      }

      else {
        chosen = hasLocal ? localIcon : cloudIcon;
      }

      if (chosen !== undefined) {
        mergedIconOverrides[key] = chosen;
      }
    }

    const trashById = new Map();

    for (const entry of mergedTrash) {
      const existing = trashById.get(entry.key);

      if (!existing || entry.deletedAt > existing.deletedAt) {
        trashById.set(entry.key, entry);
      }
    }

    const trash = pruneTrashEntries([...trashById.values()], now);

    const hasGroups = Array.isArray(local.groups) || Array.isArray(cloud.groups);
    let mergedGroups;
    let mergedGroupsUpdatedAt;

    if (hasGroups) {
      const localList = Array.isArray(local.groups) ? local.groups : [];
      const cloudList = Array.isArray(cloud.groups) ? cloud.groups : [];
      const localTs = local.groupsUpdatedAt || "";
      const cloudTs = cloud.groupsUpdatedAt || "";
      const primary = localTs >= cloudTs && localList.length > 0 ? localList : (cloudList.length > 0 ? cloudList : localList);
      const secondary = primary === localList ? cloudList : localList;
      const localById = new Map(localList.map(g => [g.id, g]));
      const cloudById = new Map(cloudList.map(g => [g.id, g]));

      // 记录在各自来源侧合法归属且最终胜出的站点所使用的 (groupId, subgroupId)
      const siteWinnerSource = new Map();
      for (const s of mergedSites) {
        if (!s.subgroupId) continue;
        const lSite = localSites.get(s.key);
        const cSite = cloudSites.get(s.key);
        const fromLocal = Boolean(lSite && lSite.groupId === s.groupId && lSite.subgroupId === s.subgroupId && lSite.updatedAt === s.updatedAt);
        const fromCloud = Boolean(cSite && cSite.groupId === s.groupId && cSite.subgroupId === s.subgroupId && cSite.updatedAt === s.updatedAt);
        const pairKey = `${s.groupId}\0${s.subgroupId}`;
        const prev = siteWinnerSource.get(pairKey) || { local: false, cloud: false };
        if (fromLocal) prev.local = true;
        if (fromCloud) prev.cloud = true;
        siteWinnerSource.set(pairKey, prev);
      }

      const mergeSubgroupLists = (groupId, localGroup, cloudGroup) => {
        const lSubs = Array.isArray(localGroup?.subgroups) ? localGroup.subgroups : [];
        const cSubs = Array.isArray(cloudGroup?.subgroups) ? cloudGroup.subgroups : [];
        if (lSubs.length === 0 && cSubs.length === 0) return [];
        const lGroupTs = localGroup?.updatedAt || "";
        const cGroupTs = cloudGroup?.updatedAt || "";
        const localIsPrimary = lGroupTs >= cGroupTs;
        const pSubs = localIsPrimary ? lSubs : cSubs;
        const sSubs = localIsPrimary ? cSubs : lSubs;
        const pMap = new Map(pSubs.map(sg => [sg.id, sg]));
        const sMap = new Map(sSubs.map(sg => [sg.id, sg]));
        const primaryOnlyCount = pSubs.filter(sg => !sMap.has(sg.id)).length;
        const result = [];
        const seen = new Set();

        for (const sg of pSubs) {
          if (seen.has(sg.id)) continue;
          seen.add(sg.id);
          const other = sMap.get(sg.id);
          if (other && (other.updatedAt || "") > (sg.updatedAt || "")) {
            result.push({ ...other });
          } else {
            result.push({ ...sg });
          }
        }

        for (const sg of sSubs) {
          if (seen.has(sg.id)) continue;
          const pairKey = `${groupId}\0${sg.id}`;
          const src = siteWinnerSource.get(pairKey);
          const rescuedBySecondarySite = Boolean(
            src && (localIsPrimary ? src.cloud : src.local)
          );
          const concurrentDivergentAdd = primaryOnlyCount > 0;
          const newerThanPrimaryGroup = (sg.updatedAt || "") > (localIsPrimary ? lGroupTs : cGroupTs);
          if (rescuedBySecondarySite || concurrentDivergentAdd || newerThanPrimaryGroup) {
            seen.add(sg.id);
            result.push({ ...sg });
          }
        }

        return result.slice(0, GROUP_ORDER_LIMITS.subgroupsPerGroup);
      };

      const mergeSingleGroup = (groupId) => {
        const lg = localById.get(groupId);
        const cg = cloudById.get(groupId);
        if (!lg) return { ...cg };
        if (!cg) return { ...lg };
        const winner = (lg.updatedAt || "") >= (cg.updatedAt || "") ? lg : cg;
        const mergedSubs = mergeSubgroupLists(groupId, lg, cg);
        const next = { ...winner };
        if (mergedSubs.length > 0) next.subgroups = mergedSubs;
        else delete next.subgroups;
        return next;
      };

      const activeGroupIds = new Set(mergedSites.map(s => s.groupId));
      const seenGroupIds = new Set();
      mergedGroups = [];

      for (const g of primary) {
        if (seenGroupIds.has(g.id)) continue;
        seenGroupIds.add(g.id);
        mergedGroups.push(mergeSingleGroup(g.id));
      }

      for (const g of secondary) {
        if (seenGroupIds.has(g.id) || !activeGroupIds.has(g.id)) continue;
        seenGroupIds.add(g.id);
        mergedGroups.push(mergeSingleGroup(g.id));
      }

      mergedGroupsUpdatedAt = localTs >= cloudTs ? localTs : cloudTs;
    }

    const finalSites = hasGroups
      ? reconcileSiteSubgroups(mergedSites, mergedGroups)
      : mergedSites;
    const hasSubgroupHierarchy =
      local.version >= SYNC_SCHEMA_V4
      || cloud.version >= SYNC_SCHEMA_V4
      || (Array.isArray(mergedGroups) && mergedGroups.some(g => Array.isArray(g.subgroups) && g.subgroups.length > 0))
      || finalSites.some(s => Boolean(s.subgroupId));

    const mergedDoc = {
      version: hasSubgroupHierarchy ? SYNC_SCHEMA_V4 : SITE_MODEL_VERSION,
      updatedAt: new Date(now).toISOString(),
      customSites: finalSites,
      iconOverrides: mergedIconOverrides,
      groupOrder: mergedOrder,
      trash
    };

    if (hasGroups) {
      mergedDoc.groups = mergedGroups;
      mergedDoc.groupsUpdatedAt = mergedGroupsUpdatedAt || new Date(now).toISOString();
    }

    return {
      document: mergedDoc,
      conflicts
    };
  }

  function sameSiteContent(left, right) {
    return (
      left.label === right.label
      && left.url === right.url
      && left.groupId === right.groupId
      && (left.subgroupId || "") === (right.subgroupId || "")
      && left.icon === right.icon
    );
  }

  function sameItemList(left, right) {
    return (
      left.length === right.length
      && left.every((key, index) => key === right[index])
    );
  }

  /* ========================================
     冲突处理策略

     - "merge"：默认，自动合并并保留双方
       能共存的全部更改（非破坏性）。
     - "cloud"：整体采用云端版本。
     - "local"：整体保留本机版本，
       仅在用户明确确认后使用。
     ======================================== */

  function applyConflictStrategy(strategy, localDocument, cloudDocument, { now = Date.now() } = {}) {
    if (strategy === "cloud") {
      return {
        document: normaliseV3Document(cloudDocument, { now }),
        conflicts: []
      };
    }

    if (strategy === "local") {
      return {
        document: normaliseV3Document(localDocument, { now }),
        conflicts: []
      };
    }

    return mergeSyncDocuments(localDocument, cloudDocument, { now });
  }

  const TablissSyncModel = {
    SITE_MODEL_VERSION,
    SYNC_SCHEMA_V4,
    GROUP_ORDER_LIMITS,
    TRASH_MAX_ENTRIES,
    TRASH_RETENTION_DAYS,
    PURGED_MAX_ENTRIES,
    PURGED_RETENTION_DAYS,
    normaliseSiteList,
    normaliseIconOverrides,
    normaliseGroupOrder,
    normaliseSubgroups,
    normaliseGroups,
    reconcileSiteSubgroups,
    normaliseTrashEntries,
    normaliseV3Document,
    upgradeSitesToV3,
    upgradeCustomSitesToV3,
    buildGroupOrderFromSites,
    mergeSyncDocuments,
    applyConflictStrategy,
    pruneTrashEntries
  };

  if (typeof globalThis !== "undefined") {
    globalThis.TablissSyncModel = TablissSyncModel;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = TablissSyncModel;
  }

})();
