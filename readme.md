<div align="center">
  <img src="assets/img/logo.svg" alt="Logomarca Alvo Tech" width="96" height="96" />
  <h1>🎯 Alvo Tech — Inteligência de Mercado & Match de Vagas</h1>
  <p>
    Plataforma híbrida (<strong>Web App / PWA + Automação CLI em Python</strong>) que coleta vagas reais de tecnologia no Brasil em tempo real, mapeia as stacks mais exigidas pelo mercado e calcula o índice de compatibilidade (<em>Match Score</em>) e os <em>gaps</em> técnicos em relação ao perfil do candidato.
  </p>
  <p>
    🌐 <strong>Acesse o Dashboard Web / PWA:</strong> <a href="https://fabisgb.github.io/alvo-tech/">https://fabisgb.github.io/alvo-tech/</a>
  </p>
</div>

---

## 🚀 Principais Funcionalidades

- **Radar de Vagas no Brasil (PT-BR):** Consome oportunidades reais abertas nas principais comunidades brasileiras de TI (`backend-br`, `frontendbr`, `react-brasil` e `qa-brasil`), filtrando por tecnologia, senioridade e modalidade.
- **Dashboard Web Interativo & PWA:** Interface responsiva em HTML5, CSS3 e JavaScript modular com salvamento automático de perfil via `localStorage` e suporte a instalação como aplicativo mobile.
- **Motor de Match & Análise de Gaps (Regex):** Utiliza expressões regulares com delimitadores de palavra para identificar tecnologias sem falsos positivos (ex: diferenciando `Java` de `JavaScript`), destacando tanto as *skills* dominadas quanto os requisitos faltantes em cada vaga.
- **Filtros Dinâmicos & KPIs:** Indicadores em tempo real de vagas mapeadas, tecnologia líder de mercado, maior *Match Score* e filtro rápido por empresa, cargo ou pontuação mínima.
- **Automação CLI em Python (`scripts/radar_cli.py`):** Script independente desenvolvido apenas com bibliotecas padrão do Python (`urllib`, `json`, `csv`, `re`, `unicodedata`, `collections`), ideal para execução em servidores ou nuvem.
- **Exportação para Business Intelligence (BI):** Gera relatórios `.csv` compatíveis com **Power BI** e **Excel**.

---

## 📁 Arquitetura do Projeto

```text
alvo-tech/
├── index.html                  # Interface principal do Dashboard Web / PWA
├── manifest.json               # Manifesto PWA para instalação em dispositivos móveis
├── sw.js                       # Service Worker para cache de ativos estáticos
├── README.md                   # Documentação do projeto
├── assets/
│   ├── img/
│   │   └── logo.svg            # Identidade visual vetorial Alvo Tech
│   ├── css/
│   │   └── styles.css          # Folha de estilos (Dark Executive UI)
│   └── js/
│       └── app.js              # Lógica de consumo de API, Regex Match, gráficos e CSV
└── scripts/
    └── radar_cli.py            # Versão de linha de comando em Python puro
