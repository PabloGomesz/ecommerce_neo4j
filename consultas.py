"""As 10 consultas do trabalho + 2 extras."""

CONSULTAS = [
    # Simples
    {
        "numero": 1,
        "tipo": "Simples",
        "titulo": "Listar os produtos da categoria 'Notebooks'",
        "finalidade": (
            "Recuperar o catalogo de uma categoria percorrendo a aresta :PERTENCE_A. "
            "No modelo relacional isso exigiria um JOIN entre produto e categoria; "
            "aqui o relacionamento ja e o ponteiro fisico entre os nos."
        ),
        "resultado": "Os 10 produtos da categoria, do mais barato para o mais caro.",
        "cypher": """MATCH (p:Produto)-[:PERTENCE_A]->(:Categoria {label: 'Notebooks'})
RETURN p.id AS ID, p.label AS Produto, p.tipo AS Tipo, p.preco AS Preco
ORDER BY p.preco ASC""",
    },
    {
        "numero": 2,
        "tipo": "Simples",
        "titulo": "Listar todas as marcas cadastradas",
        "finalidade": (
            "Varredura simples por label, sem nenhuma travessia: o equivalente a um "
            "SELECT * FROM marca ORDER BY nome."
        ),
        "resultado": "As 20 marcas do catalogo em ordem alfabetica.",
        "cypher": """MATCH (m:Marca)
RETURN m.id AS ID, m.label AS Marca
ORDER BY m.label ASC""",
    },
    {
        "numero": 3,
        "tipo": "Simples",
        "titulo": "Historico de compras do cliente CLI-001",
        "finalidade": (
            "Mostrar que as propriedades da aresta :COMPROU (data e quantidade) sao "
            "lidas na mesma travessia, sem precisar de uma tabela associativa."
        ),
        "resultado": "De 4 a 6 compras do cliente, da mais recente para a mais antiga.",
        "cypher": """MATCH (c:Cliente {id: 'CLI-001'})-[r:COMPROU]->(p:Produto)
RETURN c.label        AS Cliente,
       p.label        AS Produto,
       toString(r.data) AS Data,
       r.quantidade   AS Qtd,
       p.preco        AS PrecoUnitario,
       round(r.quantidade * p.preco, 2) AS TotalItem
ORDER BY r.data DESC""",
    },

    # Multiplos criterios
    {
        "numero": 4,
        "tipo": "Multiplos criterios",
        "titulo": "Perifericos da Logitech ou Razer abaixo de R$ 500",
        "finalidade": (
            "Filtrar por categoria, lista de marcas e faixa de preco ao mesmo tempo, "
            "cruzando duas arestas distintas (:PERTENCE_A e :FABRICADO_POR) em um "
            "unico padrao de caminho."
        ),
        "resultado": "Perifericos dessas duas marcas com preco < 500, do mais barato ao mais caro.",
        "cypher": """MATCH (p:Produto)-[:PERTENCE_A]->(:Categoria {label: 'Perifericos'}),
      (p)-[:FABRICADO_POR]->(m:Marca)
WHERE m.label IN ['Logitech', 'Razer']
  AND p.preco < 500
RETURN p.id AS ID, p.label AS Produto, m.label AS Marca, p.preco AS Preco
ORDER BY p.preco ASC""",
    },
    {
        "numero": 5,
        "tipo": "Multiplos criterios",
        "titulo": "Clientes Gamer/Tech com compras acima de R$ 1.000 a partir de marco/2026",
        "finalidade": (
            "Segmentar publico para up-selling combinando tres criterios de naturezas "
            "diferentes: propriedade do no de origem (perfil), propriedade do no de "
            "destino (preco) e propriedade da aresta (data)."
        ),
        "resultado": "Ate 20 compras de alto ticket feitas por clientes dos perfis Gamer e Tech.",
        "cypher": """MATCH (c:Cliente)-[r:COMPROU]->(p:Produto)
WHERE c.perfil IN ['Gamer', 'Tech']
  AND p.preco > 1000
  AND r.data >= date('2026-03-01')
RETURN c.id     AS ClienteID,
       c.label  AS Cliente,
       c.perfil AS Perfil,
       p.label  AS Produto,
       p.preco  AS Preco,
       toString(r.data) AS Data
ORDER BY p.preco DESC
LIMIT 20""",
    },
    {
        "numero": 6,
        "tipo": "Multiplos criterios",
        "titulo": "Produtos de Hardware/Audio entre R$ 300 e R$ 2.000 bem avaliados",
        "finalidade": (
            "Cruzar o catalogo com a opiniao do consumidor: alem dos filtros de "
            "categoria e faixa de preco, so retorna itens com nota media >= 3,5 "
            "vindos dos nos :Avaliacao. Um caminho de 3 saltos diferentes."
        ),
        "resultado": "Itens de giro medio que ja foram avaliados e mantem boa reputacao.",
        "cypher": """MATCH (p:Produto)-[:PERTENCE_A]->(cat:Categoria)
WHERE cat.label IN ['Hardware', 'Audio']
  AND p.preco >= 300 AND p.preco <= 2000
MATCH (a:Avaliacao)-[:SOBRE]->(p)
WITH p, cat, avg(a.nota) AS nota_media, count(a) AS qtd_avaliacoes
WHERE nota_media >= 3.5
RETURN p.id    AS ID,
       p.label AS Produto,
       cat.label AS Categoria,
       p.preco AS Preco,
       round(nota_media, 2) AS NotaMedia,
       qtd_avaliacoes AS QtdAvaliacoes
ORDER BY NotaMedia DESC, Preco ASC""",
    },

    # Agregacao
    {
        "numero": 7,
        "tipo": "Agregacao",
        "titulo": "Top 10 produtos mais vendidos e faturamento gerado",
        "finalidade": (
            "Agregar COUNT e SUM sobre as arestas :COMPROU para apontar os campeoes "
            "de volume e de receita. Comprova que o Neo4j faz agregacao nativamente, "
            "sem precisar calcular na aplicacao."
        ),
        "resultado": "Os 10 produtos com mais unidades vendidas, com pedidos e faturamento.",
        "cypher": """MATCH (:Cliente)-[r:COMPROU]->(p:Produto)
RETURN p.id    AS ID,
       p.label AS Produto,
       count(r)            AS Pedidos,
       sum(r.quantidade)   AS UnidadesVendidas,
       round(sum(r.quantidade * p.preco), 2) AS FaturamentoTotal
ORDER BY UnidadesVendidas DESC, FaturamentoTotal DESC
LIMIT 10""",
    },
    {
        "numero": 8,
        "tipo": "Agregacao",
        "titulo": "Ticket medio, minimo e maximo por categoria",
        "finalidade": (
            "Consolidar estatisticas de precificacao (AVG, MIN, MAX, COUNT) agrupadas "
            "pelo no :Categoria. O agrupamento em Cypher e implicito: tudo que nao e "
            "funcao de agregacao no RETURN vira chave do grupo."
        ),
        "resultado": "Uma linha por categoria, da mais cara para a mais barata.",
        "cypher": """MATCH (p:Produto)-[:PERTENCE_A]->(cat:Categoria)
RETURN cat.label AS Categoria,
       count(p)  AS QtdProdutos,
       round(avg(p.preco), 2) AS PrecoMedio,
       min(p.preco) AS MenorPreco,
       max(p.preco) AS MaiorPreco
ORDER BY PrecoMedio DESC""",
    },

    # Avancadas
    {
        "numero": 9,
        "tipo": "Avancada (Neo4j)",
        "titulo": "Recomendacao por filtragem colaborativa com similaridade de Jaccard",
        "finalidade": (
            "O coracao do sistema. Travessia de multiplos saltos "
            "(cliente -> produto <- outro cliente -> produto novo) que calcula o "
            "indice de Jaccard entre CLI-001 e cada vizinho pelos produtos em comum, "
            "fica com os 5 mais parecidos e recomenda o que eles compraram e o "
            "CLI-001 ainda nao. E o 'quem comprou X tambem comprou Y' resolvido sem "
            "nenhum JOIN."
        ),
        "resultado": (
            "Ate 10 produtos recomendados, ordenados por quantos vizinhos afins ja "
            "compraram e pelo grau de afinidade."
        ),
        "cypher": """// 1) vizinhos que compraram os mesmos produtos (intersecao)
MATCH (c1:Cliente {id: 'CLI-001'})-[:COMPROU]->(p:Produto)<-[:COMPROU]-(c2:Cliente)
WHERE c1 <> c2
WITH c1, c2, count(DISTINCT p) AS intersecao

// 2) tamanho de cada cesta, para fechar a formula de Jaccard
MATCH (c1)-[:COMPROU]->(p1:Produto)
WITH c1, c2, intersecao, count(DISTINCT p1) AS total_c1
MATCH (c2)-[:COMPROU]->(p2:Produto)
WITH c1, c2, intersecao, total_c1, count(DISTINCT p2) AS total_c2

// 3) Jaccard = |A inter B| / |A uniao B|  -> fica com os 5 vizinhos mais afins
WITH c1, c2, toFloat(intersecao) / (total_c1 + total_c2 - intersecao) AS jaccard
ORDER BY jaccard DESC
LIMIT 5

// 4) o que os vizinhos compraram e o cliente alvo ainda nao
MATCH (c2)-[:COMPROU]->(rec:Produto)-[:PERTENCE_A]->(cat:Categoria)
WHERE NOT (c1)-[:COMPROU]->(rec)
RETURN rec.id    AS ID,
       rec.label AS ProdutoRecomendado,
       cat.label AS Categoria,
       rec.preco AS Preco,
       count(DISTINCT c2) AS VizinhosQueCompraram,
       round(max(jaccard) * 100, 2) AS MaiorAfinidadePct
ORDER BY VizinhosQueCompraram DESC, MaiorAfinidadePct DESC
LIMIT 10""",
    },
    {
        "numero": 10,
        "tipo": "Avancada (Neo4j)",
        "titulo": "Caminho mais curto (shortestPath) entre dois clientes",
        "finalidade": (
            "Usa a funcao nativa shortestPath() para achar a menor cadeia de consumo "
            "que liga CLI-001 a CLI-050 atraves de produtos e clientes intermediarios. "
            "O algoritmo e executado pelo proprio SGBD, percorrendo apenas o subgrafo "
            "necessario - nao existe equivalente declarativo direto em SQL."
        ),
        "resultado": (
            "O numero de saltos e a cadeia completa de nos percorridos, no formato "
            "Cliente -> Produto -> Cliente -> ... -> Cliente."
        ),
        "cypher": """MATCH caminho = shortestPath(
        (c1:Cliente {id: 'CLI-001'})-[:COMPROU*..8]-(c2:Cliente {id: 'CLI-050'}))
RETURN length(caminho) AS NumeroDeSaltos,
       [n IN nodes(caminho) | labels(n)[0] + ': ' + n.label] AS CaminhoPercorrido""",
    },
]


# Extras (algoritmos de grafos)
CONSULTAS_EXTRAS = [
    {
        "numero": 11,
        "tipo": "Extra - algoritmo de grafos",
        "titulo": "Centralidade de grau: os produtos mais 'conectores' do catalogo",
        "finalidade": (
            "Mede a centralidade de grau de cada produto (quantos clientes distintos "
            "o compraram) e, junto, o alcance de segundo grau: quantos outros clientes "
            "ele conecta indiretamente. Produtos com alcance alto sao as melhores "
            "portas de entrada para campanhas de cross-selling."
        ),
        "resultado": "Top 10 produtos por numero de clientes alcancados em 2 saltos.",
        "cypher": """MATCH (c:Cliente)-[:COMPROU]->(p:Produto)
WITH p, count(DISTINCT c) AS grau
MATCH (p)<-[:COMPROU]-(:Cliente)-[:COMPROU]->(:Produto)<-[:COMPROU]-(vizinho:Cliente)
WITH p, grau, count(DISTINCT vizinho) AS alcance_2_saltos
RETURN p.id    AS ID,
       p.label AS Produto,
       grau    AS ClientesDiretos,
       alcance_2_saltos AS ClientesAlcancadosEm2Saltos
ORDER BY ClientesAlcancadosEm2Saltos DESC, ClientesDiretos DESC
LIMIT 10""",
    },
    {
        "numero": 12,
        "tipo": "Extra - algoritmo de grafos",
        "titulo": "allShortestPaths: todas as pontes minimas entre dois clientes",
        "finalidade": (
            "Variante do shortestPath que devolve TODOS os caminhos de comprimento "
            "minimo. Mostra que a conexao entre dois consumidores nao costuma ser "
            "unica, e os produtos que aparecem em varios caminhos sao os verdadeiros "
            "pontos de ligacao entre as duas cestas."
        ),
        "resultado": "Os produtos-ponte e em quantos caminhos minimos cada um aparece.",
        "cypher": """MATCH caminho = allShortestPaths(
        (c1:Cliente {id: 'CLI-001'})-[:COMPROU*..6]-(c2:Cliente {id: 'CLI-050'}))
UNWIND nodes(caminho) AS no
WITH no WHERE no:Produto
RETURN no.id    AS ID,
       no.label AS ProdutoPonte,
       count(*) AS AparicoesEmCaminhosMinimos
ORDER BY AparicoesEmCaminhosMinimos DESC
LIMIT 10""",
    },
]


TODAS = CONSULTAS + CONSULTAS_EXTRAS


def rotulo(consulta):
    return f"{consulta['numero']:02d}. [{consulta['tipo']}] {consulta['titulo']}"
