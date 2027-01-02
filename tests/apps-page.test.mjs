import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const repoRoot = path.resolve(import.meta.dirname, "..");
const appsHtml = fs.readFileSync(path.join(repoRoot, "apps.html"), "utf8").replace(/\r\n/g, "\n");

function extractInlineScript(html) {
  const matches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(matches.length >= 2, "apps.html should contain theme bootstrap and main app script");
  return matches[matches.length - 1][1];
}

function bootPureFuyuHelpers() {
  const script = extractInlineScript(appsHtml);
  const start = script.indexOf("const FUYU_DEFAULT_GROUPS =");
  const end = script.indexOf("/* ============================================================\n     3. 运行时状态");
  const fnStart = script.indexOf("function normaliseUrlForDedup(");
  const fnEnd = script.indexOf("function hasLegacyMessyGroups()");
  const rankStart = script.indexOf("function computeRecentScore(");
  const rankEnd = script.indexOf("function getRankedSites(");
  assert.ok(start > -1 && end > start, "should locate group/site definitions");
  assert.ok(fnStart > -1 && fnEnd > fnStart, "should locate pure reorg helpers");
  assert.ok(rankStart > -1 && rankEnd > rankStart, "should locate click ranking helper");

  const code = [
    script.slice(start, end),
    script.slice(fnStart, fnEnd),
    script.slice(rankStart, rankEnd),
    "module.exports = { parseSubgroupPrefix, buildSubgroupVisualMeta, scoreBookmark, normalExtra, safeEntry, readEntries, probeTarget, describeProbe, recentVisits, FUYU_DEFAULT_GROUPS, KNOWN_GROUP_META, PRESET_SITES, normaliseUrlForDedup, displayDomain, buildReorgPlan, reorderSiteByDrag, reorderGroupsList, removeEmptyGroupsList, moveSitesToGroup, batchDeleteSites, cleanTrackingParams, guessLabelFromUrl, insertKeyAtOriginalIndex, shouldClearDirtyAfterPush, parseBrowserBookmarksHtml, filterSitesByDormancy, computeRecentScore, rankSitesByClicks, matchSelfHostedIcon, isPrivateOrLocalHost, resolveParentIconOrigins, buildIconCandidates, resolveGroupLabel, guessGroupEn, resolveGroupEn, getPinyinInitials, matchSearchGroups, addSubgroupToMacro, deleteSubgroupFromMacro, mergeGroupIntoMacro, extractSubgroupToMacro };"
  ].join("\n");

  const sandbox = { module: { exports: {} }, URL };
  vm.runInNewContext(code, sandbox);
  return sandbox.module.exports;
}

test("apps.html adheres to Fuyu visual tokens and shared sync contract", () => {
  for (const token of [
    "--fy-paper: #f8ecd9",
    "--fy-paper: #102421",
    "fuyu_long_scroll_theme",
    "tabliss-shortcuts-custom-sites-v1",
    "tabliss-shortcuts-sync-token-v1",
    "https://tablissng-sync.o-ous.workers.dev/sync",
    "fuyu-apps-click-stats-v1",
    "./sync-model.js"
  ]) {
    assert.ok(appsHtml.includes(token), `apps.html should include ${token}`);
  }
});

test("apps.html defines 6 clean categories and 68 deduplicated self-hosted presets", () => {
  const { FUYU_DEFAULT_GROUPS, PRESET_SITES, normaliseUrlForDedup } = bootPureFuyuHelpers();
  assert.equal(FUYU_DEFAULT_GROUPS.length, 6);
  const groupIds = new Set(FUYU_DEFAULT_GROUPS.map(g => g.id));
  assert.equal(PRESET_SITES.length, 68);

  const seenKeys = new Set();
  const seenUrls = new Set();
  for (const s of PRESET_SITES) {
    assert.ok(groupIds.has(s.groupId), `site ${s.key} must belong to one of 6 categories`);
    assert.ok(!seenKeys.has(s.key), `duplicate site key: ${s.key}`);
    seenKeys.add(s.key);
    const norm = normaliseUrlForDedup(s.url);
    assert.ok(!seenUrls.has(norm), `duplicate preset URL: ${s.url}`);
    seenUrls.add(norm);
    assert.ok(s.icon.startsWith("https://icons.o-ous.com/icons/"), `icon must be self-hosted: ${s.icon}`);
  }
});

test("buildReorgPlan consolidates legacy 12 groups, deduplicates URLs, and keeps custom groups intact", () => {
  const { buildReorgPlan } = bootPureFuyuHelpers();
  const legacyGroups = [
    { id: "home", label: "主页" },
    { id: "mail", label: "邮箱" },
    { id: "forum", label: "论坛" },
    { id: "tools", label: "工具" },
    { id: "my_custom", label: "私藏文档" }
  ];
  const legacySites = [
    { key: "outlook", label: "Outlook", url: "https://outlook.live.com/", groupId: "home", icon: "" },
    { key: "preset-mail-outlook", label: "Outlook", url: "https://outlook.live.com/", groupId: "mail", icon: "" },
    { key: "github", label: "GitHub", url: "https://github.com/", groupId: "tools", icon: "" },
    { key: "keylol", label: "其乐 Keylol", url: "https://keylol.com/", groupId: "forum", icon: "" },
    { key: "custom-1", label: "个人Wiki", url: "https://wiki.o-ous.com/", groupId: "my_custom", icon: "" }
  ];

  const plan = buildReorgPlan(legacySites, legacyGroups);
  assert.equal(plan.removedDuplicates.length, 1);
  assert.equal(plan.nextSites.length, 4);
  assert.equal(plan.nextGroups.length, 7); // 6 Fuyu groups + 1 preserved custom group
  assert.ok(plan.nextGroups.some(g => g.id === "my_custom" && g.label === "私藏文档"));

  const outlook = plan.nextSites.find(s => s.url === "https://outlook.live.com/");
  assert.equal(outlook.groupId, "work");
  const keylol = plan.nextSites.find(s => s.key === "keylol");
  assert.equal(keylol.groupId, "game");
  const wiki = plan.nextSites.find(s => s.key === "custom-1");
  assert.equal(wiki.groupId, "my_custom");
});

test("rankSitesByClicks returns top 5 sites strictly in descending click order", () => {
  const { PRESET_SITES, normaliseUrlForDedup, rankSitesByClicks } = bootPureFuyuHelpers();
  const stats = {
    [normaliseUrlForDedup("https://www.notion.so/")]: { count: 7, lastAt: 100 },
    [normaliseUrlForDedup("https://chatgpt.com/")]: { count: 28, lastAt: 200 },
    [normaliseUrlForDedup("https://www.bilibili.com/")]: { count: 15, lastAt: 500 },
    [normaliseUrlForDedup("https://github.com/")]: { count: 19, lastAt: 300 },
    [normaliseUrlForDedup("https://gemini.google.com/")]: { count: 15, lastAt: 900 },
    [normaliseUrlForDedup("https://www.youtube.com/")]: { count: 4, lastAt: 800 }
  };

  const top5 = rankSitesByClicks(PRESET_SITES, stats, 5);
  assert.equal(top5.length, 5);
  assert.deepEqual(
    Array.from(top5, r => `${r.site.key}:${r.count}`),
    ["chatgpt:28", "github:19", "gemini:15", "bilibili:15", "notion:7"]
  );
});

test("matchSelfHostedIcon and buildIconCandidates resolve subdomains and custom sites cleanly", () => {
  const { matchSelfHostedIcon, buildIconCandidates, resolveGroupLabel } = bootPureFuyuHelpers();

  assert.equal(
    matchSelfHostedIcon({ key: "custom-ds-api", label: "DeepSeek API", url: "https://platform.deepseek.com/" }),
    "https://icons.o-ous.com/icons/deepseek.png"
  );
  assert.equal(
    matchSelfHostedIcon({ key: "custom-cf", label: "Cloudflare", url: "https://dash.cloudflare.com/" }),
    "https://icons.o-ous.com/icons/cloudflare-sentinel.png"
  );
  assert.equal(
    matchSelfHostedIcon({ key: "custom-ytm", label: "YouTube Music", url: "https://music.youtube.com/" }),
    "https://icons.o-ous.com/icons/youtube-music.png"
  );

  const customCandidates = Array.from(
    buildIconCandidates({ key: "custom-muse", label: "Muse", url: "https://muse.ai/", icon: "" }, {})
  );
  assert.deepEqual(customCandidates, [
    "https://muse.ai/apple-touch-icon.png",
    "https://muse.ai/favicon.svg",
    "https://www.google.com/s2/favicons?sz=128&domain_url=https%3A%2F%2Fmuse.ai%2F",
    "https://muse.ai/favicon.ico"
  ]);

  assert.equal(resolveGroupLabel("work", "work"), "效率与网盘");
  assert.equal(resolveGroupLabel("fun", "fun"), "直播与趣味");
  assert.equal(resolveGroupLabel("local", "local"), "本地服务");
  assert.equal(resolveGroupLabel("g_muqommfz", "g_muqommfz"), "自定义分组");
  assert.equal(resolveGroupLabel("g_muqommfz", "我的私藏"), "我的私藏");
});

test("local and LAN services preserve ports across dedup, display, reorg, clicks, and icon privacy", () => {
  const {
    normaliseUrlForDedup,
    displayDomain,
    buildReorgPlan,
    rankSitesByClicks,
    isPrivateOrLocalHost,
    buildIconCandidates
  } = bootPureFuyuHelpers();

  assert.equal(normaliseUrlForDedup("http://127.0.0.1:8000/"), "127.0.0.1:8000/");
  assert.equal(normaliseUrlForDedup("http://127.0.0.1:8188/"), "127.0.0.1:8188/");
  assert.notEqual(
    normaliseUrlForDedup("http://127.0.0.1:8000/"),
    normaliseUrlForDedup("http://127.0.0.1:8188/")
  );
  assert.equal(normaliseUrlForDedup("https://chatgpt.com:443/"), "chatgpt.com/");

  assert.equal(displayDomain("http://127.0.0.1:8000/"), "127.0.0.1:8000");
  assert.equal(displayDomain("http://192.168.1.2:9090/ui/#/proxies"), "192.168.1.2:9090");
  assert.equal(displayDomain("https://www.bilibili.com/"), "bilibili.com");

  assert.equal(isPrivateOrLocalHost("127.0.0.1"), true);
  assert.equal(isPrivateOrLocalHost("localhost"), true);
  assert.equal(isPrivateOrLocalHost("192.168.1.2"), true);
  assert.equal(isPrivateOrLocalHost("10.0.0.1"), true);
  assert.equal(isPrivateOrLocalHost("172.16.0.1"), true);
  assert.equal(isPrivateOrLocalHost("172.32.0.1"), false);
  assert.equal(isPrivateOrLocalHost("o-ous.com"), false);

  const lanCandidates = Array.from(
    buildIconCandidates({
      key: "local-router",
      label: "Router UI",
      url: "http://192.168.1.2:9090/ui/#/proxies",
      icon: "https://icons.o-ous.com/icons/clash.png"
    }, {})
  );
  assert.equal(lanCandidates[0], "https://icons.o-ous.com/icons/clash.png");
  assert.ok(!lanCandidates.some(u => u.includes("google.com/s2/favicons")));
  assert.ok(!lanCandidates.some(u => u.includes("icons.duckduckgo.com")));

  const localSites = [
    { key: "local-st", label: "酒馆", url: "http://127.0.0.1:8000/", groupId: "local", icon: "https://icons.o-ous.com/icons/sillytavern.png" },
    { key: "local-comfy", label: "ComfyUI", url: "http://127.0.0.1:8188/", groupId: "local", icon: "https://icons.o-ous.com/icons/comfyui.png" }
  ];
  const plan = buildReorgPlan(localSites, [{ id: "local", label: "本地服务" }]);
  assert.equal(plan.removedDuplicates.length, 0);
  assert.equal(plan.nextSites.length, 2);
  assert.ok(plan.nextGroups.some(g => g.id === "local" && g.label === "本地服务"));

  const stats = {
    [normaliseUrlForDedup("http://127.0.0.1:8000/")]: { count: 9, lastAt: 100 },
    [normaliseUrlForDedup("http://127.0.0.1:8188/")]: { count: 4, lastAt: 200 }
  };
  const ranked = rankSitesByClicks(localSites, stats, 5);
  assert.deepEqual(Array.from(ranked, r => `${r.site.key}:${r.count}`), ["local-st:9", "local-comfy:4"]);
});

test("drag reordering helpers support same-group, cross-group, group list reorder, and empty group cleanup", () => {
  const { reorderSiteByDrag, reorderGroupsList, removeEmptyGroupsList } = bootPureFuyuHelpers();

  const sites = [
    { key: "a", label: "A", url: "https://a.example/", groupId: "ai", icon: "" },
    { key: "b", label: "B", url: "https://b.example/", groupId: "ai", icon: "" },
    { key: "c", label: "C", url: "https://c.example/", groupId: "ai", icon: "" },
    { key: "d", label: "D", url: "https://d.example/", groupId: "local", icon: "" }
  ];
  const order = {
    ai: { items: ["a", "b", "c"], updatedAt: "2026-12-24T00:00:00.000Z" },
    local: { items: ["d"], updatedAt: "2026-12-24T00:00:00.000Z" }
  };

  // Same-group reorder: move "c" to index 0
  const same = reorderSiteByDrag(sites, order, "c", "ai", 0, "2026-12-24T01:00:00.000Z");
  assert.equal(same.changed, true);
  assert.equal(same.movedGroup, false);
  assert.deepEqual(Array.from(same.groupOrder.ai.items), ["c", "a", "b"]);

  // Cross-group drag: move "b" from "ai" into "local" at index 0
  const cross = reorderSiteByDrag(same.sites, same.groupOrder, "b", "local", 0, "2026-12-24T02:00:00.000Z");
  assert.equal(cross.changed, true);
  assert.equal(cross.movedGroup, true);
  assert.equal(cross.sites.find(s => s.key === "b").groupId, "local");
  assert.deepEqual(Array.from(cross.groupOrder.ai.items), ["c", "a"]);
  assert.deepEqual(Array.from(cross.groupOrder.local.items), ["b", "d"]);

  // Group reorder: move "local" before "ai"
  const grps = [{ id: "ai", label: "AI" }, { id: "work", label: "效率" }, { id: "local", label: "本地服务" }];
  const gRes = reorderGroupsList(grps, "local", 0);
  assert.equal(gRes.changed, true);
  assert.deepEqual(Array.from(gRes.groups, g => g.id), ["local", "ai", "work"]);

  // Empty group cleanup removes "work" (0 sites)
  const cleaned = removeEmptyGroupsList(gRes.groups, cross.sites);
  assert.deepEqual(Array.from(cleaned.removed, g => g.id), ["work"]);
  assert.deepEqual(Array.from(cleaned.groups, g => g.id), ["local", "ai"]);
});

test("v7 batch move, batch delete, quick menu, and scroll/perf invariants hold", () => {
  const { moveSitesToGroup, batchDeleteSites } = bootPureFuyuHelpers();

  const sites = [
    { key: "s1", label: "One", url: "https://one.example/", groupId: "ai", icon: "" },
    { key: "s2", label: "Two", url: "https://two.example/", groupId: "work", icon: "" },
    { key: "s3", label: "Three", url: "https://three.example/", groupId: "local", icon: "" }
  ];
  const order = {
    ai: { items: ["s1"], updatedAt: "2026-12-25T00:00:00.000Z" },
    work: { items: ["s2"], updatedAt: "2026-12-25T00:00:00.000Z" },
    local: { items: ["s3"], updatedAt: "2026-12-25T00:00:00.000Z" }
  };

  // Batch move s1 & s2 into local; s3 already in local should not be counted as moved
  const moved = moveSitesToGroup(sites, order, ["s1", "s2", "s3"], "local", "2026-12-25T01:00:00.000Z");
  assert.equal(moved.changed, true);
  assert.equal(moved.movedCount, 2);
  assert.deepEqual({ ...moved.previousGroups }, { s1: "ai", s2: "work" });
  assert.equal(moved.sites.find(s => s.key === "s1").groupId, "local");
  assert.equal(moved.sites.find(s => s.key === "s2").groupId, "local");
  assert.deepEqual(Array.from(moved.groupOrder.ai.items), []);
  assert.deepEqual(Array.from(moved.groupOrder.work.items), []);
  assert.deepEqual(Array.from(moved.groupOrder.local.items), ["s3", "s1", "s2"]);

  // No-op move returns changed: false
  const noop = moveSitesToGroup(moved.sites, moved.groupOrder, ["s1", "s2"], "local", "2026-12-25T02:00:00.000Z");
  assert.equal(noop.changed, false);
  assert.equal(noop.movedCount, 0);

  // Batch delete s1 & s3 moves both into trash atomically
  const del = batchDeleteSites(moved.sites, [], moved.groupOrder, ["s1", "s3"], "2026-12-25T03:00:00.000Z");
  assert.equal(del.changed, true);
  assert.equal(del.deletedSites.length, 2);
  assert.deepEqual(Array.from(del.sites, s => s.key), ["s2"]);
  assert.deepEqual(Array.from(del.trash, t => t.key), ["s1", "s3"]);
  assert.deepEqual(Array.from(del.groupOrder.local.items), ["s2"]);

  // v11 markup & perf contract checks
  assert.ok(appsHtml.includes('content="20270102-apps-v15"'), "apps.html should declare v15 UI meta tag");
  assert.ok(
    appsHtml.includes(".site-icon-wrap.feibai {\n  background: radial-gradient(circle at 50% 45%, #fff9eb 0%, #eee1c5 100%);")
    || appsHtml.includes(".site-icon-wrap.feibai {\r\n  background: radial-gradient(circle at 50% 45%, #fff9eb 0%, #eee1c5 100%);"),
    "apps.html should use light warm parchment radial tile background for Feibai icons in daytime mode"
  );
  assert.ok(!appsHtml.includes(".site-icon-wrap.feibai { background: #173433;"), "apps.html should not use dark ink background for Feibai icons in daytime mode");
  assert.ok(appsHtml.includes('id="cardQuickMenu"'), "apps.html should include floating quick menu");
  assert.ok(appsHtml.includes('id="batchActionBar"'), "apps.html should include batch action bar");
  assert.ok(appsHtml.includes('id="batchSelectBtnLabel"'), "batchSelectBtn should update dedicated span instead of wiping SVG icon");
  assert.ok(appsHtml.includes("tabliss-shortcuts-failed-icons-v1"), "apps.html should include icon failure cache key");
  assert.ok(!appsHtml.includes("backdrop-filter"), "apps.html should avoid sticky backdrop-filter GPU blur");
  assert.ok(appsHtml.includes("translate3d("), "drag ghost should use GPU translate3d positioning");
});

test("v13 cloud header keeps search, group controls, focus mode and the frequent strip", () => {
  assert.match(appsHtml, /summit-1160\.webp/);
  assert.doesNotMatch(appsHtml, /sky-orbit/);
  assert.match(appsHtml, /body\.is-focus-mode \.sky\s*\{\s*display: none/);
  for (const id of ["searchInput", "focusModeBtn", "frequentGrid", "editLayout", "sideTree", "manageMenu"]) {
    assert.equal(appsHtml.split('id="' + id + '"').length, 2, id);
  }
  for (const action of ["open-all", "add-group", "add-sub-group", "add-sub"]) {
    assert.ok(appsHtml.includes("data-" + action + "="), action);
  }
});

test("v8 pure helpers: tracking param cleanup, HTML bookmark import, dormancy, recent decay, restore index, dirty guard & privacy icons", () => {
  const {
    cleanTrackingParams,
    guessLabelFromUrl,
    insertKeyAtOriginalIndex,
    shouldClearDirtyAfterPush,
    parseBrowserBookmarksHtml,
    filterSitesByDormancy,
    computeRecentScore,
    rankSitesByClicks,
    buildIconCandidates,
    normaliseUrlForDedup
  } = bootPureFuyuHelpers();

  // Tracking parameter cleanup preserves real query params
  assert.equal(
    cleanTrackingParams("https://example.com/watch?v=abc123&utm_source=twitter&fbclid=xyz&spm=1.2"),
    "https://example.com/watch?v=abc123"
  );
  assert.equal(guessLabelFromUrl("https://github.com/o-ocn/tablissng-widgets"), "Github");
  assert.equal(guessLabelFromUrl("http://192.168.1.2:9090/ui"), "192.168.1.2:9090");

  // Trash restore preserves original position
  assert.deepEqual(Array.from(insertKeyAtOriginalIndex(["a", "c", "d"], "b", 1)), ["a", "b", "c", "d"]);
  assert.deepEqual(Array.from(insertKeyAtOriginalIndex(["a", "b"], "c", 99)), ["a", "b", "c"]);

  // Concurrent mutation guard during in-flight PUT
  assert.equal(shouldClearDirtyAfterPush(5, 5), true);
  assert.equal(shouldClearDirtyAfterPush(5, 6), false);

  // Netscape HTML bookmark import
  const htmlSample = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
  <DL><p>
    <DT><H3>开发工具</H3>
    <DL><p>
      <DT><A HREF="https://github.com/?utm_source=test">GitHub</A>
      <DT><A HREF="https://cloudflare.com/">Cloudflare</A>
    </DL><p>
  </DL><p>`;
  const imported = parseBrowserBookmarksHtml(htmlSample);
  assert.equal(imported.groups.length, 1);
  assert.equal(imported.groups[0].label, "开发工具");
  assert.equal(imported.sites.length, 2);
  assert.equal(imported.sites[0].url, "https://github.com/");

  // Dormancy & recent decay ranking with pins/hide
  const now = Date.UTC(2026, 11, 25);
  const sites = [
    { key: "s-old", label: "Old", url: "https://old.example/", groupId: "ai", icon: "" },
    { key: "s-fresh", label: "Fresh", url: "https://fresh.example/", groupId: "ai", icon: "" },
    { key: "s-never", label: "Never", url: "https://never.example/", groupId: "work", icon: "" }
  ];
  const stats = {
    [normaliseUrlForDedup("https://old.example/")]: { count: 20, lastAt: now - 120 * 86400 * 1000 },
    [normaliseUrlForDedup("https://fresh.example/")]: { count: 10, lastAt: now - 1 * 86400 * 1000 }
  };
  assert.ok(computeRecentScore(10, now - 86400 * 1000, now) > computeRecentScore(20, now - 120 * 86400 * 1000, now));
  const recentTop = rankSitesByClicks(sites, stats, 5, { mode: "recent", nowMs: now, pinnedKeys: ["s-never"], hiddenKeys: ["s-old"] });
  assert.deepEqual(Array.from(recentTop, r => r.site.key), ["s-never", "s-fresh"]);
  assert.equal(recentTop[0].pinned, true);

  const dormant = filterSitesByDormancy(sites, stats, 90, now);
  assert.deepEqual(Array.from(dormant, d => d.site.key), ["s-never", "s-old"]);

  // Privacy icon toggle suppresses Google S2 & DuckDuckGo probes
  const privCandidates = Array.from(
    buildIconCandidates({ key: "custom-priv", label: "Priv", url: "https://priv.example/", icon: "" }, {}, { noThirdParty: true })
  );
  assert.ok(!privCandidates.some(u => u.includes("google.com/s2/favicons")));
  assert.ok(!privCandidates.some(u => u.includes("icons.duckduckgo.com")));

  // v8 UI & safety regression anchors
  for (const anchor of [
    'href="/manifest.webmanifest"',
    'id="focusModeBtn"',
    'id="exportBackupBtn"',
    'id="importBackupFile"',
    'id="managedLogoutAllBtn"',
    'id="privacyIconToggle"',
    'id="siteAliasInput"',
    'id="siteDupWarn"',
    'id="newGroupNameInput"',
    'class="group-en-input"',
    "clearPrivateLocalData()",
    "auxclick",
    "is-collapsed",
    "is-focus-mode"
  ]) {
    assert.ok(appsHtml.includes(anchor), `apps.html v8 should include ${anchor}`);
  }
});

test("group English subtitles auto-match custom groups, respect overrides, and map o-ous subdomain icons", () => {
  const { guessGroupEn, resolveGroupEn, matchSelfHostedIcon, buildIconCandidates } = bootPureFuyuHelpers();

  // Exact & keyword Chinese label auto-matching
  assert.equal(guessGroupEn("主页"), "Home");
  assert.equal(guessGroupEn("网络代理"), "Network & Proxy");
  assert.equal(guessGroupEn("我的网站"), "My Sites");
  assert.equal(guessGroupEn("AI 参考"), "AI Reference");
  assert.equal(guessGroupEn("前端开发工具"), "Development");
  assert.equal(guessGroupEn("奇思妙想"), "Collection");
  assert.equal(guessGroupEn("DevOps"), "");

  // Resolution priority: explicit en > KNOWN_GROUP_META[id] > Chinese auto-match
  assert.equal(resolveGroupEn({ id: "grp_my1vjctx", label: "主页" }), "Home");
  assert.equal(resolveGroupEn({ id: "g_muqommfz", label: "网络代理" }), "Network & Proxy");
  assert.equal(resolveGroupEn({ id: "grp_custom", label: "主页", en: "Fuyu Home" }), "Fuyu Home");
  assert.equal(resolveGroupEn({ id: "ai", label: "AI 智能" }), "Intelligence");
  assert.equal(resolveGroupEn({ id: "grp_new", label: "随便建的组" }), "Collection");

  // A saved site can still contain the old automatic icon.
  const sites = {
    "ai.monitor.o-ous.com": "ai",
    "vps.monitor.o-ous.com": "vps",
    "o-ous.com": "home",
    "cook.o-ous.com": "cook",
    "music.o-ous.com:45333": "music",
    "sub.o-ous.com": "sub",
    "monitor.o-ous.com": "monitor",
    "rules.o-ous.com": "rules",
    "icons.o-ous.com": "icons"
};
  const legacy = {
    "home": "https://o-ous.com/apple-touch-icon.png",
    "icons": "https://icons.o-ous.com/icons/icons.svg",
    "cook": "https://cook.o-ous.com/icon.svg",
    "music": "https://icons.o-ous.com/icons/apple-music.png",
    "sub": "https://sub.o-ous.com/icon.svg",
    "monitor": "https://icons.o-ous.com/fuyu/20261218/observe-384.webp",
    "vps": "https://icons.o-ous.com/icons/bonjourr/vps.png",
    "ai": "https://icons.o-ous.com/icons/gemini.png",
    "rules": "https://icons.o-ous.com/fuyu/20261218/connect-384.webp"
};
  for (const [host, id] of Object.entries(sites)) {
    const site = { key: "s-" + id, url: "https://" + host + "/", icon: legacy[id] + "?v=20261030" };
    const expected = "https://icons.o-ous.com/icons/feibai-v1/" + id + ".png";
    assert.equal(matchSelfHostedIcon(site), expected);
    assert.equal(buildIconCandidates(site)[0], expected);
    assert.equal(buildIconCandidates(site, {[site.key]:site.icon})[0], expected);
    assert.equal(buildIconCandidates({...site, icon:"https://example.org/manual.png"})[0], "https://example.org/manual.png");
    assert.equal(buildIconCandidates({...site, customIcon:"https://example.org/custom.png"})[0], "https://example.org/custom.png");
  }
  assert.ok(!matchSelfHostedIcon({url:"https://example.o-ous.com/"}).includes("feibai-v1"));
  assert.ok(!matchSelfHostedIcon({url:"https://gemini.google.com/"}).includes("feibai-v1"));
});

test("subdomain icon probing falls back to parent domain before DuckDuckGo and skips public/hosting suffixes", () => {
  const { resolveParentIconOrigins, buildIconCandidates } = bootPureFuyuHelpers();

  assert.deepEqual(Array.from(resolveParentIconOrigins(new URL("https://ui.nite07.com/"))), ["https://nite07.com"]);
  assert.deepEqual(Array.from(resolveParentIconOrigins(new URL("https://sub.foo.co.uk/"))), ["https://foo.co.uk"]);
  assert.deepEqual(Array.from(resolveParentIconOrigins(new URL("https://www.nite07.com/"))), []);
  assert.deepEqual(Array.from(resolveParentIconOrigins(new URL("https://foo.co.uk/"))), []);
  assert.deepEqual(Array.from(resolveParentIconOrigins(new URL("https://x.co.in/"))), []);
  assert.deepEqual(Array.from(resolveParentIconOrigins(new URL("https://x.com.mx/"))), []);
  assert.deepEqual(Array.from(resolveParentIconOrigins(new URL("https://o-ocn.github.io/"))), []);
  assert.deepEqual(Array.from(resolveParentIconOrigins(new URL("https://demo.pages.dev/"))), []);
  assert.deepEqual(Array.from(resolveParentIconOrigins(new URL("https://team.notion.site/"))), []);
  assert.deepEqual(Array.from(resolveParentIconOrigins(new URL("http://192.168.50.2:9090/"))), []);
  assert.ok(appsHtml.includes("const ICON_PROBE_VERSION = 3;"), "icon cache signature should include probe version to invalidate stale placeholders");
  assert.ok(appsHtml.includes('const DEFAULT_FALLBACK_ICON = ICON_BASE + "default-fallback.png";'), "apps.html should use default-fallback.png as final missing-icon fallback");
  assert.ok(appsHtml.includes("renderDefaultFallback()"), "mountSiteIcon should render default-fallback.png when all probes fail");

  const candidates = Array.from(buildIconCandidates({ key: "s-ui", label: "UI 风格图鉴", url: "https://ui.nite07.com/", icon: "" }));
  const parentAtiIdx = candidates.indexOf("https://nite07.com/apple-touch-icon.png");
  const parentSvgIdx = candidates.indexOf("https://nite07.com/favicon.svg");
  assert.ok(parentAtiIdx > -1, "should include parent domain apple-touch-icon.png");
  assert.ok(parentSvgIdx > parentAtiIdx, "should include parent domain favicon.svg");
  assert.ok(!candidates.some(u => u.includes("icons.duckduckgo.com")), "should not include DuckDuckGo 404 arrow fallback");
});

test("v4 search group matching supports Chinese, English, and pinyin initials across macro groups and subgroups", () => {
  const { getPinyinInitials, matchSearchGroups } = bootPureFuyuHelpers();

  assert.equal(getPinyinInitials("公益站"), "gyz");
  assert.equal(getPinyinInitials("生图"), "st");
  assert.equal(getPinyinInitials("UI 参考"), "uick");

  const groups = [
    {
      id: "ai",
      label: "AI 智能",
      en: "Intelligence",
      subgroups: [
        { id: "sub_relay", label: "公益站", en: "Relay" },
        { id: "sub_img", label: "生图", en: "Image Gen" },
        { id: "sub_ui", label: "UI 参考", en: "UI Ref" }
      ]
    },
    { id: "work", label: "效率与网盘", en: "Workspace" }
  ];
  const sites = [
    { key: "s1", label: "Site 1", url: "https://s1.example/", groupId: "ai", subgroupId: "sub_relay" },
    { key: "s2", label: "Site 2", url: "https://s2.example/", groupId: "ai", subgroupId: "sub_relay" },
    { key: "s3", label: "Site 3", url: "https://s3.example/", groupId: "ai", subgroupId: "sub_img" },
    { key: "s4", label: "Site 4", url: "https://s4.example/", groupId: "ai" }
  ];

  const byZh = matchSearchGroups(groups, sites, "公益");
  assert.equal(byZh.length, 1);
  assert.equal(byZh[0].type, "subgroup");
  assert.equal(byZh[0].groupId, "ai");
  assert.equal(byZh[0].subgroupId, "sub_relay");
  assert.equal(byZh[0].parentLabel, "AI 智能");
  assert.equal(byZh[0].count, 2);

  const byPinyin = matchSearchGroups(groups, sites, "st");
  assert.ok(byPinyin.some(h => h.subgroupId === "sub_img" && h.count === 1));

  const byEn = matchSearchGroups(groups, sites, "workspace");
  assert.equal(byEn[0].type, "group");
  assert.equal(byEn[0].groupId, "work");
  assert.equal(byEn[0].count, 0);

  const byMacro = matchSearchGroups(groups, sites, "ai");
  assert.equal(byMacro[0].type, "group");
  assert.equal(byMacro[0].groupId, "ai");
  assert.equal(byMacro[0].count, 4);
});

test("v4 subgroup CRUD, mergeGroupIntoMacro, extractSubgroupToMacro, and subgroup-aware move/drag invariants hold", () => {
  const {
    addSubgroupToMacro,
    deleteSubgroupFromMacro,
    mergeGroupIntoMacro,
    extractSubgroupToMacro,
    moveSitesToGroup,
    reorderSiteByDrag
  } = bootPureFuyuHelpers();

  const initialGroups = [
    { id: "ai", label: "AI 智能", en: "Intelligence" },
    { id: "relay", label: "公益站", en: "Relay" },
    { id: "work", label: "效率与网盘", en: "Workspace" }
  ];
  const initialSites = [
    { key: "s1", label: "ChatGPT", url: "https://chatgpt.com/", groupId: "ai", icon: "" },
    { key: "s2", label: "Relay A", url: "https://a.relay.example/", groupId: "relay", icon: "" },
    { key: "s3", label: "Relay B", url: "https://b.relay.example/", groupId: "relay", icon: "" },
    { key: "s4", label: "Notion", url: "https://www.notion.so/", groupId: "work", icon: "" }
  ];
  const initialOrder = {
    ai: { items: ["s1"], updatedAt: "2026-12-27T00:00:00.000Z" },
    relay: { items: ["s2", "s3"], updatedAt: "2026-12-27T00:00:00.000Z" },
    work: { items: ["s4"], updatedAt: "2026-12-27T00:00:00.000Z" }
  };

  // 1. Add subgroup + duplicate guard
  const added = addSubgroupToMacro(initialGroups, "ai", "生图", "Image Gen", "2026-12-27T01:00:00.000Z");
  assert.equal(added.ok, true);
  assert.equal(added.groups[0].subgroups.length, 1);
  const dup = addSubgroupToMacro(added.groups, "ai", "生图");
  assert.equal(dup.ok, false);

  // 2. Merge existing macro group "relay" into "ai" as a subgroup
  const merged = mergeGroupIntoMacro(added.groups, initialSites, initialOrder, "relay", "ai", "2026-12-27T02:00:00.000Z");
  assert.equal(merged.ok, true);
  assert.equal(merged.movedCount, 2);
  assert.equal(merged.groups.some(g => g.id === "relay"), false);
  const aiAfterMerge = merged.groups.find(g => g.id === "ai");
  assert.equal(aiAfterMerge.subgroups.length, 2);
  const relaySubId = merged.subgroup.id;
  assert.equal(merged.sites.find(s => s.key === "s2").groupId, "ai");
  assert.equal(merged.sites.find(s => s.key === "s2").subgroupId, relaySubId);
  assert.deepEqual(Array.from(merged.groupOrder.ai.items), ["s1", "s2", "s3"]);
  assert.equal("relay" in merged.groupOrder, false);

  // Refuses merging a macro group that already contains subgroups
  const badMerge = mergeGroupIntoMacro(merged.groups, merged.sites, merged.groupOrder, "ai", "work");
  assert.equal(badMerge.ok, false);

  // 3. Move site directly into a subgroup and reorder across subgroups / macro groups
  const movedToSub = moveSitesToGroup(merged.sites, merged.groupOrder, ["s1"], "ai", "2026-12-27T03:00:00.000Z", relaySubId);
  assert.equal(movedToSub.changed, true);
  assert.equal(movedToSub.sites.find(s => s.key === "s1").subgroupId, relaySubId);

  const dragToDirect = reorderSiteByDrag(movedToSub.sites, movedToSub.groupOrder, "s1", "ai", 0, "2026-12-27T03:10:00.000Z", "");
  assert.equal(dragToDirect.changed, true);
  assert.equal(dragToDirect.movedSubgroup, true);
  assert.equal("subgroupId" in dragToDirect.sites.find(s => s.key === "s1"), false);

  const dragCrossMacro = reorderSiteByDrag(dragToDirect.sites, dragToDirect.groupOrder, "s2", "work", 0, "2026-12-27T03:20:00.000Z");
  assert.equal(dragCrossMacro.changed, true);
  assert.equal(dragCrossMacro.movedGroup, true);
  assert.equal(dragCrossMacro.sites.find(s => s.key === "s2").groupId, "work");
  assert.equal("subgroupId" in dragCrossMacro.sites.find(s => s.key === "s2"), false, "跨大组拖拽必须清空旧 subgroupId");

  // 4. Extract subgroup back to independent macro group
  const extracted = extractSubgroupToMacro(merged.groups, merged.sites, merged.groupOrder, "ai", relaySubId, "2026-12-27T04:00:00.000Z");
  assert.equal(extracted.ok, true);
  assert.equal(extracted.movedCount, 2);
  assert.ok(extracted.groups.some(g => g.id === extracted.newGroup.id && g.label === "公益站"));
  assert.equal(extracted.sites.find(s => s.key === "s2").groupId, extracted.newGroup.id);
  assert.equal("subgroupId" in extracted.sites.find(s => s.key === "s2"), false);

  // 5. Delete subgroup releases its sites back to macro group direct shelf
  const deletedSub = deleteSubgroupFromMacro(merged.groups, merged.sites, "ai", relaySubId, "2026-12-27T05:00:00.000Z");
  assert.equal(deletedSub.ok, true);
  assert.equal(deletedSub.releasedCount, 2);
  assert.equal(deletedSub.sites.find(s => s.key === "s2").groupId, "ai");
  assert.equal("subgroupId" in deletedSub.sites.find(s => s.key === "s2"), false);

  // 6. v4 UI & sync protocol markup anchors
  for (const anchor of [
    'id="sideTree"',
    'id="mobileSubtabs"',
    'id="searchGroupsBar"',
    'id="siteSubgroupSelect"',
    './sync-model.js?v=44',
    'const SITE_MODEL_VERSION = 4;',
    'resp.status === 426',
    'site-icon-fallback',
    'img.src = DEFAULT_FALLBACK_ICON;',
    'parentGrid?.closest(".shelf")',
    'mergedSubgroupsByGroupId',
    'COLLAPSED_SUBGROUPS_KEY',
    'class="subshelf-name-btn"',
    'data-add-sub-group=',
    'dataset.sideAddSub',
    'id="siteNewSubgroupInput"',
    'value="__new__"'
  ]) {
    assert.ok(appsHtml.includes(anchor), `apps.html v4 should include ${anchor}`);
  }
  assert.ok(!appsHtml.includes(".group-section"), "apps.html should not query non-existent .group-section");
  assert.ok(!appsHtml.includes(".sites-grid"), "apps.html should not query non-existent .sites-grid");
});

test("v10 bug fixes and modernized group manager invariants hold", () => {
  const {
    removeEmptyGroupsList,
    buildReorgPlan,
    reorderSiteByDrag,
    mergeGroupIntoMacro,
    batchDeleteSites
  } = bootPureFuyuHelpers();

  // 1. removeEmptyGroupsList protects groups that have subgroups (even with 0 direct sites)
  const groupsWithEmptySub = [
    { id: "ai", label: "AI", subgroups: [{ id: "sub_empty", label: "新小组" }] },
    { id: "truly_empty", label: "真分组" },
    { id: "work", label: "工作" }
  ];
  const sampleSites = [
    { key: "s1", label: "Notion", url: "https://www.notion.so/", groupId: "work", icon: "" }
  ];
  const cleaned = removeEmptyGroupsList(groupsWithEmptySub, sampleSites);
  assert.deepEqual(Array.from(cleaned.removed, g => g.id), ["truly_empty"]);
  assert.deepEqual(Array.from(cleaned.groups, g => g.id), ["ai", "work"]);

  // 2. buildReorgPlan preserves existing subgroups & en (even when a custom group has 0 sites), and only clears subgroupId when groupId changes
  const reorgGroups = [
    { id: "ai", label: "AI", en: "AI Hub", subgroups: [{ id: "sub_chat", label: "对话" }] },
    { id: "custom_g", label: "私藏", en: "Vault", subgroups: [{ id: "sub_v", label: "文档" }] },
    { id: "custom_empty_with_sub", label: "待整理", en: "Inbox", subgroups: [{ id: "sub_inbox", label: "空小组" }] }
  ];
  const reorgSites = [
    { key: "s_ai", label: "ChatGPT", url: "https://chatgpt.com/", groupId: "ai", subgroupId: "sub_chat", icon: "" },
    { key: "s_vault", label: "My Note", url: "https://vault.example/", groupId: "custom_g", subgroupId: "sub_v", icon: "" }
  ];
  const reorgPlan = buildReorgPlan(reorgSites, reorgGroups);
  const reorgAi = reorgPlan.nextGroups.find(g => g.id === "ai");
  const reorgCustom = reorgPlan.nextGroups.find(g => g.id === "custom_g");
  const reorgEmptyCustom = reorgPlan.nextGroups.find(g => g.id === "custom_empty_with_sub");
  assert.equal(reorgAi.subgroups.length, 1);
  assert.equal(reorgAi.subgroups[0].id, "sub_chat");
  assert.equal(reorgCustom.en, "Vault");
  assert.equal(reorgCustom.subgroups[0].id, "sub_v");
  assert.ok(reorgEmptyCustom, "custom empty group with subgroup must not be dropped by buildReorgPlan");
  assert.equal(reorgEmptyCustom.en, "Inbox");
  assert.equal(reorgEmptyCustom.subgroups[0].id, "sub_inbox");
  assert.equal(reorgPlan.nextSites.find(s => s.key === "s_ai").subgroupId, "sub_chat");
  assert.equal(reorgPlan.nextSites.find(s => s.key === "s_vault").subgroupId, "sub_v");

  // 3. reorderSiteByDrag honors explicitTargetOrderKeys inside macro groups with subgroups
  const subSites = [
    { key: "d1", label: "Direct 1", url: "https://d1.example/", groupId: "ai", icon: "" },
    { key: "sub_a", label: "Sub A", url: "https://a.example/", groupId: "ai", subgroupId: "s1", icon: "" },
    { key: "sub_b", label: "Sub B", url: "https://b.example/", groupId: "ai", subgroupId: "s1", icon: "" }
  ];
  const subOrder = { ai: { items: ["d1", "sub_a", "sub_b"], updatedAt: "2026-12-27T00:00:00.000Z" } };
  const dragged = reorderSiteByDrag(
    subSites,
    subOrder,
    "sub_b",
    "ai",
    0,
    "2026-12-27T01:00:00.000Z",
    "s1",
    ["d1", "sub_b", "sub_a"]
  );
  assert.equal(dragged.changed, true);
  assert.deepEqual(Array.from(dragged.groupOrder.ai.items), ["d1", "sub_b", "sub_a"]);

  // 4. mergeGroupIntoMacro blocks duplicate subgroup name collision
  const dupGroups = [
    { id: "ai", label: "AI", subgroups: [{ id: "sub_dup", label: "对话" }] },
    { id: "chat_old", label: "对话" }
  ];
  const dupRes = mergeGroupIntoMacro(dupGroups, [], {}, "chat_old", "ai");
  assert.equal(dupRes.ok, false);

  // 5. batchDeleteSites records originalSubgroupId in trash entries
  const delRes = batchDeleteSites(subSites, [], subOrder, ["sub_a", "d1"], "2026-12-27T02:00:00.000Z");
  assert.equal(delRes.trash.find(t => t.key === "sub_a").originalSubgroupId, "s1");
  assert.equal("originalSubgroupId" in delRes.trash.find(t => t.key === "d1"), false);

  // 6. v10 UI & modernized modal markup anchors
  for (const anchor of [
    "is-empty-subgrid",
    "is-empty-direct-grid",
    ':scope > .site-grid',
    "gm-sub-toggle",
    "subshelf-inline-edit",
    "mountQuickMenuNewSubgroupRow",
    "MAX_SITES_TOTAL",
    "hoverExpandTimer",
    "hasLocalCache",
    "skippedByCap",
    "canReduceGroups"
  ]) {
    assert.ok(appsHtml.includes(anchor), `apps.html v10 should include ${anchor}`);
  }
});

test("v11 search handles spacing, group paths, aliases, notes and short English keywords", () => {
  const {scoreBookmark,matchSearchGroups}=bootPureFuyuHelpers();
  const group={id:"ai",label:"AI",subgroups:[{id:"chat",label:"对话"}]};
  const site={key:"demo",label:"ChatGPT",url:"https://chatgpt.com",groupId:"ai",subgroupId:"chat"};
  const extra={note:"办公专用",links:[{label:"开发文档",url:"https://example.com/docs"}]};
  for (const q of ["AI对话","AI 对话","chat gpt","AI ChatGPT","ＧＰＴ","对话","办公","文档","助理"]) {
    assert.ok(scoreBookmark(q,site,group,group.subgroups[0],"助理",extra)>0,q);
  }
  for (const q of ["AI对话","AI 对话"]) {
    assert.equal(matchSearchGroups([group],[site],q)[0]?.subgroupId,"chat");
  }
  const other={label:"邮箱",en:"Mail",id:"other"};
  assert.equal(scoreBookmark("AI",{label:"邮箱",url:"https://mail.example.com"},other),0);
  assert.equal(matchSearchGroups([other],[],"ai").length,0);
  assert.equal(scoreBookmark("AI 博客",site,group),0);
  assert.ok(scoreBookmark("ChatGPT",site,group)>scoreBookmark("ChatGPT",{label:"其他",url:site.url},group));
});

test("v11 local notes and entry links restrict protocols, size and credentials",()=>{
  const {readEntries,normalExtra,safeEntry}=bootPureFuyuHelpers();
  assert.equal(readEntries("Docs https://example.com/docs\n更多入口 https://example.com/x").length,2);
  assert.equal(readEntries("未填地址"),null);
  assert.equal(readEntries("x https://example.com/\n".repeat(13)),null);
  for(const url of ["javascript:alert(1)","data:text/html,test","https://user:pass@example.com"]) assert.equal(safeEntry(url),"");
  assert.equal(normalExtra({note:"a".repeat(500)}).note.length,240);
  assert.equal(normalExtra({links:[{label:"unsafe",url:"file:///test"}]}).links.length,0);
  assert.ok(appsHtml.match(/PRIVATE_STORAGE_KEYS = \[\s*TOOLS_KEY,/));
});

test("v11 manual check excludes local and sensitive URLs, differentiates failures",()=>{
  const {probeTarget,describeProbe}=bootPureFuyuHelpers();
  for(const url of ["http://example.com","https://localhost","https://10.0.0.1","https://[::1]","https://a.lan","https://example.com/logout","https://example.com/?secret=1","https://example.com/#token","https://example.com:9000"])assert.equal(probeTarget(url),"");
  assert.equal(probeTarget("https://example.com/docs"),"https://example.com/docs");
  assert.match(describeProbe(404),/疑似失效/);
  assert.match(describeProbe(403),/登录/);
  assert.match(describeProbe(503),/暂时异常/);
  assert.match(describeProbe(200,true),/跳转/);
  assert.equal(describeProbe(204),"可访问");
});

test("v11 recent visits sort by last visit, respect hidden sites and layout limit",()=>{
  const {recentVisits,normaliseUrlForDedup}=bootPureFuyuHelpers();
  const sites=["a","b","c"].map(key=>({key,url:"https://"+key+".example.com"}));
  const stats=Object.fromEntries(sites.map((s,i)=>[normaliseUrlForDedup(s.url),{count:10-i,lastAt:i+1}]));
  assert.deepEqual(Array.from(recentVisits(sites,stats,["c"],1),r=>r.site.key),["b"]);
  assert.deepEqual(Array.from(recentVisits(sites,stats,[],3),r=>r.site.key),["c","b","a"]);
});

test("v11 exposes right-side folding and simple group controls",()=>{
  for(const marker of ['addFoldControl(head, collapseBtn, ".shelf-meta"', 'addFoldControl(subHead, subCollapseBtn, ".subshelf-meta"', "simplifyGroupRow(row, g.label)", "simplifyGroupRow(subRow, sg.label, true)", "gm-extra", "batchScene", "checkSites", "editLayout"]) assert.ok(appsHtml.includes(marker),marker);
  new vm.Script(extractInlineScript(appsHtml));
});

test("v12 universal subgroup prefix parsing (/ - ·) and visual clustering work safely", () => {
  const { parseSubgroupPrefix, buildSubgroupVisualMeta, scoreBookmark, matchSearchGroups } = bootPureFuyuHelpers();

  // Supports /, -, · (with or without spaces, plus fullwidth variants)
  assert.deepEqual({ ...parseSubgroupPrefix("公益站 / 聊天") }, { prefix: "公益站", detail: "聊天", key: "公益站", raw: "公益站 / 聊天" });
  assert.deepEqual({ ...parseSubgroupPrefix("公益站/画图") }, { prefix: "公益站", detail: "画图", key: "公益站", raw: "公益站/画图" });
  assert.deepEqual({ ...parseSubgroupPrefix("中转站 - 比价") }, { prefix: "中转站", detail: "比价", key: "中转站", raw: "中转站 - 比价" });
  assert.deepEqual({ ...parseSubgroupPrefix("中转站-服务商") }, { prefix: "中转站", detail: "服务商", key: "中转站", raw: "中转站-服务商" });
  assert.deepEqual({ ...parseSubgroupPrefix("公益站 · API") }, { prefix: "公益站", detail: "API", key: "公益站", raw: "公益站 · API" });
  assert.deepEqual({ ...parseSubgroupPrefix("AI - Chat") }, { prefix: "AI", detail: "Chat", key: "ai", raw: "AI - Chat" });

  // Protects standalone ASCII hyphenated names from accidental splitting
  for (const standalone of ["GPT-4", "Wi-Fi", "Self-Hosted", "CI-CD"]) {
    const p = parseSubgroupPrefix(standalone);
    assert.equal(p.prefix, "", `${standalone} should not be split standalone`);
    assert.equal(p.detail, standalone);
  }

  // Visual clustering tags adjacent same-prefix siblings cleanly and promotes adjacent ASCII hyphen pairs
  const meta = buildSubgroupVisualMeta([
    { id: "s1", label: "对话" },
    { id: "s2", label: "公益站 / 聊天" },
    { id: "s3", label: "公益站 - 画图" },
    { id: "s4", label: "中转站 · 服务商" },
    { id: "s5", label: "中转站 / 比价" },
    { id: "s6", label: "Wi-Fi" },
    { id: "s7", label: "AI-Chat" },
    { id: "s8", label: "AI-Draw" }
  ]);
  assert.equal(meta[0].inCluster, false);
  assert.equal(meta[1].inCluster && meta[1].isHead && !meta[1].isFollow, true);
  assert.equal(meta[2].inCluster && meta[2].isFollow && meta[2].isTail, true);
  assert.equal(meta[3].inCluster && meta[3].isHead, true);
  assert.equal(meta[4].inCluster && meta[4].isFollow && meta[4].isTail, true);
  assert.equal(meta[5].hasPrefix, false);
  assert.equal(meta[6].inCluster && meta[6].isHead && meta[6].prefix === "AI", true);
  assert.equal(meta[7].inCluster && meta[7].isFollow && meta[7].detail === "Draw", true);

  // Search works with or without separator
  const group = {
    id: "ai",
    label: "AI",
    subgroups: [
      { id: "pub_chat", label: "公益站 / 聊天" },
      { id: "relay_cmp", label: "中转站 - 比价" }
    ]
  };
  const site = { key: "k1", label: "AnyRouter", url: "https://anyrouter.top/", groupId: "ai", subgroupId: "pub_chat" };
  assert.ok(scoreBookmark("公益站聊天", site, group, group.subgroups[0]) > 0);
  assert.ok(scoreBookmark("AI公益站聊天", site, group, group.subgroups[0]) > 0);
  assert.equal(matchSearchGroups([group], [site], "公益站聊天")[0]?.subgroupId, "pub_chat");
  assert.equal(matchSearchGroups([group], [site], "中转站比价")[0]?.subgroupId, "relay_cmp");
});
