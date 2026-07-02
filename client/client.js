(() => {
  const DEFAULT_DATA_KEY = "olive";
  let activeMonthId = "";

  const fmtMoney = value => `$${Math.round(num(value)).toLocaleString("zh-TW")}`;
  const fmtNum = value => Math.round(num(value)).toLocaleString("zh-TW");
  const fmtPct = value => `${num(value).toFixed(2)}%`;

  function num(value) {
    if (value == null || value === "") return 0;
    const cleaned = String(value).replace(/[%,$\s]/g, "").replace(/[^\d.-]/g, "");
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[char]));
  }

  function resultValue(row) {
    return num(row.result) || num(row.results);
  }

  function displayName(row) {
    return row.name || row.ad || row.adSet || row.campaign || row.groupName || "-";
  }

  function primaryRows(rows) {
    const adsets = rows.filter(row => row.level === "廣告組合");
    return adsets.length ? adsets : rows;
  }

  function summarize(rows) {
    const spend = rows.reduce((sum, row) => sum + num(row.spend), 0);
    const reach = rows.reduce((sum, row) => sum + num(row.reach), 0);
    const impressions = rows.reduce((sum, row) => sum + num(row.impressions), 0);
    const results = rows.reduce((sum, row) => sum + resultValue(row), 0);
    const clicks = rows.reduce((sum, row) => sum + num(row.clicks), 0);
    const follows = rows.reduce((sum, row) => sum + num(row.follows), 0);
    const fbLikes = rows.reduce((sum, row) => sum + num(row.fbLikes), 0);
    const igFollows = rows.reduce((sum, row) => sum + num(row.igFollows), 0);
    return {
      spend,
      reach,
      impressions,
      results,
      clicks,
      follows,
      fbLikes,
      igFollows,
      ctr: impressions ? clicks / impressions * 100 : 0,
      cpr: results ? spend / results : 0,
      cpc: clicks ? spend / clicks : 0
    };
  }

  function getMonthItems(payload) {
    const months = Array.isArray(payload.months) ? payload.months.filter(month => Array.isArray(month.rows)) : [];
    if (months.length) return months;
    return [{
      id: "current",
      label: payload.monthLabel || "目前資料",
      note: "",
      rows: Array.isArray(payload.rows) ? payload.rows : []
    }];
  }

  function getSelectedMonth(months, payload) {
    if (!activeMonthId) {
      activeMonthId = payload.activeMonth || months[months.length - 1]?.id || "current";
    }
    return months.find(month => month.id === activeMonthId) || months[months.length - 1] || months[0];
  }

  function metricCards(summary) {
    return `
      <div class="kpi green"><div class="kpi-label">總花費</div><div class="kpi-value">${fmtMoney(summary.spend)}</div></div>
      <div class="kpi blue"><div class="kpi-label">總觸及</div><div class="kpi-value">${fmtNum(summary.reach)}</div></div>
      <div class="kpi orange"><div class="kpi-label">整體連結點閱率</div><div class="kpi-value">${fmtPct(summary.ctr)}</div></div>
    `;
  }

  function monthStats(summary) {
    return `
      <div class="mc-stat"><span>花費</span><strong class="green">${fmtMoney(summary.spend)}</strong></div>
      <div class="mc-stat"><span>觸及</span><strong class="blue">${fmtNum(summary.reach)}</strong></div>
      <div class="mc-stat"><span>點擊次數</span><strong class="purple">${fmtNum(summary.clicks)}</strong></div>
      <div class="mc-stat"><span>新追蹤者</span><strong class="brown">${fmtNum(summary.follows)}</strong></div>
      <div class="mc-stat"><span>單次成本</span><strong class="red">${fmtMoney(summary.cpr)}</strong></div>
    `;
  }

  function monthCard(month) {
    const summary = summarize(primaryRows(month.rows || []));
    const active = month.id === activeMonthId ? " active" : "";
    return `
      <button class="month-card${active}" type="button" data-open-client-month="${escapeHtml(month.id)}">
        <div class="mc-head">
          <div class="mc-title">${escapeHtml(month.label || month.id)}</div>
          <div class="arrow">→</div>
        </div>
        <div class="mc-stats">${monthStats(summary)}</div>
      </button>
    `;
  }

  function rowCostPerResult(row) {
    return num(row.costPerResult) || (resultValue(row) ? num(row.spend) / resultValue(row) : 0);
  }

  function rowCpc(row) {
    return num(row.cpc) || (num(row.clicks) ? num(row.spend) / num(row.clicks) : 0);
  }

  function socialText(row) {
    if (!num(row.follows)) return "-";
    const detail = [];
    if (num(row.fbLikes)) detail.push(`FB ${fmtNum(row.fbLikes)}`);
    if (num(row.igFollows)) detail.push(`IG ${fmtNum(row.igFollows)}`);
    return detail.length ? `${fmtNum(row.follows)}（${detail.join(" / ")}）` : fmtNum(row.follows);
  }

  function tableRows(rows) {
    return rows
      .slice()
      .sort((a, b) => num(b.spend) - num(a.spend))
      .map(row => {
        const meta = [row.groupName, row.resultLabel].filter(Boolean).join(" / ");
        return `
          <tr>
            <td><strong>${escapeHtml(displayName(row))}</strong><span>${escapeHtml(meta)}</span></td>
            <td>${fmtMoney(row.spend)}</td>
            <td>${fmtNum(row.reach)}</td>
            <td>${fmtNum(row.impressions)}</td>
            <td>${fmtNum(resultValue(row))}</td>
            <td>${fmtMoney(rowCostPerResult(row))}</td>
            <td>${fmtNum(row.clicks)}</td>
            <td>${fmtPct(row.ctr)}</td>
            <td>${fmtMoney(rowCpc(row))}</td>
            <td>${escapeHtml(socialText(row))}</td>
          </tr>
        `;
      })
      .join("");
  }

  function groupCards(rows) {
    const groups = new Map();
    rows.forEach(row => {
      const name = row.groupName || "其他";
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push(row);
    });
    return [...groups.entries()]
      .map(([name, groupRows]) => {
        const summary = summarize(primaryRows(groupRows));
        return { name, summary };
      })
      .sort((a, b) => b.summary.spend - a.summary.spend)
      .map(({ name, summary }) => `
        <article class="mini-card">
          <div>
            <span>投放項目</span>
            <strong>${escapeHtml(name)}</strong>
          </div>
          <div class="mini-grid">
            <div><span>花費</span><b>${fmtMoney(summary.spend)}</b></div>
            <div><span>成果</span><b>${fmtNum(summary.results)}</b></div>
            <div><span>點擊</span><b>${fmtNum(summary.clicks)}</b></div>
            <div><span>每次成果</span><b>${fmtMoney(summary.cpr)}</b></div>
          </div>
        </article>
      `)
      .join("");
  }

  function adviceHtml() {
    return `
      <li><strong>投放目標</strong><span>粉專每次成果成本較低，建議優先改為直接私訊粉專承接，減少導 LINE 的跳轉流失。</span></li>
      <li><strong>預算配置</strong><span>粉專按讚／追蹤可持續投放，但建議調降預算，把主要預算留給私訊轉換。</span></li>
      <li><strong>素材方向</strong><span>保留低 CPC、CTR 較高的素材；花費高但成果成本偏高的素材先降量觀察。</span></li>
    `;
  }

  function detailTables(rows) {
    const adsets = rows.filter(row => row.level === "廣告組合");
    const creatives = rows.filter(row => row.level === "素材");
    return `
      <section class="card">
        <h2>廣告組合分析 <span class="hint">判斷預算保留、調整或移轉</span></h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>項目</th><th>花費</th><th>觸及</th><th>曝光</th><th>成果</th><th>每次成果</th><th>點擊</th><th>CTR</th><th>CPC</th><th>讚／追蹤</th></tr>
            </thead>
            <tbody>${tableRows(adsets)}</tbody>
          </table>
        </div>
      </section>
      <section class="card">
        <h2>素材分析 <span class="hint">判斷素材續投、降量或替換</span></h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>素材</th><th>花費</th><th>觸及</th><th>曝光</th><th>成果</th><th>每次成果</th><th>點擊</th><th>CTR</th><th>CPC</th><th>讚／追蹤</th></tr>
            </thead>
            <tbody>${tableRows(creatives)}</tbody>
          </table>
        </div>
      </section>
    `;
  }

  function render(payload) {
    const months = getMonthItems(payload);
    const selected = getSelectedMonth(months, payload);
    const totalRows = months.length && payload.months?.length
      ? months.flatMap(month => primaryRows(month.rows || []))
      : primaryRows(payload.rows || selected?.rows || []);
    const total = summarize(totalRows);
    const selectedRows = selected?.rows || [];
    const owner = payload.ownerName ? `${payload.ownerName}廣告報表` : "廣告成效報表";
    const subtitle = payload.subtitle || "流量＋互動廣告月報";

    document.title = owner;
    document.querySelector(".brand h1").textContent = owner;
    document.querySelector(".brand p").textContent = subtitle;
    document.querySelector(".updated-time").textContent = `${(payload.rows || selectedRows).length} 列有效`;

    document.querySelector("main.main").innerHTML = `
      <section class="tab-content active" id="tab-overview">
        <div class="page-head">
          <h1 class="page-title">${escapeHtml(payload.ownerName ? `${payload.ownerName}成效總覽` : "廣告成效總覽")}</h1>
          <p class="page-subtitle">年度累計、月度趨勢、各月詳細成效</p>
        </div>
        <section class="card">
          <h2>累計成效（${payload.months?.length || 1} 個月份）</h2>
          <div class="kpi-row">${metricCards(total)}</div>
          <div class="metric-line">
            <span>成果 <strong>${fmtNum(total.results)}</strong></span>
            <span>點擊 / 新追蹤者 <strong>${fmtNum(total.clicks)} / ${fmtNum(total.follows)}</strong></span>
            <span>單次點擊 / 追蹤成本 <strong>${fmtMoney(total.cpc)} / ${fmtMoney(total.cpr)}</strong></span>
          </div>
        </section>
        <section class="card">
          <h2>月度趨勢 <span class="hint">花費 / 觸及 / 連結點閱率</span></h2>
          <div class="chart-wrap">
            <canvas id="trendChart" data-spend="${total.spend}" data-reach="${total.reach}" data-ctr="${total.ctr}"></canvas>
          </div>
          <div class="legend">
            <span><i class="swatch spend"></i>花費（TWD）</span>
            <span><i class="swatch reach"></i>觸及</span>
            <span><i class="swatch ctr"></i>連結點閱率（%）</span>
          </div>
        </section>
        ${months.slice().reverse().map(monthCard).join("")}
      </section>
      <section class="tab-content" id="tab-monthly">
        <div class="page-head">
          <h1 class="page-title">每月成效</h1>
          <p class="page-subtitle">廣告組合與素材個別分析</p>
        </div>
        <div class="months-grid" style="margin-bottom:18px">${months.slice().reverse().map(monthCard).join("")}</div>
        <section class="card">
          <h2>${escapeHtml(selected?.label || "目前資料")}重點</h2>
          <div class="two-cols">
            <div>${groupCards(selectedRows)}</div>
            <ul class="advice">${adviceHtml()}</ul>
          </div>
        </section>
        ${detailTables(selectedRows)}
      </section>
    `;

    bindClientInteractions(payload);
    activateTab("overview");
    if (typeof window.drawChart === "function") window.drawChart();
  }

  function activateTab(name) {
    document.querySelectorAll("[data-tab]").forEach(tab => tab.classList.toggle("active", tab.dataset.tab === name));
    document.querySelectorAll(".tab-content").forEach(panel => panel.classList.toggle("active", panel.id === `tab-${name}`));
    if (name === "overview" && typeof window.drawChart === "function") window.drawChart();
  }

  function bindClientInteractions(payload) {
    document.querySelectorAll("[data-tab]").forEach(tab => {
      tab.onclick = event => {
        event.preventDefault();
        activateTab(tab.dataset.tab);
      };
    });
    document.querySelectorAll("[data-open-client-month]").forEach(button => {
      button.onclick = event => {
        event.preventDefault();
        activeMonthId = button.dataset.openClientMonth;
        render(payload);
        activateTab("monthly");
      };
    });
  }

  async function loadSyncedPayload() {
    const params = new URLSearchParams(location.search);
    const key = (params.get("d") || DEFAULT_DATA_KEY).replace(/[^a-zA-Z0-9_-]/g, "") || DEFAULT_DATA_KEY;
    try {
      const response = await fetch(`../data/${encodeURIComponent(key)}.json?cb=${Date.now()}`, { cache: "no-store" });
      if (!response.ok) return null;
      return await response.json();
    } catch (error) {
      return null;
    }
  }

  loadSyncedPayload().then(payload => {
    if (payload) render(payload);
  });
})();
