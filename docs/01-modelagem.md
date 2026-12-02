# Modelagem e estratégia de armazenamento

> Atende ao item **"Ajustes e complemento da modelagem"** do Trabalho II: o Trabalho I
> listou os nós e arestas, mas não explicou **por que** foram essas as escolhas.

---

## 1. Topologia final

```
                    ┌─────────────┐
                    │  Categoria  │  id, label
                    └──────▲──────┘
                           │ :PERTENCE_A
┌───────────┐  :COMPROU    │
│  Cliente  │──────────────┤
│           │ {data,       │
│ id, label │  quantidade} │
│ tipo,     │       ┌──────┴──────┐   :FABRICADO_POR   ┌─────────┐
│ perfil    │       │   Produto   │───────────────────▶│  Marca  │
└─────┬─────┘       │ id, label   │                    │id, label│
      │             │ tipo, preco │                    └─────────┘
      │ :AVALIOU    └──────▲──────┘
      │                   │ :SOBRE
      │          ┌────────┴────────┐
      └─────────▶│    Avaliacao    │  id, nota, comentario, data
                 └─────────────────┘
```

**5 tipos de nó** · **5 tipos de aresta**

---

## 2. Por que Categoria e Marca são nós, e não propriedades de Produto

A alternativa óbvia seria guardar `categoria: "Notebooks"` e `marca: "Dell"` como
strings dentro do nó `Produto`. Foi descartada por três motivos:

1. **Travessia em vez de varredura.** Com a categoria como nó, dois produtos da
   mesma categoria ficam a exatamente **2 saltos** um do outro
   (`(p1)-[:PERTENCE_A]->(cat)<-[:PERTENCE_A]-(p2)`). Com a categoria como string,
   a mesma pergunta vira uma varredura do catálogo comparando texto. Isso importa
   diretamente para o sistema: é o que permite recomendar por **conteúdo**
   (produtos parecidos) e não só por **comportamento** (quem comprou também
   comprou).

2. **Ponto de agregação natural.** A consulta 8 (ticket médio por categoria)
   agrupa pelo nó. Se a categoria fosse texto repetido em 100 produtos, qualquer
   erro de digitação ("Periféricos" × "Perifericos") criaria um grupo fantasma.
   Como nó com `id` único e constraint, a categoria é uma entidade, não um rótulo
   solto.

3. **Extensibilidade.** Categoria vai ganhar hierarquia
   (`(Periféricos)-[:SUBCATEGORIA_DE]->(Informática)`) e marca vai ganhar
   fabricante, país e linha de produto. Entidades que crescem precisam ser nós.

> **Regra aplicada:** o que você precisa *atravessar*, *agrupar* ou *expandir no
> futuro* vira nó. O que apenas *descreve* um nó vira propriedade.

---

## 3. Por que `data` e `quantidade` ficam na aresta `:COMPROU`

São atributos **da ligação**, não do cliente nem do produto. A data não pertence
ao cliente (ele compra em várias datas) nem ao produto (ele é vendido em várias
datas) — ela só faz sentido no encontro dos dois.

Mantendo esses dados na aresta:

- **Um salto entrega o fato comercial completo.** `(c)-[r:COMPROU]->(p)` já traz
  cliente, produto, data e quantidade. No relacional isso seria uma tabela
  associativa `item_pedido` e mais um JOIN em toda consulta que tocasse o assunto.
- **O filtro por data acontece durante a travessia**, descartando caminhos antes
  de expandir (ver consulta 5), em vez de filtrar depois de montar o resultado.
- **O grafo não ganha um nó intermediário sem identidade própria.** Um nó
  `Compra` com apenas duas propriedades e dois relacionamentos seria um nó de
  passagem: dobra o número de saltos de toda travessia de recomendação sem
  oferecer nada em troca.

---

## 4. Por que `Avaliacao` é nó, e não uma aresta `:AVALIOU {nota}`

Esta é a decisão **oposta** à anterior, e de propósito — o contraste entre as duas
é o ponto central da justificativa de modelagem.

| | `:COMPROU {data, quantidade}` | `Avaliacao` como nó |
|---|---|---|
| A relação tem identidade própria? | Não | **Sim** — tem `id`, é citável, moderável |
| Vai se ligar a outras entidades? | Não | **Sim** — respostas, denúncias, fotos, votos de utilidade |
| Quantos atributos carrega? | 2 escalares | nota, comentário, data, e crescendo |
| Precisa ser alvo de outra aresta? | Não | **Sim** — `(resposta)-[:RESPONDE]->(avaliacao)` |

Uma aresta no Neo4j **não pode ser alvo de outra aresta**. No instante em que o
e-commerce quiser que um usuário curta ou responda uma avaliação, uma aresta
`:AVALIOU {nota}` teria de ser refatorada em nó — migração de dados em produção.
Promover a avaliação a nó já na modelagem evita esse custo.

> **Regra aplicada:** quando a relação só descreve a ligação, ela é aresta. Quando
> ela é uma entidade do negócio por direito próprio, vira nó. É a reificação
> deliberada de um relacionamento.

---

## 5. Estratégia de armazenamento

### Chaves e índices

```cypher
CREATE CONSTRAINT FOR (n:Cliente)   REQUIRE n.id IS UNIQUE
CREATE CONSTRAINT FOR (n:Produto)   REQUIRE n.id IS UNIQUE
CREATE CONSTRAINT FOR (n:Categoria) REQUIRE n.id IS UNIQUE
CREATE CONSTRAINT FOR (n:Marca)     REQUIRE n.id IS UNIQUE
CREATE CONSTRAINT FOR (n:Avaliacao) REQUIRE n.id IS UNIQUE

CREATE INDEX FOR (p:Produto) ON (p.preco)
CREATE INDEX FOR (c:Cliente) ON (c.perfil)
```

A constraint de unicidade **também cria o índice** usado para *entrar* no grafo.
Esse é o ponto técnico a destacar na apresentação: o índice serve só para achar o
nó inicial. Depois disso, a travessia usa **adjacência livre de índice** — cada nó
guarda o ponteiro físico para seus vizinhos, e saltar custa O(1) por aresta,
independentemente do tamanho da base.

Os dois índices extras (`preco`, `perfil`) cobrem os filtros das consultas 4, 5 e 6.

### Tipos de dado

Datas são gravadas como **tipo temporal nativo** (`date(row.data)`), não como
string. Isso permite comparação e aritmética de datas corretas
(`r.data >= date('2026-03-01')`) em vez de comparação lexicográfica de texto.

### Volume carregado

| Entidade | Quantidade | Equivalente relacional |
|---|---|---|
| `Cliente` | 100 nós | tabela `cliente` |
| `Produto` | 100 nós | tabela `produto` |
| `Avaliacao` | ~250 nós | tabela `avaliacao` |
| `Categoria` | 10 nós | tabela `categoria` |
| `Marca` | 20 nós | tabela `marca` |
| `:COMPROU` | ~500 arestas | tabela associativa `item_pedido` |
| `:PERTENCE_A` / `:FABRICADO_POR` | 100 + 100 | chaves estrangeiras em `produto` |
| `:AVALIOU` / `:SOBRE` | ~250 + ~250 | chaves estrangeiras em `avaliacao` |

**Total: ~1.680 registros**, contra o mínimo de 500 exigido pelo enunciado.

### Distribuição dos dados (por que não é aleatório puro)

Cada cliente recebe um **perfil de consumo** (Gamer, Tech, Escritório, Casa
Conectada, Áudio e Vídeo) e **78% das compras caem nas categorias desse perfil**.
Os 22% restantes são ruído intencional.

Isso não é enfeite: com compras 100% aleatórias, o índice de Jaccard entre
quaisquer dois clientes tende a zero e o motor de recomendação devolve resultados
sem sentido na apresentação. O viés por perfil cria **comunidades reais** no
grafo, que é justamente o que a filtragem colaborativa precisa encontrar. A seed
é fixa (`random.seed(42)`), então a base é reprodutível.

---

## 6. Correções pendentes nos slides do Trabalho I

| Slide | Problema | Correção |
|---|---|---|
| Dados Armazenados | `Cliente (i(id, label, tipo, perfil)` — parêntese duplicado | `Cliente (id, label, tipo, perfil)` |
| Modelo Inicial | **Slide vazio**, sem o diagrama | Usar o diagrama da seção 1 (a aba 1 do app gera essa imagem pronta para captura) |
| Principais Operações | Cita só Inserção, Atualização e Consultas | Acrescentar **Remoção (DELETE / DETACH DELETE)** |
| Dados Armazenados | Não menciona `Avaliacao` | Acrescentar o 5º nó e as arestas `:AVALIOU` / `:SOBRE` |
