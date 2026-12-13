/**
 * ResearchDocsExplorer - Interactive Sovereign Research & Documents Archive for GitHub Tech Town.
 * Provides tabbed document browsing, multi-facet filtering, full-text search,
 * live GitHub document preview, CSV/Markdown export, and 3D scene jump-to-locate.
 */
class ResearchDocsExplorer {
  constructor() {
    this.overlay = document.getElementById("research-docs-overlay");
    this.readerBackdrop = document.getElementById("doc-reader-backdrop");
    this.manifest = window.FALLBACK_RESEARCH_MANIFEST || null;
    this.state = null;
    this.activeTab = "all";
    this.page = 1;
    this.pageSize = 40;
    this.filteredRecords = [];
    this.currentRecordsById = new Map();
    this._searchTimer = null;

    this.filters = {
      query: "",
      sector: "all",
      district: "all",
      mode: "all",
      researchOnly: false,
      activeProjectsOnly: false,
      mastersOnly: false,
      sort: "relevance",
    };

    this._bindEvents();
    this.fetchManifest();
  }

  esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  isResearchText(text) {
    const low = (text || "").toLowerCase();
    return [
      "research", "science", "quantum", "ai", "neural", "lab", "observatory",
      "academy", "university", "medical", "nano", "fusion", "diagnostic",
      "biotech", "genomic", "astronomy", "physics", "cryptograph"
    ].some(k => low.includes(k));
  }

  isResearchAgent(a) {
    if (a.work_mode === "RESEARCHING" || a.work_mode === "PAPER_WRITING") return true;
    return this.isResearchText(`${a.category} ${a.role} ${a.specialization}`);
  }

  isResearchBuilding(b) {
    if (Array.isArray(b.active_projects) && b.active_projects.length > 0) return true;
    return this.isResearchText(`${b.type} ${b.name} ${b.purpose} ${b.security_level}`);
  }

  diaryPath(a) {
    const safe = (a.name || "citizen").toLowerCase().replace(/ /g, "_");
    return `diaries/${a.id}_${safe}.md`;
  }

  async fetchManifest() {
    try {
      const res = await fetch(`data/research_manifest.json?t=${Date.now()}`);
      if (res.ok) {
        this.manifest = await res.json();
        if (this.isOpen()) this.render();
      }
    } catch {
      // Fallback already loaded from window.FALLBACK_RESEARCH_MANIFEST
    }
  }

  setState(state) {
    const prevTick = this.state ? this.state.tick : null;
    this.state = state;
    this._populateDynamicSelects();
    if (this.isOpen() && state && state.tick !== prevTick) {
      this.render();
    }
  }

  isOpen() {
    return Boolean(this.overlay && this.overlay.style.display !== "none");
  }

  open(tab) {
    if (!this.overlay) return;
    if (tab) this.activeTab = tab;
    this.overlay.style.display = "flex";
    this._syncTabUI();
    this._populateDynamicSelects();
    this.render();
    document.getElementById("rdoc-search-input")?.focus();
  }

  close() {
    if (this.overlay) this.overlay.style.display = "none";
    this.closeReader();
    if (window.location.hash === "#docs") {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    if (window.app && window.app._needs3DSync) {
      window.app.sync3DState();
    }
  }

  closeReader() {
    if (this.readerBackdrop) this.readerBackdrop.style.display = "none";
  }

  _bindEvents() {
    document.getElementById("btn-research-docs")?.addEventListener("click", () => {
      if (this.isOpen()) this.close();
      else this.open();
    });

    document.getElementById("rdoc-close-btn")?.addEventListener("click", () => this.close());
    document.getElementById("doc-reader-close")?.addEventListener("click", () => this.closeReader());
    this.readerBackdrop?.addEventListener("click", (e) => {
      if (e.target === this.readerBackdrop) this.closeReader();
    });

    // Category tabs
    document.querySelectorAll(".rdoc-tab-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        this.activeTab = btn.getAttribute("data-tab") || "all";
        this.page = 1;
        this._syncTabUI();
        this.render();
      });
    });

    // Search input (debounced 120ms for smooth typing over 3,000+ docs)
    const searchEl = document.getElementById("rdoc-search-input");
    searchEl?.addEventListener("input", (e) => {
      this.filters.query = e.target.value;
      clearTimeout(this._searchTimer);
      this._searchTimer = setTimeout(() => {
        this.page = 1;
        this.render();
      }, 120);
    });

    // Select dropdowns
    const bindSelect = (id, key) => {
      document.getElementById(id)?.addEventListener("change", (e) => {
        this.filters[key] = e.target.value;
        this.page = 1;
        this.render();
      });
    };
    bindSelect("rdoc-filter-sector", "sector");
    bindSelect("rdoc-filter-district", "district");
    bindSelect("rdoc-filter-mode", "mode");
    bindSelect("rdoc-sort-by", "sort");

    // Quick toggle chips
    const bindChip = (id, key) => {
      const el = document.getElementById(id);
      el?.addEventListener("click", () => {
        this.filters[key] = !this.filters[key];
        el.classList.toggle("active", this.filters[key]);
        this.page = 1;
        this.render();
      });
    };
    bindChip("rdoc-chip-research", "researchOnly");
    bindChip("rdoc-chip-projects", "activeProjectsOnly");
    bindChip("rdoc-chip-masters", "mastersOnly");

    // Reset button
    document.getElementById("rdoc-reset-btn")?.addEventListener("click", () => {
      this.filters = {
        query: "",
        sector: "all",
        district: "all",
        mode: "all",
        researchOnly: false,
        activeProjectsOnly: false,
        mastersOnly: false,
        sort: "relevance",
      };
      if (searchEl) searchEl.value = "";
      ["rdoc-filter-sector", "rdoc-filter-district", "rdoc-filter-mode"].forEach(id => {
        const s = document.getElementById(id);
        if (s) s.value = "all";
      });
      const sortEl = document.getElementById("rdoc-sort-by");
      if (sortEl) sortEl.value = "relevance";
      ["rdoc-chip-research", "rdoc-chip-projects", "rdoc-chip-masters"].forEach(id => {
        document.getElementById(id)?.classList.remove("active");
      });
      this.page = 1;
      this.render();
    });

    // Pagination
    document.getElementById("rdoc-prev-page")?.addEventListener("click", () => {
      if (this.page > 1) {
        this.page -= 1;
        this._renderPage();
      }
    });
    document.getElementById("rdoc-next-page")?.addEventListener("click", () => {
      const totalPages = Math.max(1, Math.ceil(this.filteredRecords.length / this.pageSize));
      if (this.page < totalPages) {
        this.page += 1;
        this._renderPage();
      }
    });

    // Export buttons
    document.getElementById("rdoc-export-csv")?.addEventListener("click", () => this.exportFiltered("csv"));
    document.getElementById("rdoc-export-md")?.addEventListener("click", () => this.exportFiltered("md"));

    // Keyboard shortcuts: 'D' toggles Research Docs, 'Escape' closes reader/overlay
    window.addEventListener("keydown", (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.tagName === "SELECT") {
        if (e.key === "Escape") e.target.blur();
        else return;
      }
      if (e.key === "d" || e.key === "D") {
        if (this.isOpen()) this.close();
        else this.open();
      } else if (e.key === "Escape") {
        if (this.readerBackdrop && this.readerBackdrop.style.display !== "none") {
          this.closeReader();
        } else if (this.isOpen()) {
          this.close();
        }
      }
    });

    // Auto-open immediately if URL has #docs or ?view=docs
    if (window.location.hash === "#docs" || new URLSearchParams(window.location.search).get("view") === "docs") {
      this.open();
    }
  }

  _syncTabUI() {
    document.querySelectorAll(".rdoc-tab-btn").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-tab") === this.activeTab);
    });
  }

  _populateDynamicSelects() {
    const state = this.state || window.app?.currentState;
    if (!state) return;

    const sectorSel = document.getElementById("rdoc-filter-sector");
    const distSel = document.getElementById("rdoc-filter-district");
    const modeSel = document.getElementById("rdoc-filter-mode");

    if (sectorSel && sectorSel.options.length <= 1) {
      const sectors = new Set();
      (state.agents || []).forEach(a => a.category && sectors.add(a.category));
      (state.companies || []).forEach(c => c.sector && sectors.add(c.sector));
      Array.from(sectors).sort().forEach(s => {
        const opt = document.createElement("option");
        opt.value = s;
        opt.textContent = s;
        sectorSel.appendChild(opt);
      });
    }

    if (distSel && distSel.options.length <= 1) {
      const districts = new Set();
      (state.buildings || []).forEach(b => b.district && districts.add(b.district));
      Array.from(districts).sort().forEach(d => {
        const opt = document.createElement("option");
        opt.value = d;
        opt.textContent = d;
        distSel.appendChild(opt);
      });
    }

    if (modeSel && modeSel.options.length <= 1) {
      const modes = new Set();
      (state.agents || []).forEach(a => a.work_mode && modes.add(a.work_mode));
      (state.buildings || []).forEach(b => b.type && modes.add(b.type));
      Array.from(modes).sort().forEach(m => {
        const opt = document.createElement("option");
        opt.value = m;
        opt.textContent = m;
        modeSel.appendChild(opt);
      });
    }
  }

  _collectRecords() {
    const state = this.state || window.app?.currentState || { agents: [], buildings: [], companies: [], job_requisitions: [] };
    const manifest = this.manifest || { projects: [], dialogues: [] };
    const records = [];

    const bldgDistrictById = new Map();
    const bldgDistrictByName = new Map();
    (state.buildings || []).forEach(b => {
      bldgDistrictById.set(b.id, b.district || "");
      bldgDistrictByName.set(b.name, b.district || "");
    });
    const compSectorByName = new Map();
    (state.companies || []).forEach(c => {
      if (c.name && c.sector) compSectorByName.set(c.name, c.sector);
    });

    const want = (tab) => this.activeTab === "all" || this.activeTab === tab;

    if (want("citizens")) {
      (state.agents || []).forEach(a => {
        const research = this.isResearchAgent(a);
        const district = bldgDistrictById.get(a.workplace_id) || bldgDistrictByName.get(a.workplace_name) || "";
        const dpath = this.diaryPath(a);
        records.push({
          uid: `cit-${a.id}`,
          docType: "Citizen",
          tab: "citizens",
          title: a.name,
          subtitle: a.career_title || a.role,
          sector: a.category || "General",
          district,
          mode: a.work_mode || "WORKING",
          level: a.level || 1,
          metric: `Lv.${a.level} • ${a.experience || 0} XP`,
          sortVal: a.experience || a.level || 0,
          isResearch: research,
          hasProject: Boolean(a.creations && a.creations.length > 0),
          summary: `${a.specialization || ""} | Facility: ${a.workplace_name || "Town Core"} | Action: ${a.action || ""}`,
          tags: [...(a.skills || []).slice(0, 3), a.company_name].filter(Boolean),
          repoPath: dpath,
          locateTarget: { type: "agent", raw: a },
          raw: a,
          searchBlob: [
            a.id, a.name, a.role, a.career_title, a.category, a.specialization,
            a.work_mode, a.workplace_name, a.company_name, a.action, a.thoughts,
            a.desire, a.last_diary, (a.skills || []).join(" "), (a.tools_equipped || []).join(" "),
            district
          ].join(" ").toLowerCase(),
        });
      });
    }

    if (want("insights")) {
      (state.agents || []).forEach(a => {
        const dr = a.current_dream;
        if (!dr || (!dr.subconscious_insight && !dr.title)) return;
        const district = bldgDistrictById.get(a.workplace_id) || "";
        records.push({
          uid: `ins-${a.id}`,
          docType: "Breakthrough",
          tab: "insights",
          title: dr.title || "Subconscious Breakthrough",
          subtitle: `${a.name} (${a.career_title || a.role})`,
          sector: a.category || "General",
          district,
          mode: dr.mood || "Lucid",
          level: a.level || 1,
          metric: `${dr.mood || "Insight"} • Lv.${a.level}`,
          sortVal: a.level || 0,
          isResearch: true,
          hasProject: false,
          summary: dr.subconscious_insight || dr.visual_scene || "",
          tags: [a.category, a.specialization, dr.mood].filter(Boolean),
          repoPath: this.diaryPath(a),
          locateTarget: { type: "agent", raw: a },
          raw: { agent: a, dream: dr },
          searchBlob: [
            a.name, a.role, a.category, a.specialization, dr.title,
            dr.mood, dr.subconscious_insight, dr.visual_scene, a.workplace_name
          ].join(" ").toLowerCase(),
        });
      });
    }

    if (want("facilities")) {
      (state.buildings || []).forEach(b => {
        const research = this.isResearchBuilding(b);
        const projs = b.active_projects || [];
        records.push({
          uid: `fac-${b.id}`,
          docType: "Facility",
          tab: "facilities",
          title: b.name,
          subtitle: b.type || "Facility",
          sector: compSectorByName.get(b.company_name) || b.company_name || "Municipal",
          district: b.district || "Town Core",
          mode: b.type || "Facility",
          level: b.floors || 1,
          metric: `${b.floors || 1}F • ${(b.occupants || []).length}/${b.capacity || 0} Staff`,
          sortVal: (projs.length * 1000) + (b.floors || 0),
          isResearch: research,
          hasProject: projs.length > 0,
          summary: `${b.purpose || ""} | Projects: ${projs.join(", ") || "None"} | Security: ${b.security_level || "Standard"}`,
          tags: [...projs, ...(b.departments || []).slice(0, 2)].filter(Boolean),
          repoPath: `buildings/${b.id}.json`,
          locateTarget: { type: "building", raw: b },
          raw: b,
          searchBlob: [
            b.id, b.name, b.type, b.district, b.purpose, b.security_level,
            b.builder_name, b.company_name, projs.join(" "),
            (b.departments || []).join(" "), (b.amenities || []).join(" ")
          ].join(" ").toLowerCase(),
        });
      });
    }

    if (want("projects")) {
      (manifest.projects || []).forEach(m => {
        records.push({
          uid: `prj-${m.filename}`,
          docType: "Code Module",
          tab: "projects",
          title: m.filename,
          subtitle: `${m.author || "Autonomous Agent"} • ${m.company || "Town Core"}`,
          sector: m.primary_skill || "AI & Systems",
          district: "GitHub Repository",
          mode: "RESEARCHING",
          level: 10,
          metric: `Tick ${m.tick || 0}`,
          sortVal: m.tick || 0,
          isResearch: true,
          hasProject: true,
          summary: m.purpose || m.role || "Autonomous research software module",
          tags: [m.primary_skill, m.company].filter(Boolean),
          repoPath: m.path,
          locateTarget: null,
          raw: m,
          searchBlob: [
            m.filename, m.author, m.role, m.company, m.primary_skill, m.purpose, m.code
          ].join(" ").toLowerCase(),
        });
      });
    }

    if (want("diaries")) {
      (state.agents || []).forEach(a => {
        const dpath = this.diaryPath(a);
        const district = bldgDistrictById.get(a.workplace_id) || "";
        records.push({
          uid: `dry-${a.id}`,
          docType: "Diary",
          tab: "diaries",
          title: `${a.name} — Citizen Journal`,
          subtitle: `${a.career_title || a.role} (${a.id})`,
          sector: a.category || "General",
          district,
          mode: a.work_mode || "WORKING",
          level: a.level || 1,
          metric: `${a.total_contributions || 1} Contribs`,
          sortVal: a.total_contributions || a.level || 0,
          isResearch: this.isResearchAgent(a),
          hasProject: false,
          summary: a.last_diary || a.thoughts || "Personal citizen journal in GitHub.",
          tags: [a.category, a.workplace_name].filter(Boolean),
          repoPath: dpath,
          locateTarget: { type: "agent", raw: a },
          raw: a,
          searchBlob: [
            a.id, a.name, a.role, a.category, a.last_diary, a.thoughts, a.desire, dpath
          ].join(" ").toLowerCase(),
        });
      });
    }

    if (want("enterprises")) {
      (state.companies || []).forEach(c => {
        const district = bldgDistrictById.get(c.headquarters_id) || bldgDistrictByName.get(c.headquarters_name) || "";
        records.push({
          uid: `cmp-${c.id}`,
          docType: "Enterprise",
          tab: "enterprises",
          title: c.name,
          subtitle: `${c.sector} • Founder: ${c.founder_name}`,
          sector: c.sector || "Technology",
          district,
          mode: "Enterprise",
          level: (c.employees || []).length,
          metric: `${Math.round((c.valuation_tokens || 0) / 1000)}k 💎 • ${(c.employees || []).length} Staff`,
          sortVal: c.valuation_tokens || 0,
          isResearch: this.isResearchText(`${c.sector} ${c.mission} ${(c.products || []).join(" ")}`),
          hasProject: Boolean(c.products && c.products.length > 0),
          summary: `${c.mission || ""} | HQ: ${c.headquarters_name || ""}`,
          tags: (c.products || []).slice(0, 3),
          repoPath: `companies/${c.id}.json`,
          locateTarget: { type: "company", raw: c },
          raw: c,
          searchBlob: [
            c.id, c.name, c.sector, c.mission, c.founder_name, c.headquarters_name,
            (c.products || []).join(" "), (c.employees || []).join(" ")
          ].join(" ").toLowerCase(),
        });
      });
    }

    if (want("jobs")) {
      (state.job_requisitions || []).forEach(j => {
        records.push({
          uid: `job-${j.id}`,
          docType: "Job Requisition",
          tab: "jobs",
          title: `${j.id}: ${j.role}`,
          subtitle: `${j.category} • ${j.status}${j.filled_by_agent_name ? ` by ${j.filled_by_agent_name}` : ""}`,
          sector: j.category || "General",
          district: "",
          mode: j.status || "OPEN",
          level: 5,
          metric: `${(j.salary_offered || 0).toLocaleString()} Tokens`,
          sortVal: j.created_at_tick || 0,
          isResearch: this.isResearchText(`${j.role} ${j.category} ${j.specialization}`),
          hasProject: false,
          summary: `${j.specialization} | Requesting: ${j.requesting_building || j.requesting_company || "Town"}`,
          tags: [j.urgency, j.status].filter(Boolean),
          repoPath: `jobs/${j.id}.json`,
          locateTarget: null,
          raw: j,
          searchBlob: [
            j.id, j.role, j.category, j.specialization, j.status,
            j.filled_by_agent_name, j.requesting_building, j.requesting_company
          ].join(" ").toLowerCase(),
        });
      });

      (manifest.dialogues || []).slice().reverse().forEach((dlg, idx) => {
        records.push({
          uid: `dlg-${dlg.tick || 0}-${idx}`,
          docType: "Operator Comms",
          tab: "jobs",
          title: `${dlg.agent_name || dlg.agent_id} — Operator Directive`,
          subtitle: `Tick ${dlg.tick || 0} • ${dlg.agent_role || ""}`,
          sector: "Governance",
          district: "",
          mode: dlg.action_type || "dialogue",
          level: 5,
          metric: `Tick ${dlg.tick || 0}`,
          sortVal: dlg.tick || 0,
          isResearch: this.isResearchText(`${dlg.directive} ${dlg.reply}`),
          hasProject: false,
          summary: `Order: "${dlg.directive}" → Reply: "${dlg.reply}"`,
          tags: [dlg.action_type].filter(Boolean),
          repoPath: "commands/agent_dialogues.json",
          locateTarget: null,
          raw: dlg,
          searchBlob: [
            dlg.agent_id, dlg.agent_name, dlg.agent_role, dlg.directive, dlg.reply, dlg.action_type
          ].join(" ").toLowerCase(),
        });
      });
    }

    return records;
  }

  render() {
    if (!this.isOpen()) return;
    const state = this.state || window.app?.currentState || {};
    const manifest = this.manifest || {};
    const counts = manifest.counts || {};

    // Update top summary KPIs & tab badges
    const agents = state.agents || [];
    const buildings = state.buildings || [];
    const companies = state.companies || [];
    const jobs = state.job_requisitions || [];
    const projs = manifest.projects || [];
    const dlgs = manifest.dialogues || [];
    const insightsCount = counts.insights || agents.filter(a => a.current_dream && a.current_dream.subconscious_insight).length;

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt("rdoc-stat-tick", state.tick ?? "—");
    setTxt("rdoc-stat-researchers", counts.researchers ?? agents.filter(a => this.isResearchAgent(a)).length);
    setTxt("rdoc-stat-labs", counts.research_facilities ?? buildings.filter(b => this.isResearchBuilding(b)).length);
    setTxt("rdoc-stat-insights", insightsCount);
    setTxt("rdoc-stat-projects", projs.length);

    setTxt("tab-cnt-citizens", agents.length);
    setTxt("tab-cnt-insights", insightsCount);
    setTxt("tab-cnt-facilities", buildings.length);
    setTxt("tab-cnt-projects", projs.length);
    setTxt("tab-cnt-diaries", agents.length);
    setTxt("tab-cnt-enterprises", companies.length);
    setTxt("tab-cnt-jobs", jobs.length + dlgs.length);

    const allRecords = this._collectRecords();
    const q = this.filters.query.toLowerCase().trim();
    const terms = q ? q.split(/\s+/).filter(Boolean) : [];

    this.filteredRecords = allRecords.filter(r => {
      if (this.filters.sector !== "all" && r.sector !== this.filters.sector) return false;
      if (this.filters.district !== "all" && r.district !== this.filters.district) return false;
      if (this.filters.mode !== "all" && r.mode !== this.filters.mode) return false;
      if (this.filters.researchOnly && !r.isResearch) return false;
      if (this.filters.activeProjectsOnly && !r.hasProject) return false;
      if (this.filters.mastersOnly && r.level < 10) return false;
      if (terms.length > 0 && !terms.every(t => r.searchBlob.includes(t))) return false;
      return true;
    });

    // Sort
    const sortBy = this.filters.sort;
    if (sortBy === "name") {
      this.filteredRecords.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortBy === "level") {
      this.filteredRecords.sort((a, b) => (b.level - a.level) || (b.sortVal - a.sortVal));
    } else if (sortBy === "value") {
      this.filteredRecords.sort((a, b) => b.sortVal - a.sortVal);
    } else if (this.activeTab === "all") {
      // Prioritize research-focused items and code modules when viewing All
      this.filteredRecords.sort((a, b) => (Number(b.hasProject) - Number(a.hasProject)) || (Number(b.isResearch) - Number(a.isResearch)) || (b.sortVal - a.sortVal));
    }

    this.currentRecordsById.clear();
    this.filteredRecords.forEach(r => this.currentRecordsById.set(r.uid, r));

    const totalPages = Math.max(1, Math.ceil(this.filteredRecords.length / this.pageSize));
    if (this.page > totalPages) this.page = totalPages;

    this._renderPage();
  }

  _renderPage() {
    const listEl = document.getElementById("rdoc-results-list");
    const countEl = document.getElementById("rdoc-result-count");
    const pageInfoEl = document.getElementById("rdoc-page-info");
    if (!listEl) return;

    const total = this.filteredRecords.length;
    const totalPages = Math.max(1, Math.ceil(total / this.pageSize));
    const startIdx = (this.page - 1) * this.pageSize;
    const slice = this.filteredRecords.slice(startIdx, startIdx + this.pageSize);

    if (countEl) {
      const endNum = Math.min(startIdx + slice.length, total);
      countEl.textContent = total === 0
        ? "0 matching documents"
        : `Showing ${startIdx + 1}–${endNum} of ${total.toLocaleString()} documents`;
    }
    if (pageInfoEl) {
      pageInfoEl.textContent = `Page ${this.page} / ${totalPages}`;
    }

    const prevBtn = document.getElementById("rdoc-prev-page");
    const nextBtn = document.getElementById("rdoc-next-page");
    if (prevBtn) prevBtn.disabled = this.page <= 1;
    if (nextBtn) nextBtn.disabled = this.page >= totalPages;

    if (slice.length === 0) {
      listEl.innerHTML = `<div class="rdoc-empty">No documents matched your current search and filters. Try clearing one or more filters.</div>`;
      return;
    }

    const repoBase = (this.manifest && this.manifest.repo_blob_base) || "https://github.com/thakoralpesh3/agent-town/blob/main";

    listEl.innerHTML = slice.map(r => {
      const tagsHtml = (r.tags || []).slice(0, 4).map(t => `<span class="rdoc-tag">${this.esc(t)}</span>`).join("");
      const researchBadge = r.isResearch ? `<span class="rdoc-badge-research">RESEARCH</span>` : "";
      const locateBtn = r.locateTarget
        ? `<button class="rdoc-action-btn rdoc-locate-btn" data-uid="${this.esc(r.uid)}" title="Locate in 3D Town"><i class="fa-solid fa-location-crosshairs"></i> 3D</button>`
        : "";
      const ghHref = `${repoBase}/${r.repoPath}`;
      return `
        <article class="rdoc-card" data-uid="${this.esc(r.uid)}">
          <div class="rdoc-card-top">
            <div class="rdoc-card-title-group">
              <span class="rdoc-type-pill">${this.esc(r.docType)}</span>
              ${researchBadge}
              <h4 class="rdoc-card-title">${this.esc(r.title)}</h4>
            </div>
            <span class="rdoc-metric">${this.esc(r.metric)}</span>
          </div>
          <div class="rdoc-card-sub">
            <span>${this.esc(r.subtitle)}</span>
            ${r.sector ? `<span>• ${this.esc(r.sector)}</span>` : ""}
            ${r.district ? `<span>• ${this.esc(r.district)}</span>` : ""}
          </div>
          <p class="rdoc-card-summary">${this.esc(r.summary)}</p>
          <div class="rdoc-card-footer">
            <div class="rdoc-tags-row">${tagsHtml}</div>
            <div class="rdoc-card-actions">
              <button class="rdoc-action-btn primary rdoc-open-btn" data-uid="${this.esc(r.uid)}"><i class="fa-solid fa-file-lines"></i> Open Doc</button>
              ${locateBtn}
              <a class="rdoc-action-btn" href="${this.esc(ghHref)}" target="_blank" rel="noopener noreferrer" title="Open file in GitHub"><i class="fa-brands fa-github"></i></a>
            </div>
          </div>
        </article>
      `;
    }).join("");

    listEl.querySelectorAll(".rdoc-open-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const rec = this.currentRecordsById.get(btn.getAttribute("data-uid"));
        if (rec) this.openDocument(rec);
      });
    });

    listEl.querySelectorAll(".rdoc-locate-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const rec = this.currentRecordsById.get(btn.getAttribute("data-uid"));
        if (rec) this.locateRecordIn3D(rec);
      });
    });

    listEl.querySelectorAll(".rdoc-card").forEach(card => {
      card.addEventListener("click", () => {
        const rec = this.currentRecordsById.get(card.getAttribute("data-uid"));
        if (rec) this.openDocument(rec);
      });
    });
  }

  locateRecordIn3D(rec) {
    if (!rec.locateTarget || !window.app || !window.app.interaction) return;
    const { type, raw } = rec.locateTarget;
    this.close();
    if (type === "company") {
      const bldgs = window.app.currentState?.buildings || [];
      const hq = bldgs.find(b => b.id === raw.headquarters_id || b.name === raw.headquarters_name);
      if (hq) {
        window.app.interaction.handleSelection(hq, "building");
        return;
      }
      const founder = (window.app.currentState?.agents || []).find(a => a.id === raw.founder_id);
      if (founder) window.app.interaction.handleSelection(founder, "agent");
      return;
    }
    window.app.interaction.handleSelection(raw, type);
  }

  openDocument(rec) {
    if (!this.readerBackdrop) return;
    const titleEl = document.getElementById("doc-reader-title");
    const metaEl = document.getElementById("doc-reader-meta");
    const bodyEl = document.getElementById("doc-reader-body");
    const ghLink = document.getElementById("doc-reader-gh-link");
    const locateBtn = document.getElementById("doc-reader-locate-btn");

    const repoBase = (this.manifest && this.manifest.repo_blob_base) || "https://github.com/thakoralpesh3/agent-town/blob/main";
    const rawBase = (this.manifest && this.manifest.repo_raw_base) || "https://raw.githubusercontent.com/thakoralpesh3/agent-town/main";

    if (titleEl) titleEl.textContent = rec.title;
    if (metaEl) metaEl.textContent = `${rec.docType} • ${rec.repoPath}`;
    if (ghLink) ghLink.href = `${repoBase}/${rec.repoPath}`;

    if (locateBtn) {
      if (rec.locateTarget) {
        locateBtn.style.display = "inline-flex";
        locateBtn.onclick = () => this.locateRecordIn3D(rec);
      } else {
        locateBtn.style.display = "none";
      }
    }

    if (bodyEl) {
      bodyEl.innerHTML = this._formatDocumentBody(rec, rawBase);
      const loadRawBtn = document.getElementById("btn-load-live-gh-doc");
      if (loadRawBtn) {
        loadRawBtn.addEventListener("click", async () => {
          const out = document.getElementById("live-gh-doc-content");
          if (!out) return;
          loadRawBtn.disabled = true;
          loadRawBtn.textContent = "Loading from GitHub...";
          try {
            const resp = await fetch(`${rawBase}/${rec.repoPath}`);
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const text = await resp.text();
            out.textContent = text;
            out.style.display = "block";
            loadRawBtn.textContent = "Loaded Live File";
          } catch (err) {
            out.textContent = `Could not fetch ${rec.repoPath} directly (${err.message}). Use "Open on GitHub" above to view in GitHub.`;
            out.style.display = "block";
            loadRawBtn.disabled = false;
            loadRawBtn.textContent = "Retry Load Live File";
          }
        });
      }
    }

    this.readerBackdrop.style.display = "flex";
  }

  _formatDocumentBody(rec) {
    const raw = rec.raw;
    if (rec.tab === "projects") {
      return `
        <div class="doc-kv-grid">
          <div><span>Module</span><strong>${this.esc(raw.filename)}</strong></div>
          <div><span>Author</span><strong>${this.esc(raw.author)}</strong></div>
          <div><span>Company</span><strong>${this.esc(raw.company || "Town Core")}</strong></div>
          <div><span>Primary Skill</span><strong>${this.esc(raw.primary_skill || "Systems")}</strong></div>
          <div><span>Tick</span><strong>${this.esc(raw.tick)}</strong></div>
        </div>
        <p class="doc-callout"><strong>Purpose:</strong> ${this.esc(raw.purpose)}</p>
        <h4>Source Code (${this.esc(raw.path)})</h4>
        <pre class="doc-code-block">${this.esc(raw.code || "")}</pre>
      `;
    }

    if (rec.tab === "insights") {
      const a = raw.agent;
      const dr = raw.dream;
      return `
        <div class="doc-kv-grid">
          <div><span>Citizen</span><strong>${this.esc(a.name)} (Lv.${this.esc(a.level)})</strong></div>
          <div><span>Specialization</span><strong>${this.esc(a.specialization)}</strong></div>
          <div><span>Sector</span><strong>${this.esc(a.category)}</strong></div>
          <div><span>Dream Mood</span><strong>${this.esc(dr.mood || "Lucid")}</strong></div>
          <div><span>Workplace</span><strong>${this.esc(a.workplace_name || "Town Core")}</strong></div>
        </div>
        <div class="doc-callout">
          <strong>Subconscious Breakthrough Insight:</strong><br>
          ${this.esc(dr.subconscious_insight || "—")}
        </div>
        <h4>Dream Visual Scene</h4>
        <p>${this.esc(dr.visual_scene || "—")}</p>
        <h4>Latest Journal Snapshot</h4>
        <p>${this.esc(a.last_diary || "—")}</p>
      `;
    }

    if (rec.tab === "facilities") {
      return `
        <div class="doc-kv-grid">
          <div><span>ID</span><strong>${this.esc(raw.id)}</strong></div>
          <div><span>Type</span><strong>${this.esc(raw.type)}</strong></div>
          <div><span>District</span><strong>${this.esc(raw.district)}</strong></div>
          <div><span>Security</span><strong>${this.esc(raw.security_level)}</strong></div>
          <div><span>Architecture</span><strong>${this.esc(raw.floors)} Floors • Cap ${this.esc(raw.capacity)}</strong></div>
          <div><span>Power Grid</span><strong>${this.esc(raw.power_consumption_mw)} MW</strong></div>
        </div>
        <p class="doc-callout"><strong>Purpose:</strong> ${this.esc(raw.purpose || "Civic Operations")}</p>
        <h4>Active Research & Engineering Projects</h4>
        <p>${this.esc((raw.active_projects || []).join(", ") || "No active projects listed")}</p>
        <h4>Departments & Amenities</h4>
        <p>${this.esc([...(raw.departments || []), ...(raw.amenities || [])].join(" • "))}</p>
        <h4>Stationed Personnel (${(raw.occupants || []).length})</h4>
        <p>${this.esc((raw.occupants || []).slice(0, 40).join(", ") || "Unassigned")}${(raw.occupants || []).length > 40 ? " ..." : ""}</p>
        <div style="margin-top:12px;">
          <button class="rdoc-action-btn primary" id="btn-load-live-gh-doc"><i class="fa-solid fa-cloud-arrow-down"></i> Load Full JSON Blueprint from GitHub</button>
          <pre id="live-gh-doc-content" class="doc-code-block" style="display:none;margin-top:10px;"></pre>
        </div>
      `;
    }

    if (rec.tab === "enterprises") {
      return `
        <div class="doc-kv-grid">
          <div><span>Company ID</span><strong>${this.esc(raw.id)}</strong></div>
          <div><span>Sector</span><strong>${this.esc(raw.sector)}</strong></div>
          <div><span>Founder</span><strong>${this.esc(raw.founder_name)}</strong></div>
          <div><span>Headquarters</span><strong>${this.esc(raw.headquarters_name)}</strong></div>
          <div><span>Valuation</span><strong>${this.esc((raw.valuation_tokens || 0).toLocaleString())} Tokens</strong></div>
        </div>
        <p class="doc-callout"><strong>Mission:</strong> ${this.esc(raw.mission)}</p>
        <h4>Products & Research Outputs</h4>
        <p>${this.esc((raw.products || []).join(", ") || "—")}</p>
        <h4>Roster (${(raw.employees || []).length})</h4>
        <p>${this.esc((raw.employees || []).join(", ") || "—")}</p>
      `;
    }

    if (rec.tab === "jobs") {
      return `
        <pre class="doc-code-block">${this.esc(JSON.stringify(raw, null, 2))}</pre>
      `;
    }

    // Citizen or Diary
    const dr = raw.current_dream || {};
    const creations = (raw.creations || []).map(c => `${c.type || "Asset"}: ${c.name || ""} (Tick ${c.tick || 0})`).join("\n");
    return `
      <div class="doc-kv-grid">
        <div><span>Citizen ID</span><strong>${this.esc(raw.id)}</strong></div>
        <div><span>Role</span><strong>${this.esc(raw.career_title || raw.role)} (Lv.${this.esc(raw.level)})</strong></div>
        <div><span>Sector</span><strong>${this.esc(raw.category)}</strong></div>
        <div><span>Work Mode</span><strong>${this.esc(raw.work_mode)}</strong></div>
        <div><span>Specialization</span><strong>${this.esc(raw.specialization)}</strong></div>
        <div><span>Workplace</span><strong>${this.esc(raw.workplace_name || "Town Core")}</strong></div>
      </div>
      <p class="doc-callout"><strong>Latest Diary / Log:</strong> ${this.esc(raw.last_diary || "—")}</p>
      <h4>Inner Thoughts & Desires</h4>
      <p><em>"${this.esc(raw.thoughts || "")}"</em> — Desire: ${this.esc(raw.desire || "")}</p>
      ${dr.subconscious_insight ? `<h4>Subconscious Breakthrough</h4><p><strong>${this.esc(dr.title)}:</strong> ${this.esc(dr.subconscious_insight)}</p>` : ""}
      <h4>Mastered Skills & Tools</h4>
      <p><strong>Skills:</strong> ${this.esc((raw.skills || []).join(", "))}<br><strong>Tools:</strong> ${this.esc((raw.tools_equipped || []).join(", "))}</p>
      ${creations ? `<h4>Creations & Blueprints</h4><pre class="doc-code-block">${this.esc(creations)}</pre>` : ""}
      <div style="margin-top:12px;">
        <button class="rdoc-action-btn primary" id="btn-load-live-gh-doc"><i class="fa-solid fa-book-open"></i> Load Full Markdown Diary from GitHub</button>
        <pre id="live-gh-doc-content" class="doc-code-block" style="display:none;margin-top:10px;"></pre>
      </div>
    `;
  }

  exportFiltered(format) {
    const rows = this.filteredRecords;
    if (!rows.length) return;
    let content = "";
    let filename = `tech_town_${this.activeTab}_${Date.now()}.${format}`;
    let mime = format === "csv" ? "text/csv;charset=utf-8;" : "text/markdown;charset=utf-8;";

    if (format === "csv") {
      const escCsv = (v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
      const headers = ["Type", "Title", "Subtitle", "Sector", "District", "Mode", "Metric", "Summary", "RepoPath"];
      content = [headers.join(",")]
        .concat(rows.map(r => [r.docType, r.title, r.subtitle, r.sector, r.district, r.mode, r.metric, r.summary, r.repoPath].map(escCsv).join(",")))
        .join("\n");
    } else {
      const mdSafe = (v) => String(v == null ? "" : v).replace(/\|/g, "\\|").replace(/\n/g, " ");
      content = [
        `# Tech Town Filtered Research Export (${this.activeTab})`,
        `> Total matching records: ${rows.length}`,
        "",
        "| Type | Title | Sector | District | Metric | Summary | Document |",
        "| :--- | :--- | :--- | :--- | :--- | :--- | :--- |",
        ...rows.map(r => `| ${mdSafe(r.docType)} | ${mdSafe(r.title)} | ${mdSafe(r.sector)} | ${mdSafe(r.district)} | ${mdSafe(r.metric)} | ${mdSafe(r.summary)} | \`${r.repoPath}\` |`),
      ].join("\n");
    }

    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
}

window.addEventListener("DOMContentLoaded", () => {
  if (!window.researchDocs) {
    window.researchDocs = new ResearchDocsExplorer();
  }
  setTimeout(async () => {
    if (window.researchDocs && !window.researchDocs.state) {
      if (window.app && window.app.currentState) {
        window.researchDocs.setState(window.app.currentState);
        return;
      }
      try {
        const res = await fetch(`data/town_state.json?t=${Date.now()}`);
        if (res.ok) {
          window.researchDocs.setState(await res.json());
          return;
        }
      } catch {}
      if (window.FALLBACK_TOWN_STATE) {
        window.researchDocs.setState(window.FALLBACK_TOWN_STATE);
      }
    }
  }, 50);
});
