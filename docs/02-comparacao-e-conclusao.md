# Comparação Neo4j × Relacional e conclusão crítica

---

## 1. Os 10 critérios do enunciado

### 1. Modelo de dados

| Neo4j (grafos) | Relacional (SQL) |
|---|---|
| Nós, arestas e propriedades. O **relacionamento é objeto de primeira classe**: tem tipo, direção e atributos próprios. | Tabelas, tuplas e colunas. O relacionamento **não existe como objeto** — é inferido do valor de uma chave estrangeira. |

No nosso caso, `:COMPROU {data, quantidade}` é um dado com corpo. No relacional
essa mesma informação só existe espalhada entre `item_pedido.data` e as FKs.

### 2. Estrutura do esquema

| Neo4j | Relacional |
|---|---|
| **Schema-optional.** Labels e propriedades são declarados pelo próprio dado gravado. Constraints são opcionais e aplicadas por label. | **Esquema rígido**, declarado antes dos dados. Toda mudança passa por DDL. |

Demonstrado na aba CRUD: o `SET p.atualizado_em = date()` cria uma propriedade que
não existia em nenhum `Produto` da base, sem nenhum comando de alteração de
estrutura.

### 3. Relacionamentos

| Neo4j | Relacional |
|---|---|
| **Nativos, com adjacência livre de índice** (*index-free adjacency*): cada nó armazena o ponteiro físico para seus vizinhos. Saltar custa O(1) por aresta. | **Chaves estrangeiras** resolvidas por busca em índice em tempo de consulta. Relações N:N exigem tabela associativa. |

Este é o diferencial técnico central. O índice serve só para achar o nó de
entrada; a partir dele, nenhuma estrutura de busca é consultada.

### 4. Normalização

| Neo4j | Relacional |
|---|---|
| **Modelagem orientada ao acesso**: a forma do grafo espelha as perguntas que o sistema faz. Não há formas normais a cumprir. | **Formas normais 1FN–3FN**, orientadas a eliminar redundância. Os JOINs são o preço pago depois. |

Ponto de atenção honesto: liberdade de modelagem é também risco. Sem 3FN, nada
impede modelar errado — a disciplina sai do SGBD e passa para o projetista.

### 5. Consultas

| Neo4j | Relacional |
|---|---|
| **Cypher declarativo por padrão de caminho**. O padrão *desenha* o que se procura. | **SQL com múltiplos JOINs**; cada salto é mais um JOIN e mais uma decisão do otimizador. |

Comparação lado a lado para *"quem comprou os mesmos produtos que o CLI-001 e o
que mais comprou?"*:

```sql
-- SQL: 4 JOINs + subconsulta de exclusão
SELECT p2.nome, COUNT(DISTINCT ip2.cliente_id)
FROM item_pedido ip1
JOIN item_pedido ip2 ON ip1.produto_id = ip2.produto_id
                    AND ip1.cliente_id <> ip2.cliente_id
JOIN item_pedido ip3 ON ip3.cliente_id = ip2.cliente_id
JOIN produto     p2  ON p2.id = ip3.produto_id
WHERE ip1.cliente_id = 'CLI-001'
  AND NOT EXISTS (SELECT 1 FROM item_pedido ip4
                  WHERE ip4.cliente_id = 'CLI-001'
                    AND ip4.produto_id = ip3.produto_id)
GROUP BY p2.nome ORDER BY 2 DESC;
```

```cypher
// Cypher: um padrão de caminho
MATCH (c1:Cliente {id: 'CLI-001'})-[:COMPROU]->(:Produto)
      <-[:COMPROU]-(c2:Cliente)-[:COMPROU]->(rec:Produto)
WHERE c1 <> c2 AND NOT (c1)-[:COMPROU]->(rec)
RETURN rec.label, count(DISTINCT c2) AS relevancia
ORDER BY relevancia DESC;
```

Mesma semântica. No SQL a travessia precisa ser *reconstruída* com auto-JOINs; no
Cypher ela **é** o texto da consulta.

### 6. Flexibilidade

| Neo4j | Relacional |
|---|---|
| Adicionar `:VISUALIZOU` ou `:ADICIONOU_AO_CARRINHO` é só começar a gravar a nova aresta. Nada do que existe muda. Produtos de categorias diferentes podem ter propriedades diferentes. | Nova relação significa nova tabela ou `ALTER TABLE`, com migração, lock e janela de manutenção. Atributos variáveis viram colunas nulas ou EAV. |

Relevante aqui: um motor de recomendação evolui captando novos sinais
comportamentais. Cada sinal novo é uma aresta nova.

### 7. Consistência

| Neo4j | Relacional |
|---|---|
| **Transações ACID completas.** | **ACID**, o padrão de referência. |

**Ponto técnico importante para a banca:** o Neo4j é a exceção dentro do NoSQL.
Bancos de documento e chave-valor costumam oferecer consistência eventual (BASE);
o Neo4j não abre mão de ACID. Portanto, "escolher NoSQL" aqui **não** significou
abrir mão de consistência — argumento que costuma ser assumido como automático.

### 8. Escalabilidade

| Neo4j | Relacional |
|---|---|
| Escala **vertical** muito bem. **Sharding horizontal é difícil**: cortar um grafo denso faz travessias virarem saltos de rede, matando a vantagem da adjacência livre de índice. Há réplicas de leitura e *Fabric* para composição de shards. | Escala vertical, particionamento e replicação são **maduros e bem documentados** em qualquer SGBD. |

Esta é a **principal desvantagem** do Neo4j e precisa ser dita sem rodeios.

### 9. Complexidade de implementação

| Neo4j | Relacional |
|---|---|
| Curva de aprendizado do Cypher e, principalmente, de **pensar em grafo**. Ecossistema menor, menos profissionais no mercado. | **Ecossistema maduro**: ORMs, ferramentas de BI, DBAs, migração e mão de obra abundante. |

Honestamente: o Cypher em si se aprende em dias. O que custa é desaprender a
modelagem tabular.

### 10. Desempenho esperado

| Neo4j | Relacional |
|---|---|
| Custo **proporcional ao subgrafo percorrido**, não ao tamanho total da base. | **Degrada conforme os JOINs se aprofundam** e as tabelas crescem, porque cada JOIN reavalia índices sobre o conjunto inteiro. |

Formulação direta do argumento: a recomendação do CLI-001 custa o mesmo com 10 mil
ou 10 milhões de clientes na base, porque só visita a vizinhança dele. É
exatamente o problema apontado no slide "Definição do Problema" do Trabalho I.

---

## 2. Quadro-resumo (para slide único)

| Critério | Neo4j | Relacional | Vence para este sistema |
|---|---|---|---|
| Modelo de dados | Nós/arestas/propriedades | Tabelas/tuplas/colunas | **Neo4j** |
| Esquema | Flexível | Rígido | **Neo4j** |
| Relacionamentos | Nativos, O(1) por salto | FK + tabela N:N | **Neo4j** |
| Normalização | Orientada ao acesso | 1FN–3FN | Empate |
| Consultas | Padrão de caminho | Múltiplos JOINs | **Neo4j** |
| Flexibilidade | Aresta nova, custo zero | ALTER TABLE | **Neo4j** |
| Consistência | ACID | ACID | Empate |
| Escalabilidade | Sharding difícil | Maduro | **Relacional** |
| Complexidade | Ecossistema menor | Ecossistema maduro | **Relacional** |
| Desempenho | Custo do subgrafo | Degrada com JOINs | **Neo4j** |

---

## 3. Conclusão crítica

> **Pergunta do enunciado:** "Por que o NoSQL é ou não é uma escolha adequada para
> esse sistema?"

### Para o motor de recomendação: sim, e com folga.

O problema levantado no Trabalho I era precisamente o custo de percorrer relações.
*"Quem comprou X também comprou Y"* é uma travessia de três saltos que, no
relacional, vira uma sequência de auto-JOINs sobre a tabela de itens de pedido e
degrada conforme a base cresce — exatamente a degradação descrita naquele slide.

No Neo4j, graças à adjacência livre de índice, o custo é proporcional ao subgrafo
visitado: o tempo da recomendação do CLI-001 depende de quantos produtos **ele**
comprou, não de quantos clientes existem no banco. Somando a isso `shortestPath`,
similaridade de Jaccard e centralidade de grau resolvidos **dentro do SGBD**, o
ganho não é só de desempenho — é de expressividade. Problemas que no relacional
exigiriam exportar dados para um script Python aqui são uma consulta.

### Para o e-commerce inteiro: não.

Afirmar o contrário seria desonesto. Estoque, faturamento, nota fiscal e
conciliação financeira são problemas **tabulares**: integridade referencial
estrita, relatórios agregados sobre a base inteira, obrigações fiscais e auditoria.
É território onde o relacional é melhor — e onde a dificuldade de sharding
horizontal do grafo pesa contra, porque o volume transacional de um e-commerce
real cresce de forma linear e previsível, que é justamente o caso de uso em que
particionamento relacional brilha.

### A resposta honesta é persistência poliglota.

O relacional (ou um data warehouse) continua sendo o **sistema de registro** das
transações financeiras. O Neo4j recebe a **projeção comportamental** desses dados
— clientes, produtos, compras, avaliações — e responde às perguntas de afinidade e
recomendação em tempo real.

Cada banco faz o que o seu modelo de dados sabe fazer bem. Escolher NoSQL neste
trabalho não foi *substituir* o relacional: foi **acrescentar a camada que o
relacional resolve mal**. E a razão de a escolha ter sido Neo4j, e não um banco de
documentos ou chave-valor, é que o problema do e-commerce nunca esteve no dado
isolado — esteve sempre nas ligações entre eles.
