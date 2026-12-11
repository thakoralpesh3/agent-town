/**
 * UI - Handles HTML HUD, Search & Filter, Company Directory, Inspector Drawer, and Event Ticker.
 */
class UIController {
  constructor() {
    this.drawer = document.getElementById("inspector-drawer");
    this.currentSelectedAgent = null;
    this.agentsList = [];
    this.companiesList = [];
    this.buildingsList = [];
    this.interaction = null;
    this.agentManager = null;
    this.townRenderer = null;
    this.agentDialogues = new Map();

    this._bindElements();
  }

  setControllers(interaction, agentManager, townRenderer) {
    this.interaction = interaction;
    this.agentManager = agentManager;
    this.townRenderer = townRenderer || (interaction ? interaction.townRenderer : null);
  }

  _bindElements() {
    // Close Inspector
    document.getElementById("insp-close").addEventListener("click", () => {
      this.closeInspector();
    });

    // Search Drawer Mobile Toggle
    const searchHud = document.getElementById("search-hud");
    const btnToggleSearch = document.getElementById("btn-toggle-search");
    if (btnToggleSearch && searchHud) {
      btnToggleSearch.addEventListener("click", () => {
        searchHud.classList.toggle("mobile-open");
        if (searchHud.classList.contains("mobile-open")) {
          document.getElementById("agent-search-input")?.focus();
        }
      });
    }

    const btnCloseSearch = document.getElementById("btn-close-search");
    if (btnCloseSearch && searchHud) {
      btnCloseSearch.addEventListener("click", () => {
        searchHud.classList.remove("mobile-open");
      });
    }

    // Search Input
    const searchInput = document.getElementById("agent-search-input");
    searchInput.addEventListener("input", (e) => {
      this.filterAgents(e.target.value);
    });

    // District & Company Filter Tags
    const tags = document.querySelectorAll("#district-tags .tag-btn");
    tags.forEach(tag => {
      tag.addEventListener("click", () => {
        tags.forEach(t => t.classList.remove("active"));
        tag.classList.add("active");
        const filter = tag.getAttribute("data-filter");
        this.filterByDistrict(filter);
      });
    });

    // Inspector Action Buttons
    document.getElementById("btn-focus-agent").addEventListener("click", () => {
      if (this.currentSelectedAgent && this.interaction) {
        this.interaction.focusOnPosition(this.currentSelectedAgent.position, 20);
      }
    });

    document.getElementById("btn-follow-active").addEventListener("click", () => {
      if (this.interaction) {
        this.interaction.toggleFollow();
      }
    });

    // Follow Toggle in Toolbar
    document.getElementById("btn-follow-toggle").addEventListener("click", () => {
      if (this.interaction) {
        this.interaction.toggleFollow();
      }
    });

    // Zoom Controls
    document.getElementById("btn-zoom-in").addEventListener("click", () => {
      if (this.interaction) {
        this.interaction.controls.dollyIn(1.25);
        this.interaction.controls.update();
      }
    });

    document.getElementById("btn-zoom-out").addEventListener("click", () => {
      if (this.interaction) {
        this.interaction.controls.dollyOut(1.25);
        this.interaction.controls.update();
      }
    });

    // Nameplates Toggle
    const btnLabels = document.getElementById("btn-toggle-labels");
    btnLabels.addEventListener("click", () => {
      if (this.agentManager) {
        this.agentManager.showLabels = !this.agentManager.showLabels;
        btnLabels.classList.toggle("active", this.agentManager.showLabels);
      }
    });
    btnLabels.classList.add("active");

    // 3D Interior View (X-Ray / See-Through) Toggle
    const btnInterior = document.getElementById("btn-interior-view");
    if (btnInterior) {
      btnInterior.addEventListener("click", () => {
        if (this.townRenderer) {
          const active = this.townRenderer.toggleInteriorMode();
          btnInterior.classList.toggle("active", active);
        }
      });
    }

    // Key shortcut 'I' for Interior View
    window.addEventListener("keydown", (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      if (e.key === "i" || e.key === "I") {
        if (this.townRenderer) {
          const active = this.townRenderer.toggleInteriorMode();
          if (btnInterior) btnInterior.classList.toggle("active", active);
        }
      }
    });

    // Camera Presets
    document.getElementById("cam-iso").addEventListener("click", (e) => {
      this._setActiveToolBtn(e.currentTarget);
      if (this.interaction) {
        this.interaction.stopFollowing();
        this.interaction.focusOnPosition([0, 0, 0], 220);
      }
    });

    document.getElementById("cam-top").addEventListener("click", (e) => {
      this._setActiveToolBtn(e.currentTarget);
      if (this.interaction) {
        this.interaction.stopFollowing();
        this.interaction.controls.target.set(0, 0, 0);
        this.interaction.camera.position.set(0, 320, 1);
        this.interaction.controls.update();
      }
    });

    document.getElementById("cam-street").addEventListener("click", (e) => {
      this._setActiveToolBtn(e.currentTarget);
      if (this.interaction) {
        this.interaction.stopFollowing();
        this.interaction.controls.target.set(0, 2, 0);
        this.interaction.camera.position.set(25, 4, 30);
        this.interaction.controls.update();
      }
    });

    // Locate Workplace Facility Button
    const btnLocateFacility = document.getElementById("btn-locate-facility");
    if (btnLocateFacility) {
      btnLocateFacility.addEventListener("click", () => {
        const bldgId = btnLocateFacility.getAttribute("data-bldg-id");
        if (bldgId && this.interaction) {
          const bldg = this.buildingsList.find(b => b.id === bldgId);
          if (bldg) {
            this.showBuildingInspector(bldg);
            this.interaction.focusOnPosition(bldg.position, 35);
          }
        }
      });
    }

    // Modal Close Listeners
    const modalBackdrop = document.getElementById("info-modal-backdrop");
    const modalCloseBtn = document.getElementById("modal-close-btn");
    if (modalCloseBtn) modalCloseBtn.addEventListener("click", () => this.closeModal());
    if (modalBackdrop) {
      modalBackdrop.addEventListener("click", (e) => {
        if (e.target === modalBackdrop) this.closeModal();
      });
    }

    // Step Simulation Tick Button
    const btnTick = document.getElementById("btn-trigger-tick");
    if (btnTick) {
      btnTick.addEventListener("click", async () => {
        btnTick.style.transform = "scale(0.9)";
        setTimeout(() => { btnTick.style.transform = "scale(1)"; }, 150);
        try {
          const res = await fetch("api/tick", { method: "POST" });
          if (res.ok) {
            const data = await res.json();
            const ticker = document.getElementById("ticker-text");
            if (ticker) ticker.textContent = `⚡ Simulation Tick ${data.tick} processed! (Pop: ${data.population})`;
            if (window.app) window.app.fetchWorldState(true);
          } else {
            throw new Error();
          }
        } catch {
          // Client simulation fallback (e.g. GitHub Pages)
          if (window.app && window.app.currentState) {
            window.app.currentState.tick = (window.app.currentState.tick || 0) + 1;
            const ticker = document.getElementById("ticker-text");
            if (ticker) ticker.textContent = `⚡ Client simulation advanced to Tick ${window.app.currentState.tick}.`;
            window.app.applyWorldState(window.app.currentState, true);
          }
        }
      });
    }

    // Help Dialog
    document.getElementById("btn-help").addEventListener("click", () => {
      this.showModal("🏛️ Sovereign Tech Town Guide & Controls", `
        <p>A sovereign AI country running 24/7 inside GitHub with <strong>320 autonomous citizens</strong> across 14 national sectors.</p>
        
        <h4>🎮 Interactive Navigation & Hotkeys</h4>
        <ul>
          <li><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or <kbd>Arrow Keys</kbd>: Smooth 3D camera pan</li>
          <li><kbd>Q</kbd> / <kbd>E</kbd>: Fly camera elevation Up / Down</li>
          <li><kbd>1</kbd> / <kbd>2</kbd> / <kbd>3</kbd>: Isometric, Overview, and Street View presets</li>
          <li><kbd>Space</kbd>: Step simulation (+1 Tick)</li>
          <li><kbd>I</kbd>: Toggle 3D Interior X-Ray cutaway view</li>
          <li><kbd>F</kbd>: Follow currently selected citizen</li>
          <li><kbd>L</kbd>: Toggle citizen nameplates</li>
          <li><kbd>N</kbd>: Toggle Day / Night circadian schedule</li>
          <li><kbd>/</kbd>: Focus citizen & facility search bar</li>
          <li><kbd>D</kbd>: Open Research Data & Documents Explorer</li>
          <li><kbd>Esc</kbd>: Close inspector drawers and modals</li>
        </ul>

        <h4>👑 Operator Level 5 Directives</h4>
        <ul>
          <li>Click any citizen, building, or vehicle to inspect live status, shift, inner thoughts, and blueprints.</li>
          <li>Transmit inquiries or direct action orders: <em>Build facility, Craft vehicle, Pave road, Commit code, Walk to district, Recharge energy</em>.</li>
        </ul>
      `);
    });

    // Operator Clearance Badge Details Modal
    const opBadge = document.getElementById("operator-badge-hud");
    if (opBadge) {
      opBadge.style.cursor = "pointer";
      opBadge.addEventListener("click", () => {
        this.showModal("👑 Operator Level 5 Clearance Authenticated", `
          <p>Confidential Operator clearance telemetry decrypted and active.</p>
          <h4>Security Clearance Matrix</h4>
          <ul>
            <li><strong>Clearance Level:</strong> Level 5 (Highest Sovereign Authority)</li>
            <li><strong>Authority:</strong> Sole interaction and directive rights over all 320+ citizens.</li>
            <li><strong>Bi-Directional Comms:</strong> Select any citizen in 3D to query thoughts, review private logs, or command tasks.</li>
            <li><strong>Workforce Detection:</strong> Autonomous job requisitions and generational citizen births automatically reported.</li>
            <li><strong>External Access:</strong> Blocked (Restricted strictly to authenticated operator).</li>
          </ul>
        `);
      });
    }

    // Operator Directive Transmission & Quick Order Chips
    const sendDirectiveBtn = document.getElementById("btn-send-directive");
    const directiveInput = document.getElementById("operator-directive-input");
    if (sendDirectiveBtn && directiveInput) {
      const transmit = () => {
        const text = directiveInput.value.trim();
        if (!text || !this.currentSelectedAgent) return;
        directiveInput.value = "";
        this.executeOperatorDirective(this.currentSelectedAgent, text);
      };
      sendDirectiveBtn.addEventListener("click", transmit);
      directiveInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          transmit();
        }
      });
    }

    document.querySelectorAll(".quick-order-chip").forEach(chip => {
      chip.addEventListener("click", () => {
        const directive = chip.getAttribute("data-directive");
        if (directive && this.currentSelectedAgent) {
          this.executeOperatorDirective(this.currentSelectedAgent, directive);
        }
      });
    });
  }

  _setActiveToolBtn(btn) {
    document.querySelectorAll("#toolbar-hud .tool-btn").forEach(b => {
      if (b.id.startsWith("cam-")) b.classList.remove("active");
    });
    btn.classList.add("active");
  }

  updateFollowButton(isFollowing) {
    const btn = document.getElementById("btn-follow-active");
    const toolbarBtn = document.getElementById("btn-follow-toggle");
    if (isFollowing) {
      btn.innerHTML = `<i class="fa-solid fa-stop"></i> Stop Following`;
      btn.style.borderColor = "var(--rose-neon)";
      btn.style.color = "var(--rose-neon)";
      toolbarBtn.classList.add("active");
    } else {
      btn.innerHTML = `<i class="fa-solid fa-person-running"></i> Follow Live`;
      btn.style.borderColor = "var(--cyan-neon)";
      btn.style.color = "var(--cyan-neon)";
      toolbarBtn.classList.remove("active");
    }
  }

  updateHUD(state) {
    document.getElementById("stat-pop").textContent = state.population || state.agents.length;
    document.getElementById("stat-corps").textContent = state.companies ? state.companies.length : 0;
    document.getElementById("stat-bldg").textContent = state.buildings.length;
    document.getElementById("stat-roads").textContent = state.roads.length;
    document.getElementById("stat-vehs").textContent = state.vehicles.length;
    document.getElementById("stat-tick").textContent = state.tick;

    // Circadian Clock Metric
    const statCircadian = document.getElementById("stat-circadian");
    const statCircadianLabel = document.getElementById("stat-circadian-label");
    if (statCircadian && state.circadian_hour !== undefined) {
      const hour = state.circadian_hour;
      const hourStr = `${hour < 10 ? '0' : ''}${hour}:00`;
      const isDay = (state.circadian_cycle === "DAY") || (hour >= 7 && hour < 21);
      const icon = isDay ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
      statCircadian.style.color = isDay ? "#facc15" : "#818cf8";
      statCircadian.innerHTML = `${icon} ${hourStr}`;
      if (statCircadianLabel) {
        statCircadianLabel.textContent = isDay ? "DAY (Work Shift)" : "NIGHT (Rest & REM)";
      }
    }

    if (state.recent_events && state.recent_events.length > 0) {
      const latest = state.recent_events[state.recent_events.length - 1];
      document.getElementById("ticker-text").textContent = `[Tick ${latest.tick}] ${latest.message}`;
    }

    this.agentsList = state.agents;
    this.companiesList = state.companies || [];
    this.buildingsList = state.buildings || [];
    this.populateSearchResults(this.agentsList.slice(0, 30));
  }

  populateSearchResults(agents) {
    const container = document.getElementById("search-results-list");
    container.innerHTML = "";

    agents.forEach(agent => {
      const item = document.createElement("div");
      item.className = "agent-result-item";
      const compLabel = agent.company_name ? `<div style="font-size: 10px; color: #f472b6;">🏢 ${agent.company_name}</div>` : '';
      item.innerHTML = `
        <div>
          <div class="name" style="color: ${agent.color}">${agent.name}</div>
          <div class="role" style="color: #cbd5e1; font-size: 11px;">${agent.career_title || agent.role}</div>
          ${compLabel}
        </div>
        <div style="font-size: 11px; font-family: var(--font-mono); color: var(--cyan-neon); font-weight: bold;">Lv.${agent.level}</div>
      `;

      item.addEventListener("click", () => {
        document.getElementById("search-hud")?.classList.remove("mobile-open");
        if (this.interaction) {
          this.interaction.handleSelection(agent, 'agent');
        }
      });

      container.appendChild(item);
    });
  }

  populateCompanyResults(companies) {
    const container = document.getElementById("search-results-list");
    container.innerHTML = "";

    companies.forEach(comp => {
      const item = document.createElement("div");
      item.className = "agent-result-item";
      item.innerHTML = `
        <div>
          <div class="name" style="color: ${comp.color}; font-weight: bold;">🏢 ${comp.name}</div>
          <div class="role" style="color: #cbd5e1;">${comp.sector}</div>
          <div style="font-size: 10px; color: var(--text-secondary);">Founder: ${comp.founder_name} | ${comp.employees.length} agents</div>
        </div>
        <div style="font-size: 11px; font-family: var(--font-mono); color: var(--cyan-neon);">${Math.round(comp.valuation_tokens / 1000)}k 💎</div>
      `;

      item.addEventListener("click", () => {
        document.getElementById("search-hud")?.classList.remove("mobile-open");
        // Find company HQ building
        const hq = this.buildingsList.find(b => b.id === comp.headquarters_id || b.name.includes(comp.name));
        if (hq && this.interaction) {
          this.interaction.handleSelection(hq, 'building');
        } else if (this.interaction) {
          // Focus on founder
          const founder = this.agentsList.find(a => a.id === comp.founder_id);
          if (founder) this.interaction.handleSelection(founder, 'agent');
        }
      });

      container.appendChild(item);
    });
  }

  filterAgents(query) {
    const q = query.toLowerCase().trim();
    if (!q) {
      this.populateSearchResults(this.agentsList.slice(0, 30));
      return;
    }
    const matched = this.agentsList.filter(a => 
      a.name.toLowerCase().includes(q) || 
      a.role.toLowerCase().includes(q) ||
      (a.company_name && a.company_name.toLowerCase().includes(q))
    );
    this.populateSearchResults(matched);
  }

  filterByDistrict(district) {
    if (district === 'all') {
      this.populateSearchResults(this.agentsList.slice(0, 30));
      return;
    }
    if (district === 'companies') {
      this.populateCompanyResults(this.companiesList);
      return;
    }
    const matched = this.agentsList.filter(a => 
      a.category === district || 
      a.role.toLowerCase().includes(district.toLowerCase()) ||
      a.action.includes(district) || 
      a.desire.includes(district)
    );
    this.populateSearchResults(matched.length > 0 ? matched : this.agentsList.slice(0, 30));
  }

  showAgentInspector(agent) {
    this.currentSelectedAgent = agent;
    this.drawer.classList.add("open");

    // Operator Clearance Header
    const clearanceLabel = document.getElementById("insp-clearance-label");
    if (clearanceLabel) {
      clearanceLabel.textContent = `CONFIDENTIAL CITIZEN DOSSIER // OPERATOR CLEARANCE LEVEL 5 // ${agent.security_clearance || 'LEVEL 4'}`;
    }

    // Avatar and Profile
    document.getElementById("insp-name").textContent = agent.name;
    const title = agent.career_title || `${agent.role} (Lv. ${agent.level})`;
    document.getElementById("insp-role").textContent = title;
    document.getElementById("insp-role").style.color = agent.color;

    // Specialization Pill
    const specPill = document.getElementById("insp-specialization-pill");
    if (specPill) {
      specPill.style.display = "inline-flex";
      document.getElementById("insp-spec-text").textContent = agent.specialization || agent.category;
    }

    // Toggle Panels for Agent View
    const growthCard = document.getElementById("insp-growth-wrapper");
    if (growthCard) growthCard.style.display = "flex";
    const skillsSection = document.getElementById("insp-skills-section");
    if (skillsSection) skillsSection.style.display = "flex";
    const toolsSection = document.getElementById("insp-tools-section");
    if (toolsSection) toolsSection.style.display = "flex";

    const bldgSpecs = document.getElementById("insp-building-specs");
    if (bldgSpecs) bldgSpecs.style.display = "none";
    const deptsSection = document.getElementById("insp-departments-section");
    if (deptsSection) deptsSection.style.display = "none";
    const tenantsSection = document.getElementById("insp-tenants-section");
    if (tenantsSection) tenantsSection.style.display = "none";

    // Assigned Facility / Workplace Card
    const wpCard = document.getElementById("insp-workplace-card");
    const wpVal = document.getElementById("insp-workplace-val");
    const btnLocateFacility = document.getElementById("btn-locate-facility");
    if (wpCard && agent.workplace_name) {
      wpCard.style.display = "flex";
      wpVal.textContent = agent.workplace_name;
      if (btnLocateFacility) {
        btnLocateFacility.setAttribute("data-bldg-id", agent.workplace_id || "");
      }
    } else if (wpCard) {
      wpCard.style.display = "none";
    }

    // XP & Career Progression
    const careerTitleEl = document.getElementById("insp-career-title");
    if (careerTitleEl) careerTitleEl.textContent = agent.career_title || agent.role;
    const curXP = agent.experience || 0;
    const nextXP = agent.xp_to_next_level || (agent.level ** 2 * 100);
    const prevXP = (agent.level - 1) ** 2 * 100;
    const progressPct = Math.min(100, Math.max(5, Math.round(((curXP - prevXP) / Math.max(1, (nextXP - prevXP))) * 100)));
    
    document.getElementById("insp-xp-current").textContent = curXP;
    document.getElementById("insp-xp-next").textContent = nextXP;
    document.getElementById("insp-xp-fill").style.width = `${progressPct}%`;
    
    const genText = agent.generation ? `Gen ${agent.generation} Citizen` : "Gen 1 Pioneer";
    document.getElementById("insp-generation").innerHTML = `<i class="fa-solid fa-dna"></i> ${genText}`;
    const mentorText = agent.mentor_name ? `Mentor: ${agent.mentor_name}` : "Self-Taught / Founder";
    document.getElementById("insp-mentor-label").innerHTML = `<i class="fa-solid fa-user-graduate"></i> ${mentorText}`;

    // Mastered Skills Chips
    const skillsContainer = document.getElementById("insp-skills-chips");
    if (skillsContainer) {
      skillsContainer.innerHTML = "";
      const skills = (agent.skills && agent.skills.length > 0) ? agent.skills : ["Foundational Innovation", "Continuous Learning"];
      skills.forEach(skill => {
        const chip = document.createElement("span");
        chip.className = "skill-chip";
        chip.textContent = skill;
        skillsContainer.appendChild(chip);
      });
    }

    // Equipped Tools & Gear Chips
    const toolsContainer = document.getElementById("insp-tools-chips");
    if (toolsContainer) {
      toolsContainer.innerHTML = "";
      const tools = (agent.tools_equipped && agent.tools_equipped.length > 0) ? agent.tools_equipped : ["Neural Terminal", "Precision Diagnostics Scope"];
      tools.forEach(tool => {
        const chip = document.createElement("span");
        chip.className = "skill-chip";
        chip.style.borderColor = "rgba(245, 158, 11, 0.4)";
        chip.style.color = "#fbbf24";
        chip.style.background = "rgba(245, 158, 11, 0.12)";
        chip.innerHTML = `<i class="fa-solid fa-microchip" style="font-size: 9px; margin-right: 4px;"></i>${tool}`;
        toolsContainer.appendChild(chip);
      });
    }

    // Circadian Sleep & Dream vs Daytime Work Mode
    const dreamCard = document.getElementById("insp-dream-card");
    const workModeCard = document.getElementById("insp-work-mode-card");
    const isSleeping = (agent.schedule_state === "SLEEPING") || (agent.work_mode === "SLEEPING") || (window.app && window.app.isNightMode);

    if (isSleeping) {
      if (dreamCard) dreamCard.style.display = "block";
      if (workModeCard) workModeCard.style.display = "none";

      const bedLabel = document.getElementById("insp-dream-bed");
      if (bedLabel) {
        const bedNum = (agent.bed_slot !== undefined) ? agent.bed_slot + 1 : 1;
        const homeName = agent.home_building_name || "Township Residential";
        bedLabel.innerHTML = `<i class="fa-solid fa-bed"></i> Pod #${bedNum} (${homeName})`;
      }

      const dream = agent.current_dream || {
        title: "Compiling the Zero-Entropy Quantum Core",
        visual_scene: "Floating weightlessly inside an azure tesseract, watching endless strands of crystalline compiler instructions weave themselves into self-healing, zero-latency microkernels.",
        mood: "Lucid & Transcendent",
        subconscious_insight: "Implement lock-free atomic ring buffers for inter-district pub/sub message queues."
      };

      const dreamTitle = document.getElementById("insp-dream-title");
      if (dreamTitle) dreamTitle.textContent = dream.title || "Lucid REM Synthesis";

      const dreamScene = document.getElementById("insp-dream-scene");
      if (dreamScene) dreamScene.textContent = `"${dream.visual_scene || dream.description || 'Deep dream state in progress...'}"`;

      const dreamMood = document.getElementById("insp-dream-mood");
      if (dreamMood) dreamMood.textContent = dream.mood || "Transcendent";

      const dreamRecharge = document.getElementById("insp-dream-recharge");
      if (dreamRecharge) dreamRecharge.textContent = `+20% Energy/Cycle (${agent.energy}% charged)`;

      const dreamInsight = document.getElementById("insp-dream-insight");
      if (dreamInsight) dreamInsight.textContent = `"${dream.subconscious_insight || dream.insight || 'Algorithmic breakthrough synchronizing into persistent storage.'}"`;

      document.getElementById("insp-action").textContent = `Resting in Pod #${(agent.bed_slot || 0) + 1} at ${agent.home_building_name || 'Town Residence'}`;
    } else {
      if (dreamCard) dreamCard.style.display = "none";
      if (workModeCard) workModeCard.style.display = "block";

      const deskLabel = document.getElementById("insp-wm-desk");
      if (deskLabel) {
        const deskNum = (agent.desk_slot !== undefined) ? agent.desk_slot + 1 : 1;
        const wpName = agent.workplace_name || "Office Mainframe";
        deskLabel.innerHTML = `<i class="fa-solid fa-desktop"></i> Workstation #${deskNum} (${wpName})`;
      }

      const modeTitle = document.getElementById("insp-wm-mode-title");
      const modeDesc = document.getElementById("insp-wm-desc");

      const mode = agent.work_mode || "PC_TYPING";
      if (mode === "PAPER_WRITING") {
        if (modeTitle) modeTitle.innerHTML = `<i class="fa-solid fa-file-signature" style="color: #f59e0b;"></i> Paper & Blueprint Drafting Table`;
        if (modeDesc) modeDesc.textContent = "Drafting architectural schematics, civic charters, and physical blueprints with precision stylus and paper documents.";
      } else if (mode === "MEETING") {
        if (modeTitle) modeTitle.innerHTML = `<i class="fa-solid fa-users" style="color: #a855f7;"></i> Conference Table Discussion`;
        if (modeDesc) modeDesc.textContent = "Collaborating with colleagues in real-time strategic alignment, civic planning, and executive symposium.";
      } else if (mode === "RESEARCHING") {
        if (modeTitle) modeTitle.innerHTML = `<i class="fa-solid fa-flask" style="color: #10b981;"></i> Research & Diagnostics Bench`;
        if (modeDesc) modeDesc.textContent = "Running chemical simulations, diagnostic testing, and empirical verification on specialized lab equipment.";
      } else {
        if (modeTitle) modeTitle.innerHTML = `<i class="fa-solid fa-keyboard" style="color: var(--cyan-neon);"></i> PC Workstation (Dual-Monitor Development)`;
        if (modeDesc) modeDesc.textContent = "Actively typing code & systems models on dual glowing LED monitors at assigned facility workstation.";
      }

      document.getElementById("insp-action").textContent = agent.action;
    }

    if (this.townRenderer) {
      const targetBldg = isSleeping ? agent.home_building_id : agent.workplace_id;
      if (targetBldg) {
        this.townRenderer.focusBuildingInterior(targetBldg);
      }
    }

    document.getElementById("insp-thought").textContent = `"${agent.thoughts}"`;
    document.getElementById("insp-desire").textContent = agent.desire;
    document.getElementById("insp-coords").textContent = `[${agent.position[0]}, ${agent.position[2]}]`;
    document.getElementById("insp-energy").textContent = `${agent.energy}%`;
    document.getElementById("insp-id").textContent = `${agent.id} (${agent.category})`;

    // Operator Telemetry Fields
    const shiftEl = document.getElementById("insp-shift");
    if (shiftEl) shiftEl.textContent = agent.shift || "Morning Shift (08:00 - 16:00)";
    const salaryEl = document.getElementById("insp-salary");
    if (salaryEl) salaryEl.textContent = `${(agent.salary_tokens || 12500).toLocaleString()} Tokens / cycle`;
    const clearanceEl = document.getElementById("insp-clearance");
    if (clearanceEl) clearanceEl.textContent = agent.security_clearance || "Level 4 - Controlled";
    const contribsEl = document.getElementById("insp-contributions");
    if (contribsEl) contribsEl.textContent = `${agent.total_contributions || 1} Commits / Blueprints`;
    document.getElementById("insp-collabs").textContent = agent.collaborators && agent.collaborators.length > 0 ? agent.collaborators.join(", ") : "Independent";

    // Company Banner
    const compWrapper = document.getElementById("insp-company-wrapper");
    if (agent.company_name) {
      compWrapper.style.display = "block";
      document.getElementById("insp-company-text").textContent = `Enterprise: ${agent.company_name}`;
    } else {
      compWrapper.style.display = "none";
    }

    // Creations chips
    const creationsBox = document.getElementById("insp-creations");
    creationsBox.innerHTML = "";
    if (agent.creations && agent.creations.length > 0) {
      agent.creations.forEach(c => {
        const chip = document.createElement("span");
        chip.className = "creation-chip";
        chip.textContent = c.name || c.file || c.type;
        creationsBox.appendChild(chip);
      });
    } else {
      creationsBox.innerHTML = "<span style='font-size: 12px; color: var(--text-secondary);'>Surveying and designing starter projects...</span>";
    }

    // Operator Comms Terminal (Clearance Level 5 Link)
    const opConsole = document.getElementById("insp-operator-console");
    if (opConsole) {
      opConsole.style.display = "block";
      const opAgentName = document.getElementById("insp-op-agent-name");
      if (opAgentName) opAgentName.textContent = agent.name;
      this._renderDialogueHistory(agent.id);
    }
  }

  showBuildingInspector(bldg) {
    this.drawer.classList.add("open");

    // Hide Operator Comms Console for Facilities
    const opConsole = document.getElementById("insp-operator-console");
    if (opConsole) opConsole.style.display = "none";

    // Operator Clearance Header
    const clearanceLabel = document.getElementById("insp-clearance-label");
    if (clearanceLabel) {
      clearanceLabel.textContent = `CONFIDENTIAL FACILITY AUDIT // OPERATOR CLEARANCE LEVEL 5 // ${bldg.security_level || 'LEVEL 3'}`;
    }

    // Name & Title
    document.getElementById("insp-name").textContent = bldg.name;
    document.getElementById("insp-role").textContent = `${bldg.type} in ${bldg.district}`;
    document.getElementById("insp-role").style.color = bldg.color;

    // Specialization Pill
    const specPill = document.getElementById("insp-specialization-pill");
    if (specPill) {
      specPill.style.display = "inline-flex";
      document.getElementById("insp-spec-text").textContent = `${bldg.district} Sector`;
    }

    // Toggle Panels for Building View
    const dreamCard = document.getElementById("insp-dream-card");
    if (dreamCard) dreamCard.style.display = "none";
    const workModeCard = document.getElementById("insp-work-mode-card");
    if (workModeCard) workModeCard.style.display = "none";

    const growthCard = document.getElementById("insp-growth-wrapper");
    if (growthCard) growthCard.style.display = "none";
    const skillsSection = document.getElementById("insp-skills-section");
    if (skillsSection) skillsSection.style.display = "none";
    const toolsSection = document.getElementById("insp-tools-section");
    if (toolsSection) toolsSection.style.display = "none";
    const wpCard = document.getElementById("insp-workplace-card");
    if (wpCard) wpCard.style.display = "none";

    if (this.townRenderer) {
      this.townRenderer.focusBuildingInterior(bldg.id);
    }

    const bldgSpecs = document.getElementById("insp-building-specs");
    if (bldgSpecs) bldgSpecs.style.display = "block";
    const deptsSection = document.getElementById("insp-departments-section");
    if (deptsSection) deptsSection.style.display = "block";
    const tenantsSection = document.getElementById("insp-tenants-section");
    if (tenantsSection) tenantsSection.style.display = "block";

    // Building Specs
    const floors = bldg.floors || Math.max(2, Math.round(bldg.size[1] / 4));
    const capacity = bldg.capacity || (floors * 4);
    const occupants = bldg.occupants || [];
    const occupancyPct = Math.min(100, Math.round((occupants.length / Math.max(1, capacity)) * 100));

    document.getElementById("insp-bldg-floors").textContent = `${floors} Floors (${bldg.size[1]}m)`;
    document.getElementById("insp-bldg-cap").textContent = `${occupants.length} / ${capacity}`;
    document.getElementById("insp-bldg-power").textContent = `${bldg.power_consumption_mw || 3.5} MW`;
    document.getElementById("insp-bldg-sec").textContent = bldg.security_level || "Level 3";
    document.getElementById("insp-occupancy-pct").textContent = `${occupancyPct}%`;
    document.getElementById("insp-occupancy-fill").style.width = `${occupancyPct}%`;

    // Departments & Amenities Chips
    const deptsContainer = document.getElementById("insp-departments-chips");
    if (deptsContainer) {
      deptsContainer.innerHTML = "";
      const depts = bldg.departments || ["Operations Core", "Research Wing"];
      depts.forEach(dept => {
        const chip = document.createElement("span");
        chip.className = "skill-chip";
        chip.style.borderColor = "rgba(168, 85, 247, 0.4)";
        chip.style.color = "#d8b4fe";
        chip.style.background = "rgba(168, 85, 247, 0.12)";
        chip.innerHTML = `<i class="fa-solid fa-sitemap" style="font-size: 9px; margin-right: 4px;"></i>${dept}`;
        deptsContainer.appendChild(chip);
      });
      const amenities = bldg.amenities || [];
      amenities.forEach(amenity => {
        const chip = document.createElement("span");
        chip.className = "skill-chip";
        chip.style.borderColor = "rgba(0, 240, 255, 0.35)";
        chip.style.color = "var(--cyan-neon)";
        chip.style.background = "rgba(0, 240, 255, 0.1)";
        chip.innerHTML = `<i class="fa-solid fa-sparkles" style="font-size: 9px; margin-right: 4px;"></i>${amenity}`;
        deptsContainer.appendChild(chip);
      });
    }

    // Interactive Staff & Resident Roster
    const tenantsCountEl = document.getElementById("insp-tenants-count");
    if (tenantsCountEl) tenantsCountEl.textContent = occupants.length;
    const tenantsContainer = document.getElementById("insp-tenants-list");
    if (tenantsContainer) {
      tenantsContainer.innerHTML = "";
      if (occupants.length > 0) {
        occupants.forEach(occName => {
          const occAgent = this.agentsList.find(a => a.name === occName);
          const item = document.createElement("div");
          item.className = "tenant-item";
          const dotColor = occAgent ? occAgent.color : "var(--cyan-neon)";
          const occRole = occAgent ? occAgent.role : "Citizen Specialist";
          const occSpec = occAgent && occAgent.specialization ? ` • ${occAgent.specialization}` : "";
          
          item.innerHTML = `
            <div class="tenant-item-left">
              <span class="tenant-dot" style="background-color: ${dotColor}; box-shadow: 0 0 6px ${dotColor};"></span>
              <div>
                <div class="tenant-name">${occName}</div>
                <div class="tenant-role">${occRole}${occSpec}</div>
              </div>
            </div>
            <i class="fa-solid fa-chevron-right tenant-arrow"></i>
          `;

          item.addEventListener("click", () => {
            if (occAgent && this.interaction) {
              this.interaction.handleSelection(occAgent, "agent");
            }
          });
          tenantsContainer.appendChild(item);
        });
      } else {
        tenantsContainer.innerHTML = `<div style="font-size: 12px; color: var(--text-secondary); padding: 8px;">No citizens currently stationed. Space available for allocation.</div>`;
      }
    }

    document.getElementById("insp-action").textContent = `Purpose: ${bldg.purpose}`;
    document.getElementById("insp-thought").textContent = `"Built by ${bldg.builder_name} (${bldg.builder_id}). Grid Footprint: ${bldg.size[0]}m x ${bldg.size[1]}m x ${bldg.size[2]}m"`;
    document.getElementById("insp-desire").textContent = `Continuous 24/7 civic operations in ${bldg.district}.`;
    document.getElementById("insp-coords").textContent = `[${bldg.position[0]}, ${bldg.position[2]}]`;
    document.getElementById("insp-energy").textContent = "100% (Substation Linked)";
    document.getElementById("insp-id").textContent = `${bldg.id} (${bldg.type})`;

    // Building Telemetry Fields
    const shiftEl = document.getElementById("insp-shift");
    if (shiftEl) shiftEl.textContent = `${bldg.maintenance_status || 'Optimal'} (24/7 Grid)`;
    const salaryEl = document.getElementById("insp-salary");
    if (salaryEl) salaryEl.textContent = "N/A (Civic Facility)";
    const clearanceEl = document.getElementById("insp-clearance");
    if (clearanceEl) clearanceEl.textContent = bldg.security_level || "Level 3 - Monitored";
    const contribsEl = document.getElementById("insp-contributions");
    if (contribsEl) contribsEl.textContent = `${(bldg.active_projects || []).length} Hosted Projects`;
    document.getElementById("insp-collabs").textContent = bldg.builder_name;

    const compWrapper = document.getElementById("insp-company-wrapper");
    if (bldg.company_name) {
      compWrapper.style.display = "block";
      document.getElementById("insp-company-text").textContent = `🏢 Global Headquarters: ${bldg.company_name}`;
    } else {
      compWrapper.style.display = "none";
    }

    const creationsBox = document.getElementById("insp-creations");
    creationsBox.innerHTML = `<span class="creation-chip"><i class="fa-solid fa-file-code"></i> buildings/${bldg.id}.json</span>`;
    if (bldg.active_projects && bldg.active_projects.length > 0) {
      bldg.active_projects.forEach(p => {
        const chip = document.createElement("span");
        chip.className = "creation-chip";
        chip.innerHTML = `<i class="fa-solid fa-code"></i> projects/${p}`;
        creationsBox.appendChild(chip);
      });
    }
  }

  showVehicleInspector(veh) {
    this.drawer.classList.add("open");

    // Operator Clearance Header
    const clearanceLabel = document.getElementById("insp-clearance-label");
    if (clearanceLabel) {
      clearanceLabel.textContent = `CONFIDENTIAL VEHICLE TELEMETRY // OPERATOR CLEARANCE LEVEL 5`;
    }

    // Hide Dream & Work Mode cards
    const dreamCard = document.getElementById("insp-dream-card");
    if (dreamCard) dreamCard.style.display = "none";
    const workModeCard = document.getElementById("insp-work-mode-card");
    if (workModeCard) workModeCard.style.display = "none";

    const growthCard = document.getElementById("insp-growth-wrapper");
    if (growthCard) growthCard.style.display = "none";
    const skillsSection = document.getElementById("insp-skills-section");
    if (skillsSection) skillsSection.style.display = "none";
    const toolsSection = document.getElementById("insp-tools-section");
    if (toolsSection) toolsSection.style.display = "none";
    const wpCard = document.getElementById("insp-workplace-card");
    if (wpCard) wpCard.style.display = "none";
    const bldgSpecs = document.getElementById("insp-building-specs");
    if (bldgSpecs) bldgSpecs.style.display = "none";
    const deptsSection = document.getElementById("insp-departments-section");
    if (deptsSection) deptsSection.style.display = "none";
    const tenantsSection = document.getElementById("insp-tenants-section");
    if (tenantsSection) tenantsSection.style.display = "none";
    const opConsole = document.getElementById("insp-operator-console");
    if (opConsole) opConsole.style.display = "none";

    document.getElementById("insp-name").textContent = veh.name;
    document.getElementById("insp-role").textContent = `${veh.type} | Speed: ${veh.speed}x`;
    document.getElementById("insp-role").style.color = veh.color;

    const specPill = document.getElementById("insp-specialization-pill");
    if (specPill) {
      specPill.style.display = "inline-flex";
      document.getElementById("insp-spec-text").textContent = "Autonomous Mobility";
    }

    document.getElementById("insp-action").textContent = `Cruising transit network towards destination.`;
    document.getElementById("insp-thought").textContent = `"Driver / Autopilot: ${veh.driver_name || 'Autonomous City AI'}. Built by: ${veh.builder_name}."`;
    document.getElementById("insp-desire").textContent = `Autonomous zero-emission transport across town.`;
    document.getElementById("insp-coords").textContent = `[${veh.position[0]}, ${veh.position[2]}]`;
    document.getElementById("insp-energy").textContent = "Induction Charged";
    document.getElementById("insp-id").textContent = `${veh.id} (Autonomous Vehicle)`;

    const shiftEl = document.getElementById("insp-shift");
    if (shiftEl) shiftEl.textContent = "Autonomous 24/7 Transit";
    const salaryEl = document.getElementById("insp-salary");
    if (salaryEl) salaryEl.textContent = "N/A (Autonomous Unit)";
    const clearanceEl = document.getElementById("insp-clearance");
    if (clearanceEl) clearanceEl.textContent = "Level 3 - Monitored Transit";
    const contribsEl = document.getElementById("insp-contributions");
    if (contribsEl) contribsEl.textContent = "Transit Routing Service";
    document.getElementById("insp-collabs").textContent = veh.driver_name || "Autonomous AI";

    document.getElementById("insp-company-wrapper").style.display = "none";

    const creationsBox = document.getElementById("insp-creations");
    creationsBox.innerHTML = `<span class="creation-chip">Vehicle ID: ${veh.id}</span>`;
  }

  closeInspector() {
    this.drawer.classList.remove("open");
    if (this.agentManager) {
      this.agentManager.selectAgent(null);
    }
    if (this.interaction) {
      this.interaction.stopFollowing();
    }
    if (this.townRenderer && !this.townRenderer.isInteriorMode) {
      this.townRenderer.focusBuildingInterior(null);
    }
  }

  _renderDialogueHistory(agentId) {
    const historyContainer = document.getElementById("operator-dialogue-history");
    if (!historyContainer) return;

    if (!this.agentDialogues.has(agentId)) {
      const agent = this.agentsList.find(a => a.id === agentId);
      const roleName = agent ? (agent.career_title || agent.role) : "Specialist";
      const agentName = agent ? agent.name : "Citizen";
      const welcomeMsg = {
        sender: `${agentName} (${roleName})`,
        text: `Operator, Clearance Level 5 authenticated. I am standing by for inquiries, technical analysis, or priority task orders.`,
        type: "agent",
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      this.agentDialogues.set(agentId, [welcomeMsg]);
    }

    const messages = this.agentDialogues.get(agentId) || [];
    historyContainer.innerHTML = "";
    messages.forEach(msg => {
      const bubble = document.createElement("div");
      bubble.className = `dialogue-msg ${msg.type}`;
      bubble.innerHTML = `
        <div class="dialogue-author-row">
          <span class="dialogue-author">${msg.sender}</span>
          <span class="dialogue-timestamp">${msg.time}</span>
        </div>
        <div class="dialogue-text">${msg.text}</div>
      `;
      historyContainer.appendChild(bubble);
    });
    historyContainer.scrollTop = historyContainer.scrollHeight;
  }

  _addDialogueMessage(agentId, sender, text, type) {
    if (!this.agentDialogues.has(agentId)) {
      this.agentDialogues.set(agentId, []);
    }
    const msg = {
      sender,
      text,
      type,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    this.agentDialogues.get(agentId).push(msg);
    this._renderDialogueHistory(agentId);
  }

  executeOperatorDirective(agent, directiveText) {
    if (!agent || !directiveText) return;

    // Sync directive to backend simulation engine if running locally
    fetch("api/command", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agent_id: agent.id, command: directiveText })
    }).catch(() => {});

    // 1. Record Operator message in thread
    this._addDialogueMessage(agent.id, "OPERATOR (Clearance Level 5)", directiveText, "operator");

    const cmdLower = directiveText.toLowerCase().trim();
    let reply = "";
    let actionType = "dialogue";

    const anyWord = (text, words) => words.some(w => text.includes(w));
    const isQuestion = cmdLower.endsWith("?") || 
      anyWord(cmdLower, ["what", "how", "who", "where", "why", "status", "tell", "explain", "report", "thoughts", "thinking", "tools", "salary", "stipend", "energy", "shift", "friend", "collaborator", "mentor", "skill", "opinion", "dream", "nightmare"]);

    if (isQuestion && !anyWord(cmdLower, ["build", "construct", "craft", "pave", "create", "make", "found", "incorporate", "code", "mentor", "walk", "move", "go to", "recharge", "sleep", "wake up", "wake", "alarm"])) {
      actionType = "dialogue";
      if (anyWord(cmdLower, ["dream", "dreaming", "nightmare", "vision", "subconscious", "sleep thought"])) {
        if (agent.schedule_state === "SLEEPING" || agent.current_dream) {
          const dream = agent.current_dream || {
            title: "Zero-Entropy Matrix Synthesis",
            visual_scene: "Floating within an azure tesseract viewing compiler pathways",
            mood: "Lucid & Focused",
            subconscious_insight: "Implement lock-free atomic queues"
          };
          reply = `Operator, current subconscious dream: "${dream.title}". Vision: "${dream.visual_scene}". Dream mood: ${dream.mood}. Breakthrough insight: "${dream.subconscious_insight}".`;
        } else {
          reply = `Operator, I am currently awake and on active shift at ${agent.workplace_name || 'workplace'}. Subconscious dream cycles activate during nocturnal rest hours in my residential pod.`;
        }
      } else if (anyWord(cmdLower, ["working", "status", "doing", "task", "activity", "live"])) {
        reply = `Operator, reporting live from [${agent.position[0].toFixed(1)}, ${agent.position[2].toFixed(1)}]. Currently: ${agent.action} at ${agent.workplace_name || 'Civic Matrix'}. Energy reserve is at ${agent.energy}%.`;
      } else if (anyWord(cmdLower, ["thought", "thinking", "mind", "desire", "ambition"])) {
        reply = `Operator, my inner cognition stream: "${agent.thoughts}" Active civic ambition: ${agent.desire}.`;
      } else if (anyWord(cmdLower, ["tool", "gear", "hardware", "equipped", "device"])) {
        const tools = (agent.tools_equipped && agent.tools_equipped.length > 0) ? agent.tools_equipped.join(", ") : "Neural Terminal, Diagnostics Scope";
        reply = `Operator, equipped with: ${tools}. Clearance: ${agent.security_clearance || 'Level 4 - Controlled'}.`;
      } else if (anyWord(cmdLower, ["salary", "token", "stipend", "pay", "comp"])) {
        reply = `Operator, my operational stipend is ${(agent.salary_tokens || 12500).toLocaleString()} Tokens/cycle with ${agent.total_contributions || 1} repository contributions.`;
      } else if (anyWord(cmdLower, ["who", "role", "specialization", "title", "job"])) {
        reply = `Operator, I am ${agent.name}, ${agent.career_title || agent.role} (Lv. ${agent.level}). Specialization: ${agent.specialization || agent.category}.`;
      } else if (anyWord(cmdLower, ["shift", "schedule", "hours"])) {
        reply = `Operator, assigned shift: ${agent.shift || 'Morning Shift (08:00 - 16:00)'} at ${agent.workplace_name || 'Town Core'}.`;
      } else if (anyWord(cmdLower, ["friend", "collaborator", "peer", "partner", "who do you work with"])) {
        const collabs = (agent.collaborators && agent.collaborators.length > 0) ? agent.collaborators.join(', ') : 'Independent specialist with cross-sector links';
        reply = `Operator, active collaborators: ${collabs}. Cross-department matrix links established.`;
      } else if (anyWord(cmdLower, ["skill", "ability", "competenc", "what can you do"])) {
        const skills = (agent.skills && agent.skills.length > 0) ? agent.skills.join(', ') : 'Foundational Urban Architecture';
        reply = `Operator, mastered competencies: ${skills}. Career Level: ${agent.level} (${agent.experience || 0} XP).`;
      } else if (anyWord(cmdLower, ["mentor", "teacher", "lineage", "generation"])) {
        reply = `Operator, citizen lineage: Generation ${agent.generation || 1}. Primary mentor: ${agent.mentor_name || 'Self-Taught Founding Pioneer'}.`;
      } else if (anyWord(cmdLower, ["energy", "tired", "battery", "health", "vitality"])) {
        reply = `Operator, current energy reserves at ${agent.energy}%. Vitality index is optimal for 24/7 civic operations.`;
      } else if (anyWord(cmdLower, ["where", "workplace", "facility", "station", "office"])) {
        reply = `Operator, stationed at ${agent.workplace_name || 'City Mainframe Core'} [Facility ID: ${agent.workplace_id || 'bldg-001'}]. Operating on the ${agent.shift || 'Morning Shift'}.`;
      } else if (anyWord(cmdLower, ["opinion", "future", "philosophy", "town", "think about", "joke"])) {
        reply = `Operator, our sovereign autonomous country inside GitHub is thriving. 320+ citizens across 120+ professions living and building 24/7 strictly under your clearance level 5 directives.`;
      } else {
        reply = `Operator, live link established. Position: [${agent.position[0].toFixed(1)}, ${agent.position[2].toFixed(1)}]. Current task: ${agent.action}. Standing by for next command.`;
      }
    } else {
      // Action Orders
      if (anyWord(cmdLower, ["wake up", "wake", "alarm", "get up", "arise"])) {
        actionType = "wake";
        agent.schedule_state = "WORKING";
        agent.energy = Math.max(85, agent.energy);
        agent.action = `Awakened by Operator directive; heading to workstation at ${agent.workplace_name || 'workplace'}`;
        if (this.agentManager) {
          const mesh = this.agentManager.agentMeshes.get(agent.id);
          if (mesh) {
            mesh.rotation.x = 0;
            mesh.position.y = 0;
            const dg = mesh.getObjectByName("dreamGroup");
            if (dg) dg.visible = false;
          }
        }
        reply = `Operator directive executed! REM sleep cycle suspended. Telemetry synchronized and reporting for duty at ${agent.workplace_name || 'workplace'}.`;
      } else if (anyWord(cmdLower, ["walk", "move", "go to", "head to", "visit", "travel", "navigate"])) {
        actionType = "movement";
        let targetX = 0, targetZ = 0, destName = "civic destination";
        if (cmdLower.includes("silicon")) {
          targetX = 12; targetZ = -14; destName = "Silicon Central";
        } else if (cmdLower.includes("science") || cmdLower.includes("quantum")) {
          targetX = -45; targetZ = -20; destName = "Quantum Science Quad";
        } else if (cmdLower.includes("living") || cmdLower.includes("resident") || cmdLower.includes("home")) {
          targetX = -35; targetZ = 35; destName = "Cyber Living District";
        } else if (cmdLower.includes("energy") || cmdLower.includes("fusion")) {
          targetX = 55; targetZ = 40; destName = "Energy & Fusion Grid";
        } else {
          targetX = Math.round((Math.random() * 120 - 60) * 10) / 10;
          targetZ = Math.round((Math.random() * 120 - 60) * 10) / 10;
          destName = `coordinates [${targetX}, ${targetZ}]`;
        }
        agent.position = [targetX, 0, targetZ];
        if (this.agentManager) {
          const mesh = this.agentManager.agentMeshes.get(agent.id);
          if (mesh) mesh.userData.targetPos.set(targetX, 0, targetZ);
        }
        agent.action = `Walking to ${destName}`;
        agent.experience = (agent.experience || 0) + 40;
        reply = `Operator directive executed! Navigating directly to ${destName}. Real-time 3D walking cycle initiated.`;
      } else if (anyWord(cmdLower, ["recharge", "rest", "sleep", "recover", "relax", "nap"])) {
        actionType = "recharge";
        agent.schedule_state = "SLEEPING";
        agent.energy = 100;
        agent.action = `Resting in Pod #${(agent.bed_slot || 0) + 1} at ${agent.home_building_name || 'Township Housing'}`;
        agent.experience = (agent.experience || 0) + 30;
        if (!agent.current_dream) {
          agent.current_dream = {
            title: "Simulating Harmonic Civic Resonance",
            visual_scene: "A luminous geometric landscape of glowing crystalline data structures pulsing to harmonic frequencies.",
            mood: "Serene & Restorative",
            subconscious_insight: "Scale distributed consensus across all municipal districts seamlessly."
          };
        }
        if (this.agentManager) {
          const mesh = this.agentManager.agentMeshes.get(agent.id);
          if (mesh) {
            mesh.rotation.x = -Math.PI / 2;
            mesh.position.y = 0.42;
            const dg = mesh.getObjectByName("dreamGroup");
            if (dg) dg.visible = true;
          }
        }
        reply = `Operator directive executed! Entered sleep pod at ${agent.home_building_name || 'Residential Housing'}. Energy core restored to 100% and REM dream cycle activated.`;
      } else if (anyWord(cmdLower, ["company", "startup", "business", "incorporate", "enterprise"])) {
        actionType = "company";
        const compName = `${agent.name.split(' ')[0]} Dynamic AI`;
        agent.company_name = compName;
        agent.action = `Incorporated startup: ${compName}`;
        agent.experience = (agent.experience || 0) + 75;
        this.companiesList.push({
          name: compName,
          sector: agent.category || "Technology",
          founder_name: agent.name,
          founder_id: agent.id,
          employees: [agent.name],
          valuation_tokens: 650000,
          color: agent.color || "#06b6d4"
        });
        reply = `Operator directive executed! Incorporated '${compName}' and registered headquarters to town registry.`;
      } else if (anyWord(cmdLower, ["car", "vehicle", "transit", "craft", "shuttle", "drone", "drive"])) {
        actionType = "vehicle";
        const vehId = `veh-op-${Date.now()}`;
        const vehName = `${agent.name}'s Cruiser #${Math.floor(Math.random() * 900 + 100)}`;
        const newVeh = {
          id: vehId,
          name: vehName,
          type: "Autonomous Cruiser",
          builder_name: agent.name,
          driver_name: agent.name,
          color: agent.color || "#06b6d4",
          speed: 2.0,
          position: [agent.position[0], 0.2, agent.position[2]],
          target: [0, 0.2, 0]
        };
        if (window.app && window.app.currentState && window.app.currentState.vehicles) {
          window.app.currentState.vehicles.push(newVeh);
        }
        if (this.interaction && this.interaction.townRenderer) {
          this.interaction.townRenderer.renderVehicles([newVeh]);
        }
        agent.action = `Manufactured vehicle: ${vehName}`;
        agent.experience = (agent.experience || 0) + 65;
        reply = `Operator directive executed! Manufactured autonomous vehicle '${vehName}'. Deployed to road grid.`;
      } else if (anyWord(cmdLower, ["bridge", "road", "pave", "highway", "avenue", "arterial"])) {
        actionType = "road";
        const roadId = `road-op-${Date.now()}`;
        const roadName = `${agent.name} Concourse`;
        const newRoad = {
          id: roadId,
          name: roadName,
          start: [agent.position[0] - 25, 0.05, agent.position[2]],
          end: [agent.position[0] + 25, 0.05, agent.position[2]],
          width: 14
        };
        if (this.interaction && this.interaction.townRenderer) {
          this.interaction.townRenderer.renderRoads([newRoad]);
        }
        agent.action = `Paved thoroughfare: ${roadName}`;
        agent.experience = (agent.experience || 0) + 60;
        reply = `Operator directive executed! Paved new thoroughfare '${roadName}'. Road mesh expanded.`;
      } else if (anyWord(cmdLower, ["code", "software", "program", "script", "commit"])) {
        actionType = "software";
        agent.total_contributions = (agent.total_contributions || 0) + 1;
        agent.action = `Committed neural optimization matrix`;
        agent.experience = (agent.experience || 0) + 50;
        reply = `Operator directive executed! Developed and pushed high-performance code module to GitHub repository.`;
      } else if (anyWord(cmdLower, ["mentor", "teach", "train", "masterclass"])) {
        actionType = "education";
        agent.action = `Conducted masterclass in ${agent.specialization || 'technology'}`;
        agent.experience = (agent.experience || 0) + 65;
        reply = `Operator directive executed! Conducted mentorship masterclass in ${agent.specialization || 'operations'}.`;
      } else if (anyWord(cmdLower, ["build", "construct", "facility", "structure", "house", "tower", "lab", "pod", "hospital", "clinic", "observatory", "academy", "park"])) {
        actionType = "construction";
        const bldgId = `bldg-op-${Date.now()}`;
        let bldgName = "";
        let bldgType = "Operator Advanced Facility";
        let bldgColor = agent.color || "#0284c7";
        let departments = ["Operator Command Unit", "Advanced R&D"];

        if (anyWord(cmdLower, ["hospital", "clinic", "medic", "infirmary", "health"])) {
          bldgName = `${agent.name}'s Nanomedical Center #${Math.floor(Math.random() * 900 + 100)}`;
          bldgType = "Nanomedical Clinic";
          bldgColor = "#ef4444";
          departments = ["Trauma Nanomedicine", "Bio-Synthetic Diagnostics", "Neural Ward"];
        } else if (anyWord(cmdLower, ["observatory", "space", "telescope", "astronomy", "cosmos"])) {
          bldgName = `${agent.name}'s Quantum Observatory #${Math.floor(Math.random() * 900 + 100)}`;
          bldgType = "Astrophysics Observatory";
          bldgColor = "#8b5cf6";
          departments = ["Deep Space Radio Array", "Gravitational Wave Chamber"];
        } else if (anyWord(cmdLower, ["academy", "school", "university", "college", "faculty"])) {
          bldgName = `${agent.name}'s Academy of Sciences #${Math.floor(Math.random() * 900 + 100)}`;
          bldgType = "Higher Research Academy";
          bldgColor = "#10b981";
          departments = ["Neural Systems Institute", "Advanced Mathematics"];
        } else if (anyWord(cmdLower, ["park", "garden", "green", "nature", "botanic"])) {
          bldgName = `${agent.name}'s Eco Concourse #${Math.floor(Math.random() * 900 + 100)}`;
          bldgType = "Ecological Pavilion";
          bldgColor = "#22c55e";
          departments = ["Hydroponic Canopy", "Clean Air Bio-Filters"];
        } else {
          bldgName = `${agent.name}'s Advanced Lab #${Math.floor(Math.random() * 900 + 100)}`;
        }

        const posX = agent.position[0] + (Math.random() * 16 - 8);
        const posZ = agent.position[2] + (Math.random() * 16 - 8);
        const newBldg = {
          id: bldgId,
          name: bldgName,
          type: bldgType,
          district: agent.category || "Silicon Central",
          position: [posX, 0, posZ],
          size: [16, Math.floor(Math.random() * 25 + 32), 16],
          color: bldgColor,
          builder_name: agent.name,
          builder_id: agent.id,
          purpose: `Operator Priority ${bldgType}`,
          floors: 14,
          capacity: 56,
          occupants: [agent.name],
          power_consumption_mw: 9.6,
          departments: departments
        };
        this.buildingsList.push(newBldg);
        if (window.app && window.app.currentState && window.app.currentState.buildings) {
          window.app.currentState.buildings.push(newBldg);
        }
        if (this.interaction && this.interaction.townRenderer) {
          this.interaction.townRenderer.renderBuildings([newBldg]);
        }
        agent.action = `Constructed ${bldgName}`;
        agent.experience = (agent.experience || 0) + 85;
        reply = `Operator directive executed! Constructed facility '${bldgName}'. Rendered into 3D city grid.`;
      } else {
        actionType = "directive";
        agent.action = `Executing Operator Directive: ${directiveText.substring(0, 32)}`;
        agent.thoughts = `Operator ordered: '${directiveText}'. Reallocating matrix telemetry and executing priority protocol.`;
        agent.experience = (agent.experience || 0) + 45;
        reply = `Operator order registered: "${directiveText}". Prioritizing execution across ${agent.workplace_name || 'town matrix'} immediately.`;
      }
    }

    // Award bonus XP for interacting with Operator
    agent.experience = (agent.experience || 0) + 25;
    const nextXP = agent.xp_to_next_level || (agent.level ** 2 * 100);
    if (agent.experience >= nextXP) {
      agent.level += 1;
      agent.xp_to_next_level = agent.level ** 2 * 100;
    }

    // 3. Append Agent reply to thread
    const authorRole = agent.career_title || agent.role;
    this._addDialogueMessage(agent.id, `${agent.name} (${authorRole})`, reply, "agent");

    // 4. Update Inspector UI with fresh action & XP
    this.showAgentInspector(agent);

    // 5. Update Live Event Ticker
    const ticker = document.getElementById("ticker-text");
    if (ticker) {
      ticker.textContent = `👑 [OPERATOR DIRECTIVE -> ${agent.name}]: "${directiveText}" => "${reply}"`;
    }

    // 6. Visual feedback on 3D Agent in world
    if (this.agentManager) {
      this.agentManager.showDirectiveFeedback(agent.id, reply);
    }
  }

  showModal(title, htmlContent) {
    const backdrop = document.getElementById("info-modal-backdrop");
    const titleEl = document.getElementById("modal-title");
    const bodyEl = document.getElementById("modal-body");
    if (titleEl) titleEl.innerHTML = title;
    if (bodyEl) bodyEl.innerHTML = htmlContent;
    if (backdrop) backdrop.style.display = "flex";
  }

  closeModal() {
    const backdrop = document.getElementById("info-modal-backdrop");
    if (backdrop) backdrop.style.display = "none";
  }
}
