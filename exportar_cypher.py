"""Gera o consultas.cypher a partir de consultas.py."""

from pathlib import Path

from consultas import TODAS

SAIDA = Path(__file__).parent / "consultas.cypher"

CABECALHO = """// ===========================================================================
// Motor de Recomendacao para E-commerce com Neo4j - Trabalho II
// Consultas obrigatorias em Cypher
//
// 3 simples | 3 multiplos criterios | 2 agregacao | 2 avancadas | 2 extras
//
// Gerado automaticamente por exportar_cypher.py - nao editar a mao.
// ===========================================================================

"""


def exportar():
    partes = [CABECALHO]
    for c in TODAS:
        partes.append("// " + "-" * 73)
        partes.append(f"// CONSULTA {c['numero']:02d} - [{c['tipo']}] {c['titulo']}")
        partes.append("//")
        for linha in _quebrar(f"FINALIDADE: {c['finalidade']}"):
            partes.append(f"// {linha}")
        partes.append("//")
        for linha in _quebrar(f"RESULTADO ESPERADO: {c['resultado']}"):
            partes.append(f"// {linha}")
        partes.append("// " + "-" * 73)
        partes.append(c["cypher"] + ";")
        partes.append("")
        partes.append("")

    SAIDA.write_text("\n".join(partes), encoding="utf-8")
    print(f"Gerado: {SAIDA}  ({len(TODAS)} consultas)")


def _quebrar(texto, largura=73):
    palavras, linhas, atual = texto.split(), [], ""
    for palavra in palavras:
        if len(atual) + len(palavra) + 1 > largura:
            linhas.append(atual)
            atual = palavra
        else:
            atual = f"{atual} {palavra}".strip()
    if atual:
        linhas.append(atual)
    return linhas


if __name__ == "__main__":
    exportar()
