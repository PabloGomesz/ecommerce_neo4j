"""Consultas da loja (cliente logado)."""

from banco import consultar

def _proximo_id(label, prefixo):
    # trecho cypher que gera o proximo id (AVA-259...)
    return f"""
        CALL () {{
            MATCH (existente:{label})
            RETURN coalesce(max(toInteger(substring(existente.id, {len(prefixo)}))), 0) + 1 AS numero
        }}
        WITH *, '{prefixo}' + CASE WHEN numero < 1000
                                   THEN right('00' + toString(numero), 3)
                                   ELSE toString(numero) END AS novo_id"""


# Catalogo
FILTRO_CATALOGO = """
MATCH (p:Produto)-[:PERTENCE_A]->(cat:Categoria),
      (p)-[:FABRICADO_POR]->(m:Marca)
WHERE ($categorias = [] OR cat.label IN $categorias)
  AND ($marcas     = [] OR m.label   IN $marcas)
  AND p.preco >= $preco_min AND p.preco <= $preco_max
  AND ($busca = '' OR toLower(p.label) CONTAINS toLower($busca))
""".strip()

CYPHER_CATALOGO = FILTRO_CATALOGO + """
OPTIONAL MATCH (a:Avaliacao)-[:SOBRE]->(p)
WITH p, cat, m, avg(a.nota) AS nota_media, count(a) AS avaliacoes
OPTIONAL MATCH (:Cliente)-[r:COMPROU]->(p)
WITH p, cat, m, nota_media, avaliacoes, count(r) AS vendas
RETURN p.id AS id, p.label AS nome, cat.label AS categoria, m.label AS marca,
       p.preco AS preco, nota_media, avaliacoes, vendas
ORDER BY {ordem}
SKIP $pular LIMIT $limite"""

# lista fechada, o valor do usuario nao entra no cypher
ORDENACOES = {
    "vendidos": ("Mais vendidos", "vendas DESC, nota_media DESC"),
    "menor_preco": ("Menor preço", "p.preco ASC"),
    "maior_preco": ("Maior preço", "p.preco DESC"),
    "avaliados": ("Melhor avaliados", "nota_media DESC, avaliacoes DESC"),
    "nome": ("Nome (A-Z)", "p.label ASC"),
}


def opcoes_filtro():
    categorias = [r["label"] for r in consultar(
        "MATCH (c:Categoria) RETURN c.label AS label ORDER BY c.label")]
    marcas = [r["label"] for r in consultar(
        "MATCH (m:Marca) RETURN m.label AS label ORDER BY m.label")]
    return {
        "categorias": categorias,
        "marcas": marcas,
        "ordenacoes": [{"chave": k, "rotulo": v[0]} for k, v in ORDENACOES.items()],
    }


def catalogo(filtros, ordem, pagina, por_pagina):
    ordem = ordem if ordem in ORDENACOES else "vendidos"
    total = consultar(FILTRO_CATALOGO + "\nRETURN count(p) AS total", filtros)[0]["total"]
    paginas = max(1, -(-total // por_pagina))
    pagina = min(max(0, pagina), paginas - 1)
    itens = consultar(CYPHER_CATALOGO.format(ordem=ORDENACOES[ordem][1]),
                      {**filtros, "pular": pagina * por_pagina, "limite": por_pagina})
    return {"total": total, "pagina": pagina, "paginas": paginas, "itens": itens}


# Produto
def produto(produto_id):
    info = consultar("""
        MATCH (p:Produto {id: $id})-[:PERTENCE_A]->(cat:Categoria),
              (p)-[:FABRICADO_POR]->(m:Marca)
        OPTIONAL MATCH (a:Avaliacao)-[:SOBRE]->(p)
        WITH p, cat, m, avg(a.nota) AS nota_media, count(a) AS avaliacoes
        OPTIONAL MATCH (:Cliente)-[r:COMPROU]->(p)
        RETURN p.id AS id, p.label AS nome, p.tipo AS tipo, cat.label AS categoria,
               m.label AS marca, p.preco AS preco, nota_media, avaliacoes,
               count(r) AS vendas
    """, {"id": produto_id})
    if not info:
        return None

    distribuicao = consultar("""
        MATCH (a:Avaliacao)-[:SOBRE]->(:Produto {id: $id})
        RETURN a.nota AS nota, count(*) AS quantidade
    """, {"id": produto_id})

    avaliacoes = consultar("""
        MATCH (c:Cliente)-[:AVALIOU]->(a:Avaliacao)-[:SOBRE]->(:Produto {id: $id})
        RETURN c.label AS autor, a.nota AS nota, a.comentario AS comentario,
               toString(a.data) AS data
        ORDER BY a.data DESC
        LIMIT 20
    """, {"id": produto_id})

    # quem comprou este tambem comprou
    tambem_compraram = consultar("""
        MATCH (:Produto {id: $id})<-[:COMPROU]-(c:Cliente)-[:COMPROU]->(outro:Produto)
        WHERE outro.id <> $id
        WITH outro, count(DISTINCT c) AS clientes
        ORDER BY clientes DESC
        LIMIT 4
        MATCH (outro)-[:PERTENCE_A]->(cat:Categoria), (outro)-[:FABRICADO_POR]->(m:Marca)
        OPTIONAL MATCH (a:Avaliacao)-[:SOBRE]->(outro)
        RETURN outro.id AS id, outro.label AS nome, cat.label AS categoria,
               m.label AS marca, outro.preco AS preco,
               avg(a.nota) AS nota_media, count(a) AS avaliacoes, clientes
        ORDER BY clientes DESC
    """, {"id": produto_id})

    return {
        **info[0],
        "distribuicao": {str(d["nota"]): d["quantidade"] for d in distribuicao},
        "lista_avaliacoes": avaliacoes,
        "tambem_compraram": tambem_compraram,
    }


# Recomendacoes (mesma ideia da consulta 9)
def recomendacoes(cliente_id):
    return consultar("""
        MATCH (c1:Cliente {id: $id})-[:COMPROU]->(p:Produto)<-[:COMPROU]-(c2:Cliente)
        WHERE c1 <> c2
        WITH c1, c2, count(DISTINCT p) AS intersecao
        MATCH (c1)-[:COMPROU]->(p1:Produto)
        WITH c1, c2, intersecao, count(DISTINCT p1) AS total_c1
        MATCH (c2)-[:COMPROU]->(p2:Produto)
        WITH c1, c2, intersecao, total_c1, count(DISTINCT p2) AS total_c2
        WITH c1, c2, toFloat(intersecao) / (total_c1 + total_c2 - intersecao) AS jaccard
        ORDER BY jaccard DESC
        LIMIT 5
        MATCH (c2)-[:COMPROU]->(rec:Produto)-[:PERTENCE_A]->(cat:Categoria),
              (rec)-[:FABRICADO_POR]->(m:Marca)
        WHERE NOT (c1)-[:COMPROU]->(rec)
        WITH rec, cat, m, count(DISTINCT c2) AS vizinhos, max(jaccard) AS afinidade
        OPTIONAL MATCH (a:Avaliacao)-[:SOBRE]->(rec)
        RETURN rec.id AS id, rec.label AS nome, cat.label AS categoria,
               m.label AS marca, rec.preco AS preco,
               avg(a.nota) AS nota_media, count(a) AS avaliacoes,
               vizinhos, round(afinidade * 100, 1) AS afinidade_pct
        ORDER BY vizinhos DESC, afinidade_pct DESC
        LIMIT 8
    """, {"id": cliente_id})


def mais_vendidos(limite=8):
    # pra quem ainda nao comprou nada
    return consultar("""
        MATCH (:Cliente)-[r:COMPROU]->(p:Produto)-[:PERTENCE_A]->(cat:Categoria),
              (p)-[:FABRICADO_POR]->(m:Marca)
        WITH p, cat, m, count(r) AS vendas
        OPTIONAL MATCH (a:Avaliacao)-[:SOBRE]->(p)
        RETURN p.id AS id, p.label AS nome, cat.label AS categoria, m.label AS marca,
               p.preco AS preco, avg(a.nota) AS nota_media, count(a) AS avaliacoes, vendas
        ORDER BY vendas DESC
        LIMIT $limite
    """, {"limite": limite})


# Carrinho
def carrinho(cliente_id):
    itens = consultar("""
        MATCH (:Cliente {id: $id})-[r:ADICIONOU_AO_CARRINHO]->(p:Produto)
              -[:PERTENCE_A]->(cat:Categoria),
              (p)-[:FABRICADO_POR]->(m:Marca)
        RETURN p.id AS id, p.label AS nome, cat.label AS categoria, m.label AS marca,
               p.preco AS preco, r.quantidade AS quantidade,
               round(p.preco * r.quantidade, 2) AS subtotal
        ORDER BY r.adicionado_em, p.label
    """, {"id": cliente_id})
    return {
        "itens": itens,
        "quantidade_total": sum(i["quantidade"] for i in itens),
        "total": round(sum(i["subtotal"] for i in itens), 2),
    }


def adicionar_ao_carrinho(cliente_id, produto_id, quantidade):
    # se ja estiver no carrinho soma (max 99)
    resultado = consultar("""
        MATCH (c:Cliente {id: $cliente}), (p:Produto {id: $produto})
        MERGE (c)-[r:ADICIONOU_AO_CARRINHO]->(p)
          ON CREATE SET r.quantidade = $qtd, r.adicionado_em = datetime()
          ON MATCH  SET r.quantidade = CASE WHEN r.quantidade + $qtd > 99
                                            THEN 99 ELSE r.quantidade + $qtd END
        RETURN p.label AS produto
    """, {"cliente": cliente_id, "produto": produto_id, "qtd": quantidade})
    return bool(resultado)


def alterar_quantidade(cliente_id, produto_id, quantidade):
    resultado = consultar("""
        MATCH (:Cliente {id: $cliente})-[r:ADICIONOU_AO_CARRINHO]->(:Produto {id: $produto})
        SET r.quantidade = $qtd
        RETURN r.quantidade AS quantidade
    """, {"cliente": cliente_id, "produto": produto_id, "qtd": quantidade})
    return bool(resultado)


def remover_do_carrinho(cliente_id, produto_id):
    consultar("""
        MATCH (:Cliente {id: $cliente})-[r:ADICIONOU_AO_CARRINHO]->(:Produto {id: $produto})
        DELETE r
    """, {"cliente": cliente_id, "produto": produto_id})


def finalizar_compra(cliente_id):
    # carrinho vira :COMPROU
    return consultar("""
        MATCH (c:Cliente {id: $id})-[r:ADICIONOU_AO_CARRINHO]->(p:Produto)
        CREATE (c)-[:COMPROU {data: date(), quantidade: r.quantidade}]->(p)
        WITH r, p, r.quantidade AS quantidade
        DELETE r
        RETURN p.label AS produto, quantidade, round(p.preco * quantidade, 2) AS subtotal
    """, {"id": cliente_id})


# Minha conta
def dados_da_conta(cliente_id):
    resultado = consultar("""
        MATCH (c:Cliente {id: $id})
        OPTIONAL MATCH (c)-[r:COMPROU]->(p:Produto)
        WITH c, count(DISTINCT r.data) AS pedidos, count(r) AS itens,
             round(sum(r.quantidade * p.preco), 2) AS total_gasto
        OPTIONAL MATCH (c)-[:AVALIOU]->(a:Avaliacao)
        RETURN c.id AS id, c.label AS nome, c.perfil AS perfil, c.tipo AS tipo,
               toString(c.criado_em) AS cliente_desde,
               pedidos, itens, coalesce(total_gasto, 0) AS total_gasto,
               count(a) AS avaliacoes
    """, {"id": cliente_id})
    return resultado[0] if resultado else None


def atualizar_dados(cliente_id, nome, perfil):
    return consultar("""
        MATCH (c:Cliente {id: $id})
        SET c.label = $nome, c.perfil = $perfil
        RETURN c.id AS id, c.label AS nome, c.perfil AS perfil
    """, {"id": cliente_id, "nome": nome, "perfil": perfil})[0]


def meus_pedidos(cliente_id):
    # junto vem a nota se o cliente ja avaliou
    return consultar("""
        MATCH (c:Cliente {id: $id})-[r:COMPROU]->(p:Produto)-[:PERTENCE_A]->(cat:Categoria),
              (p)-[:FABRICADO_POR]->(m:Marca)
        OPTIONAL MATCH (c)-[:AVALIOU]->(av:Avaliacao)-[:SOBRE]->(p)
        WITH r, p, cat, m, head(collect(av.nota)) AS minha_nota
        RETURN toString(r.data) AS data, p.id AS id, p.label AS nome,
               cat.label AS categoria, m.label AS marca, r.quantidade AS quantidade,
               p.preco AS preco, round(p.preco * r.quantidade, 2) AS subtotal, minha_nota
        ORDER BY r.data DESC, p.label
    """, {"id": cliente_id})


def minhas_avaliacoes(cliente_id):
    return consultar("""
        MATCH (:Cliente {id: $id})-[:AVALIOU]->(a:Avaliacao)-[:SOBRE]->(p:Produto)
              -[:PERTENCE_A]->(cat:Categoria)
        RETURN p.id AS produto_id, p.label AS produto, cat.label AS categoria,
               a.nota AS nota, a.comentario AS comentario, toString(a.data) AS data
        ORDER BY a.data DESC
    """, {"id": cliente_id})


def avaliar(cliente_id, produto_id, nota, comentario):
    # so quem comprou, e uma vez por produto
    resultado = consultar("""
        MATCH (c:Cliente {id: $cliente})-[:COMPROU]->(p:Produto {id: $produto})
        WHERE NOT (c)-[:AVALIOU]->(:Avaliacao)-[:SOBRE]->(p)
        WITH DISTINCT c, p
    """ + _proximo_id("Avaliacao", "AVA-") + """
        CREATE (c)-[:AVALIOU]->(a:Avaliacao {id: novo_id, nota: $nota,
                                             comentario: $comentario, data: date()})
               -[:SOBRE]->(p)
        RETURN a.id AS id
    """, {"cliente": cliente_id, "produto": produto_id,
          "nota": nota, "comentario": comentario})
    return bool(resultado)
