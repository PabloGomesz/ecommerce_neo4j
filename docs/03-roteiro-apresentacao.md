# Roteiro de apresentação e checklist de entrega

---

## Checklist dos 6 entregáveis obrigatórios

| # | Entregável | Onde está | OK |
|---|---|---|---|
| 1 | Problema e justificativa | Slides do Trabalho I (reaproveitar) | ☐ |
| 2 | Modelagem | `docs/01-modelagem.md` + painel › Modelo e volumetria | ☐ |
| 3 | Demonstração do sistema | `popular_banco.py` + loja + painel › Loja e Operações CRUD | ☐ |
| 4 | Consultas e recursos NoSQL | `consultas.py` + painel › As 10 consultas e Recomendação | ☐ |
| 5 | Comparação NoSQL × relacional | `docs/02-comparacao-e-conclusao.md` + painel › Comparação | ☐ |
| 6 | Conclusão | `docs/02-comparacao-e-conclusao.md` §3 + painel › Comparação | ☐ |

## Checklist dos requisitos técnicos

| Requisito | Status |
|---|---|
| ≥ 5 entidades com ~100 registros cada (≥ 500 no total) | ✅ ~1.680 registros |
| Inserção (CREATE / MERGE) | ✅ painel › Operações CRUD |
| Atualização (SET) | ✅ painel › Operações CRUD |
| Remoção (DELETE / DETACH DELETE) | ✅ painel › Operações CRUD |
| 3 consultas simples | ✅ nº 1, 2, 3 |
| 3 consultas com múltiplos critérios | ✅ nº 4, 5, 6 |
| 2 consultas com agregação | ✅ nº 7, 8 |
| 2 consultas avançadas específicas do Neo4j | ✅ nº 9, 10 |
| Finalidade e resultado explicados por consulta | ✅ em `consultas.py` e no painel › As 10 consultas |
| Uso de Cypher | ✅ em tudo |
| Uso de `shortestPath` | ✅ consulta 10 + painel › Recomendação |
| Algoritmo de grafos | ✅ Jaccard (nº 9), centralidade de grau (nº 11), `allShortestPaths` (nº 12) |
| Comparação nos 10 critérios | ✅ `docs/02` |
| Conclusão crítica | ✅ `docs/02` §3 |

---

## Roteiro da demonstração ao vivo (~11 min)

Antes de começar: `python servidor.py` já rodando, Neo4j Browser em outra aba,
e duas janelas do navegador em `http://localhost:5000` — uma normal (para o
cliente) e uma anônima (para o admin), porque cada perfil tem a sua sessão.

### 0. Abertura pela Loja — 1,5 min · login como `CLI-001` / `cliente123`
- A primeira impressão é de **loja**, não de console de banco.
- Mostrar os "Recomendados para você" e dizer: *"por trás é a consulta 9 das 10
  obrigatórias, com o id do cliente logado"*.
- Adicionar um produto recomendado ao carrinho, abrir o carrinho e **finalizar a
  compra**. Voltar ao início: **as recomendações mudaram**, porque a compra
  virou uma aresta `:COMPROU` e o Jaccard foi recalculado.
- Mencionar que o carrinho é a aresta `:ADICIONOU_AO_CARRINHO`, criada sem
  nenhuma migração (gancho para o critério "flexibilidade" no final).
- (Opcional) Sair e entrar como um cliente de outro perfil (ex.: `CLI-004`,
  Casa Conectada) para mostrar recomendações de outras categorias.

### 0b. Painel da loja — 1 min · login como admin
- Abrir **Clientes**, clicar em `CLI-001`: a compra que acabou de ser feita já
  aparece, junto com os clientes de gosto parecido e as recomendações.
- Abrir **Ver consulta Cypher desta tela**: *o cliente nunca vê isso; o gestor
  vê exatamente a consulta que gerou cada número*.

### 1. Modelo — 1,5 min · painel › Modelo e volumetria
- Mostrar o diagrama da topologia (é o slide que estava vazio no Trabalho I).
- Falar as **duas decisões de modelagem opostas e deliberadas**:
  - `data`/`quantidade` ficaram **na aresta** `:COMPROU` → atributos da ligação,
    sem nó de passagem.
  - `Avaliacao` virou **nó** → tem identidade própria e vai receber outras arestas
    (resposta, denúncia). *No Neo4j, uma aresta não pode ser alvo de outra aresta.*
- Rolar até a volumetria: **~1.680 registros**, bem acima dos 500 exigidos.

### 2. CRUD — 2 min · painel › Operações CRUD
- Inserir `CLI-999` com uma compra → voltar a Modelo e volumetria e mostrar o total subindo.
- Atualizar o preço de um produto → apontar que o `SET` criou a propriedade
  `atualizado_em`, **que não existia em nenhum nó da base**: esquema flexível, sem
  `ALTER TABLE`.
- Remover `CLI-999` com `DETACH DELETE` → mostrar quantas arestas foram junto e
  explicar que `DELETE` puro falharia num nó com relacionamentos.

### 3. Consultas — 3 min · painel › As 10 consultas
- Abrir o bloco **"Executar todas de uma vez"** e clicar em **Rodar as 12 consultas**: prova que tudo
  funciona e dá o panorama em uma tela só.
- Depois executar uma de cada tipo com calma:
  - **nº 3** (simples) → propriedades da aresta lidas na mesma travessia.
  - **nº 5** (múltiplos critérios) → três filtros de naturezas diferentes:
    propriedade do nó de origem (`perfil`), do nó de destino (`preco`) e **da
    aresta** (`data`). Esse último não tem equivalente direto no relacional.
  - **nº 7** (agregação) → `COUNT`/`SUM` nativos, nada calculado na aplicação.

### 4. Recursos avançados — 2,5 min · painel › Recomendação e caminhos
- **Recomendação:** digitar `CLI-001` → mostrar as três tabelas na ordem: o que já
  comprou, os 5 vizinhos mais afins (com % de Jaccard), e os produtos
  recomendados. Fechar o raciocínio: *"o perfil do CLI-001 é X, e os produtos
  recomendados são da mesma família — o grafo descobriu isso sozinho, sem nenhuma
  regra codificada"*.
- **shortestPath:** `CLI-001` → `CLI-050` → mostrar o grafo do caminho desenhado.
  Dizer que são dois clientes que nunca se viram, ligados por uma cadeia de
  consumo que o SGBD encontrou sozinho.

### 5. Comparação e conclusão — 1 min · painel › Comparação e conclusão
- Mostrar a tabela dos 10 critérios rolando rápido.
- Parar no **SQL × Cypher lado a lado**: 4 JOINs + subconsulta contra 1 padrão de
  caminho. É o slide que mais convence.
- Fechar com a conclusão: **Neo4j para recomendação, relacional para faturamento,
  persistência poliglota na prática.**

---

## Perguntas prováveis da banca (e respostas curtas)

**"Neo4j não é eventualmente consistente como os outros NoSQL?"**
Não. O Neo4j oferece transações ACID completas. Ele é a exceção dentro do NoSQL —
por isso escolher grafos aqui não significou abrir mão de consistência.

**"E se a base crescer para milhões de clientes?"**
A recomendação continua custando o mesmo, porque só visita a vizinhança do
cliente. O problema seria outro: sharding horizontal de um grafo denso é difícil,
porque cortar o grafo transforma travessias em saltos de rede. É a principal
desvantagem do modelo e por isso a arquitetura proposta é poliglota.

**"Por que não usar o GDS (Graph Data Science) para a similaridade?"**
O GDS tem `nodeSimilarity` pronto, mas é um plugin, e no AuraDB Free ele não está
disponível. Jaccard foi implementado em Cypher puro — a fórmula
`|A∩B| / |A∪B|` é exatamente o que as cláusulas `WITH` da consulta 9 calculam.
Isso também mostra que a travessia multi-salto sustenta o algoritmo sem biblioteca
externa.

**"Isso não é só um banco? Cadê o sistema?"**
O enunciado pede "um sistema de banco de dados" e o que precisa rodar é o Neo4j
populado executando CRUD, as 10 consultas e os recursos avançados. A interface
web (HTML, CSS e JavaScript) é a camada de demonstração: ela chama uma API em
Flask, que consome o banco via driver oficial — cada botão dispara Cypher real,
e o Cypher fica visível na tela ao lado do resultado. O navegador nunca recebe
as credenciais do banco nem envia Cypher livre: ele só escolhe qual operação
pré-definida o servidor executa. A **loja** mostra o lado do cliente final, como
um e-commerce comum, sem nada técnico; o **painel do administrador** mostra o lado
do gestor, e lá nenhuma consulta fica escondida, porque é ela que está sendo avaliada.

**"A data está na aresta — como vocês fariam um pedido com vários itens?"**
Aí a modelagem mudaria: entraria um nó `Pedido` com `(Cliente)-[:REALIZOU]->(Pedido)-[:CONTEM {quantidade}]->(Produto)`,
porque o pedido passa a ter identidade (número, status, frete, endereço). É o
mesmo critério que usamos para promover `Avaliacao` a nó. Para o escopo deste
trabalho — um motor de recomendação — o fato relevante é "este cliente comprou
este produto", e o nó `Pedido` só acrescentaria um salto a toda travessia.

---

## Divisão sugerida entre os dois apresentadores

| Parte | Quem |
|---|---|
| Problema, justificativa e modelagem (seções 1–2) | Apresentador A |
| Demonstração ao vivo: CRUD e consultas (seções 2–3) | Apresentador B |
| Recursos avançados: recomendação e shortestPath (seção 4) | Apresentador A |
| Comparação e conclusão (seção 5) | Apresentador B |
