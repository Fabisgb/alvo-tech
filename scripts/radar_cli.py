import csv
import json
import re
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
    "power bi", "excel", "api"
]


def limpar_html(texto_html: str) -> str:
    sem_tags = re.sub(r"<[^>]+>", " ", texto_html)
    return re.sub(r"\s+", " ", sem_tags).strip().lower()


def contem_tecnologia(texto: str, tech: str) -> bool:
    padrao = rf"(^|[^a-z0-9]){re.escape(tech)}([^a-z0-9]|$)"
    return bool(re.search(padrao, texto, flags=re.IGNORECASE))


def coletar_vagas(termo: str = "developer", limite: int = 30) -> List[Dict]:
    url = f"https://remotive.com/api/remote-jobs?search={termo}&limit={limite}"
    req = urllib.request.Request(url, headers={"User-Agent": "AlvoTech-Radar/2.0"})

    try:
        with urllib.request.urlopen(req, timeout=12) as response:
            payload = json.loads(response.read().decode("utf-8"))
            return payload.get("jobs", [])
    except Exception as erro:
        print(f"[ERRO] Falha ao consultar API de vagas: {erro}")
        return []


def processar_vagas(vagas: List[Dict]) -> Tuple[List[Dict], Counter]:
    frequencia_tech = Counter()
    resultados: List[Dict] = []

    for vaga in vagas:
        descricao_limpa = limpar_html(vaga.get("description", ""))
        encontradas = [t for t in STACKS_MONITORADAS if contem_tecnologia(descricao_limpa, t)]
        frequencia_tech.update(encontradas)

        dominadas = sorted(PERFIL_CANDIDATO.intersection(encontradas))
        gaps = sorted(set(encontradas) - PERFIL_CANDIDATO)
        score = round((len(dominadas) / len(encontradas)) * 100) if encontradas else 0

        resultados.append({
            "Titulo": vaga.get("title", "N/A"),
            "Empresa": vaga.get("company_name", "N/A"),
            "Match (%)": f"{score}%",
            "Skills Dominadas": ", ".join(dominadas).upper(),
            "Gaps Tecnicos": ", ".join(gaps).upper(),
            "Link": vaga.get("url", "")
        })

    resultados.sort(key=lambda item: int(item["Match (%)"].rstrip("%")), reverse=True)
    return resultados, frequencia_tech


def salvar_csv(dados: List[Dict], ranking: Counter, arquivo: str = "relatorio_alvo_tech.csv") -> None:
    colunas = ["Titulo", "Empresa", "Match (%)", "Skills Dominadas", "Gaps Tecnicos", "Link"]
    with open(arquivo, mode="w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=colunas)
        writer.writeheader()
        writer.writerows(dados)

    print("\n" + "=" * 56)
    print("ALVO TECH — RELATÓRIO DE INTELIGÊNCIA DE MERCADO")
    print("=" * 56)
    print(f"Coleta realizada em: {datetime.now().strftime('%d/%m/%Y %H:%M')}")
    print(f"Total de vagas analisadas: {len(dados)}")
    print("\nTop 5 Tecnologias mais exigidas:")
    for tech, qtd in ranking.most_common(5):
        print(f"  - {tech.upper()}: {qtd} menções")

    print("\nTop 3 Vagas com maior compatibilidade:")
    for item in dados[:3]:
        print(f"  * {item['Titulo']} ({item['Empresa']}) -> Match: {item['Match (%)']}")
    print(f"\nRelatório salvo em: {arquivo}")


if __name__ == "__main__":
    vagas_coletadas = coletar_vagas("developer")
    if vagas_coletadas:
        vagas_ranqueadas, top_techs = processar_vagas(vagas_coletadas)
        salvar_csv(vagas_ranqueadas, top_techs)