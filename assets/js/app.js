const DEFAULT_SKILLS = [
  "python", "sql", "javascript", "html", "css",
  "react", "node", "git", "linux", "api"
];

const RADAR_TECHS = [
  "python", "aws", "docker", "sql", "java",
  "javascript", "typescript", "react", "node",
  "html", "css", "linux", "git", "ci/cd",
  "power bi", "excel", "api", "php", "c#", "angular", "vue"
];

// Repositórios oficiais de vagas de TI no Brasil
const BRAZIL_JOB_REPOS = [
  { repo: "backend-br/vagas", area: "Backend" },
  { repo: "frontendbr/vagas", area: "Frontend" },
  { repo: "react-brasil/vagas", area: "React / Web" },
  { repo: "qa-brasil/vagas", area: "QA / Testes" }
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
  fetchBrazilianJobs("");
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
      fetchBrazilianJobs(term);
    });
  });
}

searchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const term = searchInput.value.trim();
  fetchBrazilianJobs(term);
});

localFilterInput.addEventListener("input", renderJobsList);
scoreFilterSelect.addEventListener("change", renderJobsList);

// Normaliza acentos para facilitar buscas em português (ex: "junior" encontra "júnior")
function normalizeText(str) {
  return (str || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

// Coleta vagas abertas das comunidades brasileiras via API pública do GitHub
async function fetchBrazilianJobs(searchTerm = "") {
  setLoading(true);
  try {
    const requests = BRAZIL_JOB_REPOS.map(async ({ repo, area }) => {
      const url = `https://api.github.com/repos/${repo}/issues?state=open&per_page=25`;
      const res = await fetch(url, {
        headers: { Accept: "application/vnd.github.v3+json" }
      });
      if (!res.ok) return [];
      const issues = await res.json();

      // Filtra apenas issues reais (exclui Pull Requests)
      return issues
        .filter((item) => !item.pull_request)
        .map((issue) => ({
          ...issue,
          _area: area,
          _repo: repo
        }));
    });

    const results = await Promise.all(requests);
    let combinedJobs = results.flat();

    // Ordena das mais recentes para as mais antigas
    combinedJobs.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    // Filtra pelo termo digitado (se houver)
    const normalizedQuery = normalizeText(searchTerm.trim());
    if (normalizedQuery) {
      combinedJobs = combinedJobs.filter((job) => {
        const labelsText = (job.labels || []).map((l) => l.name).join(" ");
        const fullBlob = normalizeText(`${job.title} ${labelsText} ${job.body || ""} ${job._area}`);
        return fullBlob.includes(normalizedQuery);
      });
    }

    rawJobs = combinedJobs.slice(0, 45);

    document.getElementById("kpi-date").textContent =
      `Atualizado às ${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;

    analyzeAndRender();
    setLoading(false, `${rawJobs.length} vagas no Brasil`);
  } catch (error) {
    console.error("Erro ao consultar vagas do Brasil:", error);
    setLoading(false, "Falha na conexão", true);
    document.getElementById("jobs-list").innerHTML = `
      <div class="empty-state">
        Não foi possível carregar as vagas agora (limite temporário da API). Aguarde alguns segundos e tente novamente.
      </div>
    `;
  }
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasTechInText(text, tech) {
  const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegex(tech)}([^a-z0-9]|$)`, "i");
  return pattern.test(text);
}

// Extrai empresa, localidade e modalidade a partir do título e das labels do GitHub
function parseBrazilianMetadata(job) {
  const title = job.title || "Vaga de Tecnologia";
  const labels = (job.labels || []).map((l) => l.name);

  // Tenta extrair empresa se vier no formato "[Local] Cargo na Empresa" ou "Cargo @ Empresa"
  let company = `Comunidade ${job._area}`;
  const atMatch = title.match(/(?:@|\bna\b|\bno\b|\bem\b)\s+([A-Za-zÀ-ÿ0-9 ._-]{2,35})$/i);
  if (atMatch && atMatch[1]) {
    company = atMatch[1].trim();
  }

  // Extrai tags relevantes (Remoto, Júnior, Pleno, SP, RJ, CLT, PJ)
  const metaLabels = labels.slice(0, 4).join(" • ");
  const location = metaLabels || "Brasil • Remoto / Híbrido";

  return { title, company, location };
}

function analyzeAndRender() {
  const techCounts = {};
  const monitoredArray = Array.from(allMonitoredTechs);

  processedJobs = rawJobs.map((job) => {
    const labelsStr = (job.labels || []).map((l) => l.name).join(" ");
    const fullText = `${job.title || ""} ${labelsStr} ${job.body || ""}`.toLowerCase();

    const foundTechs = monitoredArray.filter((tech) => hasTechInText(fullText, tech));

    foundTechs.forEach((tech) => {
      techCounts[tech] = (techCounts[tech] || 0) + 1;
    });

    const matchedTechs = foundTechs.filter((tech) => userSkills.has(tech));
    const missingTechs = foundTechs.filter((tech) => !userSkills.has(tech));
    const score = foundTechs.length > 0
      ? Math.round((matchedTechs.length / foundTechs.length) * 100)
      : 0;

    const { title, company, location } = parseBrazilianMetadata(job);

    return {
      title,
      company,
      location,
      score,
      foundTechs,
      matchedTechs,
      missingTechs,
      url: job.html_url || "#"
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
    document.getElementById("kpi-top-tech-count").textContent = `${techRanking[0][1]} vagas pedem`;
  } else {
    document.getElementById("kpi-top-tech").textContent = "—";
    document.getElementById("kpi-top-tech-count").textContent = "0 ocorrências";
  }

  if (processedJobs.length > 0) {
    const best = processedJobs[0];
    document.getElementById("kpi-best-match").textContent = `${best.score}%`;
    document.getElementById("kpi-best-role").textContent = best.title;
  } else {
    document.getElementById("kpi-best-match").textContent = "0%";
    document.getElementById("kpi-best-role").textContent = "Nenhuma vaga no filtro";
  }

  const highFitCount = processedJobs.filter((j) => j.score >= 50).length;
  document.getElementById("kpi-high-fit").textContent = highFitCount;
}

function renderTechChart() {
  const container = document.getElementById("tech-bars");
  if (techRanking.length === 0) {
    container.innerHTML = `<p class="empty-state">Nenhuma tecnologia identificada nas vagas filtradas.</p>`;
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
  const textQuery = normalizeText(localFilterInput.value.trim());
  const scoreMode = scoreFilterSelect.value;

  const visibleJobs = processedJobs.filter((job) => {
    const matchesText =
      !textQuery ||
      normalizeText(job.title).includes(textQuery) ||
      normalizeText(job.company).includes(textQuery) ||
      normalizeText(job.location).includes(textQuery);

    const matchesScore =
      scoreMode === "all" ||
      (scoreMode === "matched" && job.score > 0) ||
      (scoreMode === "target" && job.score >= 50);

    return matchesText && matchesScore;
  });

  if (visibleJobs.length === 0) {
    container.innerHTML = `<div class="empty-state">Nenhuma vaga brasileira encontrada com esses filtros. Tente limpar a busca ou escolher outra área.</div>`;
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
        : `<span class="tag-skill">Ver requisitos na descrição</span>`;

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
              Ver Vaga BR ↗
            </a>
          </div>
        </article>
      `;
    })
    .join("");
}

btnExportCsv.addEventListener("click", () => {
  if (processedJobs.length === 0) return;

  const headers = ["Titulo", "Empresa_Comunidade", "Modalidade_Tags", "Match (%)", "Skills Dominadas", "Gaps Tecnicos", "Link"];
  const rows = processedJobs.map((job) => [
    `"${job.title.replace(/"/g, '""')}"`,
    `"${job.company.replace(/"/g, '""')}"`,
    `"${job.location.replace(/"/g, '""')}"`,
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
  link.download = `alvo_tech_vagas_brasil_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
});

function setLoading(isLoading, label = "Pronto", isError = false) {
  btnSearch.disabled = isLoading;
  btnSearch.textContent = isLoading ? "Buscando..." : "Mirar Vagas";
  statusBadge.textContent = isLoading ? "Coletando vagas BR..." : label;
  statusBadge.className = `badge-live ${isLoading ? "loading" : ""}`;
  statusBadge.style.color = isError ? "#f87171" : "";
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}