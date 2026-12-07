const DEFAULT_SKILLS = [
  "python", "sql", "javascript", "html", "css",
  "react", "node", "git", "linux", "api"
];

const RADAR_TECHS = [
  "python", "aws", "docker", "sql", "java",
  "javascript", "typescript", "react", "node",
  "html", "css", "linux", "git", "ci/cd",
  "power bi", "excel", "api"
];

const STORAGE_KEYS = {
  USER: "alvo_tech_user_skills_v1",
  ALL: "alvo_tech_all_techs_v1"
};

function loadSavedProfile() {
  try {
    const savedUser = JSON.parse(localStorage.getItem(STORAGE_KEYS.USER));
    const savedAll = JSON.parse(localStorage.getItem(STORAGE_KEYS.ALL));

    return {
      user: Array.isArray(savedUser) ? new Set(savedUser) : new Set(DEFAULT_SKILLS),
      all: Array.isArray(savedAll)
        ? new Set(savedAll)
        : new Set([...DEFAULT_SKILLS, ...RADAR_TECHS])
    };
  } catch {
    return {
      user: new Set(DEFAULT_SKILLS),
      all: new Set([...DEFAULT_SKILLS, ...RADAR_TECHS])
    };
  }
}

function saveProfile() {
  try {
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(Array.from(userSkills)));
    localStorage.setItem(STORAGE_KEYS.ALL, JSON.stringify(Array.from(allMonitoredTechs)));
  } catch (err) {
    console.warn("Falha ao salvar perfil localmente:", err);
  }
}

const initialState = loadSavedProfile();
let userSkills = initialState.user;
let allMonitoredTechs = initialState.all;
let rawJobs = [];
let processedJobs = [];
let techRanking = [];

// Elementos da Interface
const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search-input");
const btnSearch = document.getElementById("btn-search");
const statusBadge = document.getElementById("status-badge");
const skillsContainer = document.getElementById("skills-container");
const addSkillForm = document.getElementById("add-skill-form");
const newSkillInput = document.getElementById("new-skill-input");
const btnResetSkills = document.getElementById("btn-reset-skills");
const btnExportCsv = document.getElementById("btn-export-csv");
const localFilterInput = document.getElementById("local-filter-input");
const scoreFilterSelect = document.getElementById("score-filter-select");

document.addEventListener("DOMContentLoaded", () => {
  renderSkills();
  setupQuickTerms();
  registerServiceWorker();
  fetchJobs("developer");
});

function renderSkills() {
  skillsContainer.innerHTML = "";
  const sortedList = Array.from(allMonitoredTechs).sort();

  sortedList.forEach((skill) => {
    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = `skill-pill ${userSkills.has(skill) ? "active" : ""}`;
    pill.textContent = skill.toUpperCase();
    pill.title = "Clique para alternar esta skill no seu perfil";

    pill.addEventListener("click", () => {
      if (userSkills.has(skill)) {
        userSkills.delete(skill);
      } else {
        userSkills.add(skill);
      }
      saveProfile();
      renderSkills();
      if (rawJobs.length > 0) analyzeAndRender();
    });

    skillsContainer.appendChild(pill);
  });
}

addSkillForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const value = newSkillInput.value.trim().toLowerCase();
  if (!value) return;

  userSkills.add(value);
  allMonitoredTechs.add(value);
  saveProfile();
  newSkillInput.value = "";
  renderSkills();

  if (rawJobs.length > 0) analyzeAndRender();
});

btnResetSkills.addEventListener("click", () => {
  userSkills = new Set(DEFAULT_SKILLS);
  allMonitoredTechs = new Set([...DEFAULT_SKILLS, ...RADAR_TECHS]);
  saveProfile();
  renderSkills();
  if (rawJobs.length > 0) analyzeAndRender();
});

function setupQuickTerms() {
  document.querySelectorAll(".chip-term").forEach((chip) => {
    chip.addEventListener("click", () => {
      const term = chip.dataset.term;
      searchInput.value = term;
      fetchJobs(term);
    });
  });
}

searchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const term = searchInput.value.trim();
  if (term) fetchJobs(term);
});

localFilterInput.addEventListener("input", renderJobsList);
scoreFilterSelect.addEventListener("change", renderJobsList);

async function fetchJobs(term) {
  setLoading(true);
  try {
    const url = `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(term)}&limit=30`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const data = await response.json();
    rawJobs = data.jobs || [];

    document.getElementById("kpi-date").textContent =
      `Atualizado às ${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;

    analyzeAndRender();
    setLoading(false, `${rawJobs.length} vagas encontradas`);
  } catch (error) {
    console.error("Erro ao consultar API:", error);
    setLoading(false, "Falha na conexão", true);
    document.getElementById("jobs-list").innerHTML = `
      <div class="empty-state">
        Não foi possível conectar ao servidor de vagas no momento. Tente novamente em instantes.
      </div>
    `;
  }
}

function stripHtml(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return (doc.body.textContent || "").toLowerCase();
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasTechInText(text, tech) {
  const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegex(tech)}([^a-z0-9]|$)`, "i");
  return pattern.test(text);
}

function analyzeAndRender() {
  const techCounts = {};
  const monitoredArray = Array.from(allMonitoredTechs);

  processedJobs = rawJobs.map((job) => {
    const cleanText = stripHtml(job.description || "");
    const foundTechs = monitoredArray.filter((tech) => hasTechInText(cleanText, tech));

    foundTechs.forEach((tech) => {
      techCounts[tech] = (techCounts[tech] || 0) + 1;
    });

    const matchedTechs = foundTechs.filter((tech) => userSkills.has(tech));
    const missingTechs = foundTechs.filter((tech) => !userSkills.has(tech));
    const score = foundTechs.length > 0
      ? Math.round((matchedTechs.length / foundTechs.length) * 100)
      : 0;

    return {
      title: job.title || "N/A",
      company: job.company_name || "N/A",
      location: job.candidate_required_location || "Remoto",
      score,
      foundTechs,
      matchedTechs,
      missingTechs,
      url: job.url || "#"
    };
  });

  processedJobs.sort((a, b) => b.score - a.score);

  techRanking = Object.entries(techCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  updateKPIs();
  renderTechChart();
  renderJobsList();
  btnExportCsv.disabled = processedJobs.length === 0;
}

function updateKPIs() {
  document.getElementById("kpi-total").textContent = processedJobs.length;

  if (techRanking.length > 0) {
    document.getElementById("kpi-top-tech").textContent = techRanking[0][0].toUpperCase();
    document.getElementById("kpi-top-tech-count").textContent = `${techRanking[0][1]} menções`;
  } else {
    document.getElementById("kpi-top-tech").textContent = "—";
    document.getElementById("kpi-top-tech-count").textContent = "0 menções";
  }

  if (processedJobs.length > 0) {
    const best = processedJobs[0];
    document.getElementById("kpi-best-match").textContent = `${best.score}%`;
    document.getElementById("kpi-best-role").textContent = `${best.title} (${best.company})`;
  }

  const highFitCount = processedJobs.filter((j) => j.score >= 50).length;
  document.getElementById("kpi-high-fit").textContent = highFitCount;
}

function renderTechChart() {
  const container = document.getElementById("tech-bars");
  if (techRanking.length === 0) {
    container.innerHTML = `<p class="empty-state">Nenhuma tecnologia identificada nas descrições.</p>`;
    return;
  }

  const maxCount = techRanking[0][1];
  container.innerHTML = techRanking
    .map(([tech, count]) => {
      const widthPct = Math.round((count / maxCount) * 100);
      return `
        <div class="bar-item">
          <div class="bar-meta">
            <span class="bar-name">${tech.toUpperCase()}</span>
            <span class="bar-count">${count} vagas</span>
          </div>
          <div class="bar-track">
            <div class="bar-fill" style="width: ${widthPct}%"></div>
          </div>
        </div>
      `;
    })
    .join("");
}

function renderJobsList() {
  const container = document.getElementById("jobs-list");
  const textQuery = localFilterInput.value.trim().toLowerCase();
  const scoreMode = scoreFilterSelect.value;

  const visibleJobs = processedJobs.filter((job) => {
    const matchesText =
      !textQuery ||
      job.title.toLowerCase().includes(textQuery) ||
      job.company.toLowerCase().includes(textQuery);

    const matchesScore =
      scoreMode === "all" ||
      (scoreMode === "matched" && job.score > 0) ||
      (scoreMode === "target" && job.score >= 50);

    return matchesText && matchesScore;
  });

  if (visibleJobs.length === 0) {
    container.innerHTML = `<div class="empty-state">Nenhuma vaga corresponde aos filtros aplicados.</div>`;
    return;
  }

  container.innerHTML = visibleJobs
    .map((job) => {
      const scoreClass =
        job.score >= 70 ? "score-high" : job.score >= 40 ? "score-mid" : "score-low";

      const tagsHtml = job.foundTechs.length
        ? job.foundTechs
            .map((t) => {
              const isMatch = job.matchedTechs.includes(t);
              return `<span class="tag-skill ${isMatch ? "matched" : ""}" title="${
                isMatch ? "Skill presente no seu perfil" : "Gap técnico na vaga"
              }">${t.toUpperCase()}</span>`;
            })
            .join("")
        : `<span class="tag-skill">Stack não especificada</span>`;

      return `
        <article class="job-item">
          <div class="job-info">
            <h3>${job.title}</h3>
            <p class="job-company">${job.company} • ${job.location}</p>
            <div class="job-tags">${tagsHtml}</div>
          </div>
          <div class="job-actions">
            <span class="score-pill ${scoreClass}">Match: ${job.score}%</span>
            <a href="${job.url}" target="_blank" rel="noopener noreferrer" class="btn-apply">
              Acessar Vaga ↗
            </a>
          </div>
        </article>
      `;
    })
    .join("");
}

btnExportCsv.addEventListener("click", () => {
  if (processedJobs.length === 0) return;

  const headers = ["Titulo", "Empresa", "Match (%)", "Skills Dominadas", "Gaps Tecnicos", "Link"];
  const rows = processedJobs.map((job) => [
    `"${job.title.replace(/"/g, '""')}"`,
    `"${job.company.replace(/"/g, '""')}"`,
    `"${job.score}%"`,
    `"${job.matchedTechs.join(", ").toUpperCase()}"`,
    `"${job.missingTechs.join(", ").toUpperCase()}"`,
    `"${job.url}"`
  ]);

  const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = `alvo_tech_relatorio_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
});

function setLoading(isLoading, label = "Pronto", isError = false) {
  btnSearch.disabled = isLoading;
  btnSearch.textContent = isLoading ? "Buscando..." : "Mirar Vagas";
  statusBadge.textContent = isLoading ? "Coletando dados..." : label;
  statusBadge.className = `badge-live ${isLoading ? "loading" : ""}`;
  statusBadge.style.color = isError ? "#f87171" : "";
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}