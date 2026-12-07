import csv
import json
import re
import unicodedata
import urllib.request
from collections import Counter
from datetime import datetime
from typing import Dict, List, Set, Tuple

PERFIL_CANDIDATO: Set[str] = {
    "python", "sql", "javascript", "html", "css",
    "react", "node", "git", "linux", "api"
}

STACKS_MONITORADAS: List[str] = [
    "python", "aws", "docker", "sql", "java",
    "javascript", "typescript", "react", "node",
    "html", "css", "linux", "git", "ci/cd",
    "power bi", "excel", "api", "php", "c#", "angular", "vue"
]

REPOSITORIOS_BRASIL: List[Tuple[str, str]] = [
    ("backend-br/vagas", "Backend"),
    ("frontendbr/vagas", "Frontend"),
    ("react-brasil/vagas", "React / Web"),
    ("qa-brasil/vagas", "QA / Testes")
]


def normalizar(texto: str) -> str:
    sem_acento = unicodedata.normalize("NFD", texto.lower())
    return "".join(c for c in sem_acento if unicodedata.category(c) != "Mn")


def contem_tecnologia(texto: str, tech: str) -> bool:
    padrao = rf"(^|[^a-z0-9]){re.escape(tech)}([^a-z0-9]|$)"
    return bool(re.search(padrao, texto, flags=re.IGNORECASE))


def coletar_vagas_brasil(termo: str = "") -> List[Dict]:
    todas_vagas: List[Dict] = []
    termo_norm = normalizar(termo.strip())

    for repo, area in REPOSITORIOS_BRASIL:
        url = f"https://api.github.com/repos/{repo}/issues?state=open&per_page=25"
        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": "AlvoTech-Radar-BR/2.0",
                "Accept": "application/vnd.github.v3+json"
            }
        )
        try:
            with urllib.request.urlopen(req, timeout=12) as response:
                issues = json.loads(response.read().decode("utf-8"))
                for item in issues:
                    if "pull_request" in item:
                        continue
                    labels = [lbl.get("name", "") for lbl in item.get("labels", [])]
                    bloco_busca = normalizar(
                        f"{item.get('title', '')} {' '.join(labels)} {item.get('body', '')} {area}"
                    )
                    if not termo_norm or termo_norm in bloco_busca:
                        item["_area"] = area
                        item["_labels"] = " | ".join(labels[:4]) or "Brasil"
                        todas_vagas.append(item)
        except Exception as erro:
            print(f"[AVISO] Falha ao consultar {repo}: {erro}")

    todas_vagas.sort(key=lambda x: x.get("created_at", ""), reverse=True)
    return todas_vagas[:45]


def processar_vagas(vagas: List[Dict]) -> Tuple[List[Dict], Counter]:
    frequencia_tech = Counter()
    resultados: List[Dict] = []

    for vaga in vagas:
        texto_completo = f"{vaga.get('title', '')} {vaga.get('_labels', '')} {vaga.get('body', '')}".lower()
        encontradas = [t for t in STACKS_MONITORADAS if contem_tecnologia(texto_completo, t)]
        frequencia_tech.update(encontradas)

        dominadas = sorted(PERFIL_CANDIDATO.intersection(encontradas))
        gaps = sorted(set(encontradas) - PERFIL_CANDIDATO)
        score = round((len(dominadas) / len(encontradas)) * 100) if encontradas else 0

        resultados.append({
            "Titulo": vaga.get("title", "N/A"),
            "Area": vaga.get("_area", "Tech"),
            "Tags_Modalidade": vaga.get("_labels", "Brasil"),
            "Match (%)": f"{score}%",
            "Skills Dominadas": ", ".join(dominadas).upper(),
            "Gaps Tecnicos": ", ".join(gaps).upper(),
            "Link": vaga.get("html_url", "")
        })

    resultados.sort(key=lambda item: int(item["Match (%)"].rstrip("%")), reverse=True)
    return resultados, frequencia_tech


def salvar_csv(dados: List[Dict], ranking: Counter, arquivo: str = "relatorio_vagas_brasil.csv") -> None:
    colunas = ["Titulo", "Area", "Tags_Modalidade", "Match (%)", "Skills Dominadas", "Gaps Tecnicos", "Link"]
    with open(arquivo, mode="w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=colunas)
        writer.writeheader()
        writer.writerows(dados)

    print("\n" + "=" * 58)
    print("ALVO TECH BRASIL — RELATÓRIO DE MERCADO (PT-BR)")
    print("=" * 58)
    print(f"Coleta realizada em: {datetime.now().strftime('%d/%m/%Y %H:%M')}")
    print(f"Total de vagas brasileiras analisadas: {len(dados)}")
    print("\nTop 5 Tecnologias mais exigidas:")
    for tech, qtd in ranking.most_common(5):
        print(f"  - {tech.upper()}: {qtd} vagas")

    print("\nTop 3 Vagas com maior compatibilidade:")
    for item in dados[:3]:
        print(f"  * {item['Titulo']} [{item['Area']}] -> Match: {item['Match (%)']}")
    print(f"\nRelatório salvo em: {arquivo}")


if __name__ == "__main__":
    vagas_br = coletar_vagas_brasil("")
    if vagas_br:
        vagas_ranqueadas, top_techs = processar_vagas(vagas_br)
        salvar_csv(vagas_ranqueadas, top_techs)