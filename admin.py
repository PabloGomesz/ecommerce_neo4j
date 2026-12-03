"""Consultas do painel admin."""

from autenticacao import SENHA_PADRAO_CLIENTE, gerar_hash
from banco import consultar


def _com_cypher(cypher, parametros=None):
    # devolve o cypher junto pro painel mostrar
    cypher = cypher.strip()
    return {"dados": consultar(cypher, parametros), "cypher": cypher}


# Visao geral
CYPHER_INDICADORES = """
CALL () { MATCH (c:Cliente)   RETURN count(c) AS clientes }
CALL () { MATCH (p:Produto)   RETURN count(p) AS produtos }
CALL () { MATCH (a:Avaliacao) RETURN count(a) AS avaliacoes,
                                     round(avg(a.nota), 2) AS nota_media }
CALL () {
  MATCH (:Cliente)-[r:COMPROU]->(p:Produto)
  RETURN count(r) AS itens_vendidos, sum(r.quantidade) AS unidades,
         round(sum(r.quantidade * p.preco), 2) AS faturamento
}
CALL () { MATCH ()-[r:ADICIONOU_AO_CARRINHO]->() RETURN count(r) AS itens_em_carrinhos }
RETURN clientes, produtos, avaliacoes, nota_media, itens_vendidos, unidades,
       faturamento, itens_em_carrinhos,
       CASE WHEN itens_vendidos = 0 THEN 0
            ELSE round(faturamento / itens_vendidos, 2) END AS ticket_medio
"""

CYPHER_VENDAS_POR_CATEGORIA = """
MATCH (cat:Categoria)<-[:PERTENCE_A]-(p:Produto)
OPTIONAL MATCH (:Cliente)-[r:COMPROU]->(p)
RETURN cat.label AS categoria,
       count(r) AS vendas,
       round(sum(r.quantidade * p.preco), 2) AS faturamento
ORDER BY faturamento DESC
"""

CYPHER_TOP_PRODUTOS = """
MATCH (:Cliente)-[r:COMPROU]->(p:Produto)
RETURN p.id AS id, p.label AS produto,
       sum(r.quantidade) AS unidades,
       round(sum(r.quantidade * p.preco), 2) AS faturamento
ORDER BY unidades DESC, faturamento DESC
LIMIT 5
"""

CYPHER_ULTIMAS_VENDAS = """
MATCH (c:Cliente)-[r:COMPROU]->(p:Produto)
RETURN toString(r.data) AS data, c.id AS cliente_id, c.label AS cliente,
       p.label AS produto, r.quantidade AS quantidade,
       round(r.quantidade * p.preco, 2) AS total
ORDER BY r.data DESC, c.id
LIMIT $limite
"""


def visao_geral():
    return {
        "indicadores": _com_cypher(CYPHER_INDICADORES),
        "por_categoria": _com_cypher(CYPHER_VENDAS_POR_CATEGORIA),
        "top_produtos": _com_cypher(CYPHER_TOP_PRODUTOS),
        "ultimas_vendas": _com_cypher(CYPHER_ULTIMAS_VENDAS, {"limite": 8}),
    }


def produtos():
    return _com_cypher("""
MATCH (p:Produto)-[:PERTENCE_A]->(cat:Categoria),
      (p)-[:FABRICADO_POR]->(m:Marca)
OPTIONAL MATCH (:Cliente)-[r:COMPROU]->(p)
WITH p, cat, m, count(r) AS vendas, coalesce(sum(r.quantidade), 0) AS unidades
OPTIONAL MATCH (a:Avaliacao)-[:SOBRE]->(p)
RETURN p.id AS id, p.label AS nome, cat.label AS categoria, m.label AS marca,
       p.preco AS preco, vendas, unidades,
       round(avg(a.nota), 1) AS nota, count(a) AS avaliacoes
ORDER BY p.id
""")


def clientes():
    return _com_cypher("""
MATCH (c:Cliente)
OPTIONAL MATCH (c)-[r:COMPROU]->(p:Produto)
RETURN c.id AS id, c.label AS nome, c.perfil AS perfil, c.tipo AS tipo,
       count(r) AS itens_comprados,
       coalesce(round(sum(r.quantidade * p.preco), 2), 0) AS total_gasto,
       toString(max(r.data)) AS ultima_compra
ORDER BY c.id
""")


def vendas(limite=200):
    return _com_cypher(CYPHER_ULTIMAS_VENDAS, {"limite": limite})


# Volumetria
def volumetria():
    nos = consultar(
        "MATCH (n) RETURN labels(n)[0] AS entidade, count(n) AS quantidade "
        "ORDER BY quantidade DESC"
    )
    arestas = consultar(
        "MATCH ()-[r]->() RETURN type(r) AS relacionamento, count(r) AS quantidade "
        "ORDER BY quantidade DESC"
    )
    return {"nos": nos, "arestas": arestas}


# CRUD
def listar_ids():
    clientes = consultar("MATCH (c:Cliente) RETURN c.id AS id, c.label AS nome ORDER BY c.id")
    produtos = consultar("MATCH (p:Produto) RETURN p.id AS id, p.label AS nome ORDER BY p.id")
    return {"clientes": clientes, "produtos": produtos}


def inserir_cliente(dados):
    # cliente novo ganha a senha padrao
    return consultar("""
        MERGE (c:Cliente {id: $id})
          ON CREATE SET c.criado_em = date(), c.senha_hash = $senha_hash
        SET c.label = $label, c.tipo = $tipo, c.perfil = $perfil
        WITH c
        MATCH (p:Produto {id: $prod_id})
        CREATE (c)-[:COMPROU {data: date(), quantidade: $qtd}]->(p)
        RETURN c.id AS cliente, c.label AS nome, p.label AS produto_comprado
    """, {**dados, "senha_hash": gerar_hash(SENHA_PADRAO_CLIENTE)})


def atualizar_preco(produto_id, preco):
    return consultar("""
        MATCH (p:Produto {id: $id})
        WITH p, p.preco AS preco_antigo
        SET p.preco = $preco, p.atualizado_em = date()
        RETURN p.id AS id, p.label AS produto,
               preco_antigo AS preco_anterior, p.preco AS preco_novo
    """, {"id": produto_id, "preco": preco})


def remover_cliente(cliente_id):
    return consultar("""
        MATCH (c:Cliente {id: $id})
        OPTIONAL MATCH (c)-[r]-()
        WITH c, c.label AS nome, count(r) AS arestas
        DETACH DELETE c
        RETURN nome AS cliente_removido, arestas AS arestas_removidas
    """, {"id": cliente_id})


# Recomendacao e caminhos
JACCARD_VIZINHOS = """
MATCH (c1:Cliente {id: $id})-[:COMPROU]->(p:Produto)<-[:COMPROU]-(c2:Cliente)
WHERE c1 <> c2
WITH c1, c2, count(DISTINCT p) AS intersecao
MATCH (c1)-[:COMPROU]->(p1:Produto)
WITH c1, c2, intersecao, count(DISTINCT p1) AS total_c1
MATCH (c2)-[:COMPROU]->(p2:Produto)
WITH c1, c2, intersecao, total_c1, count(DISTINCT p2) AS total_c2
"""


def analise_recomendacao(cliente_id):
    perfil = consultar(
        "MATCH (c:Cliente {id: $id}) "
        "RETURN c.id AS id, c.label AS nome, c.tipo AS tipo, c.perfil AS perfil",
        {"id": cliente_id},
    )
    if not perfil:
        return None

    compras = consultar("""
        MATCH (c:Cliente {id: $id})-[r:COMPROU]->(p:Produto)-[:PERTENCE_A]->(cat:Categoria)
        RETURN p.label AS Produto, cat.label AS Categoria,
               p.preco AS Preco, toString(r.data) AS Data
        ORDER BY r.data DESC
    """, {"id": cliente_id})

    vizinhos = consultar(JACCARD_VIZINHOS + """
        RETURN c2.id AS ClienteID, c2.label AS Vizinho, c2.perfil AS Perfil,
               intersecao AS ProdutosEmComum,
               round(toFloat(intersecao) / (total_c1 + total_c2 - intersecao) * 100, 2)
                   AS AfinidadePct
        ORDER BY AfinidadePct DESC
        LIMIT 5
    """, {"id": cliente_id})

    recomendados = consultar(JACCARD_VIZINHOS + """
        WITH c1, c2, toFloat(intersecao) / (total_c1 + total_c2 - intersecao) AS jaccard
        ORDER BY jaccard DESC
        LIMIT 5
        MATCH (c2)-[:COMPROU]->(rec:Produto)-[:PERTENCE_A]->(cat:Categoria)
        WHERE NOT (c1)-[:COMPROU]->(rec)
        RETURN rec.id AS ID, rec.label AS Recomendado, cat.label AS Categoria,
               rec.preco AS Preco, count(DISTINCT c2) AS Relevancia,
               round(max(jaccard) * 100, 2) AS AfinidadePct
        ORDER BY Relevancia DESC, AfinidadePct DESC
        LIMIT 8
    """, {"id": cliente_id})

    return {"perfil": perfil[0], "compras": compras,
            "vizinhos": vizinhos, "recomendados": recomendados}


def caminho_mais_curto(origem, destino, max_saltos):
    # cypher nao aceita parametro no *..n, por isso vai na string (ja validado)
    resultado = consultar(f"""
        MATCH caminho = shortestPath(
                (c1:Cliente {{id: $id1}})-[:COMPROU*..{int(max_saltos)}]-
                (c2:Cliente {{id: $id2}}))
        RETURN length(caminho) AS saltos,
               [n IN nodes(caminho) | {{tipo: labels(n)[0], nome: n.label}}] AS nos
    """, {"id1": origem, "id2": destino})
    return resultado[0] if resultado else None
# Visualizador do grafo (completo, filtrado ou em tempo real)
def _limpar_props(props):
    if not isinstance(props, dict):
        return {}
    return {k: v for k, v in props.items() if k != "senha_hash"}


def grafo(tipos=None, cliente_id="", limite=300):
    tipos = tipos or []
    cliente_id = (cliente_id or "").strip().upper()
    limite = max(10, min(int(limite), 1500))

    if cliente_id:
        cypher = """
        MATCH (c:Cliente {id: $cliente_id})
        OPTIONAL MATCH p = (c)-[*1..2]-(viz)
        UNWIND relationships(p) AS r
        WITH DISTINCT r
        WHERE $tipos = [] OR type(r) IN $tipos
        WITH startNode(r) AS a, r, endNode(r) AS b
        RETURN coalesce(a.id, elementId(a)) AS origem_id,
               labels(a)[0] AS origem_tipo,
               coalesce(a.label, a.id, 'No') AS origem_nome,
               properties(a) AS origem_props,
               elementId(r) AS aresta_id,
               type(r) AS aresta_tipo,
               properties(r) AS aresta_props,
               coalesce(b.id, elementId(b)) AS destino_id,
               labels(b)[0] AS destino_tipo,
               coalesce(b.label, b.id, 'No') AS destino_nome,
               properties(b) AS destino_props
        LIMIT $limite
        """
        linhas = consultar(cypher, {"cliente_id": cliente_id, "tipos": tipos, "limite": limite})
    else:
        cypher = """
        MATCH (a)-[r]->(b)
        WHERE $tipos = [] OR type(r) IN $tipos
        RETURN coalesce(a.id, elementId(a)) AS origem_id,
               labels(a)[0] AS origem_tipo,
               coalesce(a.label, a.id, 'No') AS origem_nome,
               properties(a) AS origem_props,
               elementId(r) AS aresta_id,
               type(r) AS aresta_tipo,
               properties(r) AS aresta_props,
               coalesce(b.id, elementId(b)) AS destino_id,
               labels(b)[0] AS destino_tipo,
               coalesce(b.label, b.id, 'No') AS destino_nome,
               properties(b) AS destino_props
        LIMIT $limite
        """
        linhas = consultar(cypher, {"tipos": tipos, "limite": limite})

    nos_dict = {}
    arestas = []

    for l in linhas:
        nos_dict[l["origem_id"]] = {
            "id": l["origem_id"],
            "tipo": l["origem_tipo"] or "No",
            "nome": l["origem_nome"],
            "props": _limpar_props(l["origem_props"]),
        }
        nos_dict[l["destino_id"]] = {
            "id": l["destino_id"],
            "tipo": l["destino_tipo"] or "No",
            "nome": l["destino_nome"],
            "props": _limpar_props(l["destino_props"]),
        }
        arestas.append({
            "id": l["aresta_id"],
            "origem": l["origem_id"],
            "destino": l["destino_id"],
            "tipo": l["aresta_tipo"],
            "props": _limpar_props(l["aresta_props"]),
        })

    # Inclui nos isolados (ex.: conta nova CLI-101 que ainda nao comprou nada)
    if cliente_id and cliente_id not in nos_dict:
        isolado = consultar(
            "MATCH (n:Cliente {id: $id}) RETURN n.id AS id, labels(n)[0] AS tipo, "
            "coalesce(n.label, n.id) AS nome, properties(n) AS props",
            {"id": cliente_id},
        )
        for n in isolado:
            nos_dict[n["id"]] = {**n, "props": _limpar_props(n["props"])}
    elif not cliente_id:
        isolados = consultar(
            "MATCH (n) WHERE NOT (n)--() "
            "RETURN coalesce(n.id, elementId(n)) AS id, labels(n)[0] AS tipo, "
            "coalesce(n.label, n.id, 'No') AS nome, properties(n) AS props LIMIT 50"
        )
        for n in isolados:
            nos_dict[n["id"]] = {**n, "props": _limpar_props(n["props"])}

    return {
        "nos": list(nos_dict.values()),
        "arestas": arestas,
        "cypher": cypher.strip(),
    }