# Motor de Recomendação para E-commerce com Neo4j

**Trabalho II — Banco de Dados Aplicado a Grafos**
8º semestre · Ciência da Computação · IFRS
Alan Schwade e Pablo Gomes

Implementação prática do sistema proposto no Trabalho I: uma base Neo4j modelada
como grafo de consumo, com carga de dados, CRUD, as 10 consultas obrigatórias em
Cypher e um motor de recomendação por filtragem colaborativa — tudo demonstrável
ao vivo por uma interface web.

---

## Como executar

### 1. Criar o banco

**Opção A — AuraDB Free (nuvem, recomendado):**
1. Acesse [console.neo4j.io](https://console.neo4j.io) e crie uma conta gratuita.
2. **New Instance → AuraDB Free**.
3. Salve o arquivo `.txt` de credenciais que aparece no popup — ele não é exibido
   de novo.
4. Espere o status ficar **Running** (~2 min).

**Opção B — Neo4j Desktop (local):** a URI passa a ser `bolt://localhost:7687`.

### 2. Configurar as credenciais

```bash
cd ecommerce_neo4j
copy .env.example .env      # Windows   (cp .env.example .env no Linux/Mac)
```

Edite o `.env` com os dados do passo anterior:

```
NEO4J_URI=neo4j+s://xxxxxxxx.databases.neo4j.io
NEO4J_USERNAME=xxxxxxxx
NEO4J_PASSWORD=sua_senha
NEO4J_DATABASE=xxxxxxxx
```

> O `.env` está no `.gitignore`. As credenciais nunca entram no código-fonte.

**Cuidados com o AuraDB:**
- Nas instâncias novas, usuário e nome da base são o **ID da instância**
  (`xxxxxxxx`), não `neo4j`. Se a base estiver errada, o erro é `DatabaseNotFound`.
- Copie a URI com a tradução automática do navegador **desligada**: ela troca
  `databases` por "bases de dados" e a URI deixa de funcionar.
- Se aparecer `self-signed certificate in certificate chain`, algum antivírus
  ou proxy está inspecionando conexões seguras. Use `neo4j+ssc://` em vez de
  `neo4j+s://` (ou desative a inspeção de HTTPS do antivírus).

### 3. Instalar as dependências

```bash
pip install -r requirements.txt
```

### 4. Popular a base

```bash
python popular_banco.py
```

O script apaga a base anterior, cria as constraints e carrega ~1.680 registros,
imprimindo a conferência de volumetria no final.

### 5. Subir a interface

```bash
python servidor.py
```

Abra `http://localhost:5000` no navegador. Você cai na tela de login:

| Perfil | Usuário | Senha | Vai para |
|---|---|---|---|
| Cliente | `CLI-001` a `CLI-100` | `cliente123` | **Loja** (`/loja`) |
| Administrador | `ADMIN_USUARIO` do `.env` | `ADMIN_SENHA` do `.env` | **Painel** (`/admin`) |

Também dá para **criar uma conta** na tela de login: ela vira um novo nó
`:Cliente` (`CLI-101`, `CLI-102`, …).

---

## Os dois perfis

**Cliente — a loja.** Parece um e-commerce comum, sem nenhum texto técnico:
vitrine com "Recomendados para você" (filtragem colaborativa com Jaccard),
catálogo com busca, departamentos, filtros e ordenação, página de produto com
avaliações e "quem comprou também comprou", carrinho e **Minha conta** (meus
pedidos, minhas avaliações, meus dados e troca de senha). O cliente pode
avaliar o que comprou. O carrinho é guardado no próprio grafo:

```
(:Cliente)-[:ADICIONOU_AO_CARRINHO {quantidade, adicionado_em}]->(:Produto)
```

Ao **finalizar a compra**, cada aresta do carrinho vira uma aresta
`:COMPROU {data, quantidade}` numa única transação. Como a recomendação lê
`:COMPROU`, ela muda na hora — bom momento para mostrar na apresentação.
Conta nova, sem compras, vê os mais vendidos até a primeira compra.

**Administrador — o painel.** Menu lateral com dois grupos. Cada tela tem um
bloco recolhível **"Ver consulta Cypher desta tela"** mostrando como os dados
foram buscados. A conexão com o Neo4j (servidor, base, nº de nós e o botão
**Reconectar**) fica discreta no rodapé do menu.

*Loja* — a gestão do e-commerce:

- **Visão geral** — faturamento, vendas, ticket médio, faturamento por
  departamento, mais vendidos e últimas vendas.
- **Produtos** — catálogo com vendas e avaliações, busca, filtro e edição de
  preço direto na tabela (ícone de lápis ao passar o mouse na linha).
- **Clientes** — lista com total gasto; clicar num cliente mostra as compras,
  os clientes com gosto parecido e as recomendações dele.
- **Vendas** — vendas mais recentes, com busca.

*Banco de dados · Trabalho II* — as seções técnicas:

1. **Modelo e Volumetria** — diagrama da topologia e volumetria real da base.
2. **Operações CRUD** — inserção (`MERGE`), atualização (`SET`) e remoção
   (`DETACH DELETE`), com o Cypher visível ao lado de cada formulário.
3. **As 10 Consultas** — com finalidade e resultado esperado, e um teste de
   sanidade que executa as 12 de uma vez.
4. **Recomendação e Caminhos** — Jaccard passo a passo e `shortestPath`
   desenhado.
5. **Comparação e Conclusão** — os 10 critérios, SQL × Cypher e a conclusão.

## Arquitetura

```
navegador (HTML + CSS + JS)  ──fetch /api/*──▶  servidor.py (Flask)  ──Cypher──▶  Neo4j
```

- O navegador não fala com o Neo4j direto: as credenciais ficariam expostas no
  JavaScript. Nenhuma rota aceita Cypher livre vindo do navegador.
- Login com sessão assinada (cookie `HttpOnly`). As senhas dos clientes ficam
  no nó `:Cliente` como hash (`senha_hash`), nunca em texto.
- `/api/loja/*` só responde a cliente logado, e o id do cliente vem da sessão,
  não da URL — um cliente não enxerga o carrinho de outro.
- `/api/admin/*` só responde ao administrador.

## Estrutura do projeto

| Arquivo | O que faz |
|---|---|
| `popular_banco.py` | Gera e carrega a massa de dados no Neo4j (com as senhas dos clientes) |
| `servidor.py` | Páginas, API JSON e controle de acesso por perfil |
| `autenticacao.py` | Login de cliente e admin, cadastro de conta, hash de senha |
| `loja.py` | Cypher da loja: catálogo, recomendações, carrinho, finalizar compra |
| `admin.py` | Cypher do painel: indicadores, produtos, clientes, vendas, volumetria, CRUD, recomendação, caminhos |
| `banco.py` | Driver único do Neo4j usado pelo servidor |
| `frontend/paginas/` | `login.html`, `loja.html`, `admin.html` |
| `frontend/css/` | `base.css` (tema), `componentes.css` (botões, tabelas…), `login.css`, `loja.css`, `layout.css` e `admin.css` (painel) |
| `frontend/js/comum/` | `api.js` (único ponto de HTTP), `ui.js` (utilitários de tela), `icones.js` (ícones SVG) e `categorias.js` (nomes dos departamentos) |
| `frontend/js/login.js` | Tela de login e cadastro |
| `frontend/js/loja/` | `main.js` (navegação), `vitrine.js`, `produto.js`, `carrinho.js`, `conta.js`, `avaliacao.js`, `produtos.js` (cards), `carrinho-estado.js` |
| `frontend/js/admin/` | `main.js` (menu e conexão), `cypher.js` (bloco "ver consulta" e tabelas) e um módulo por tela em `abas/` |
| `consultas.py` | As 10 consultas obrigatórias + 2 extras, com finalidade e resultado esperado |
| `conexao.py` | Conexão com o Neo4j e normalização dos tipos temporais |
| `exportar_cypher.py` | Gera o `consultas.cypher` a partir do `consultas.py` |
| `consultas.cypher` | Consultas prontas para colar no Neo4j Browser (plano B da apresentação) |
| `docs/01-modelagem.md` | Justificativa das decisões de modelagem e estratégia de armazenamento |
| `docs/02-comparacao-e-conclusao.md` | Neo4j × relacional nos 10 critérios + conclusão crítica |
| `docs/03-roteiro-apresentacao.md` | Checklist de entrega, roteiro da demo e perguntas prováveis da banca |

---

## O modelo

```
Cliente ──:COMPROU {data, quantidade}──▶ Produto ──:PERTENCE_A──▶ Categoria
   │                                        ▲    └──:FABRICADO_POR──▶ Marca
   └──:AVALIOU──▶ Avaliacao ──:SOBRE────────┘
```

**5 tipos de nó** (`Cliente`, `Produto`, `Avaliacao`, `Categoria`, `Marca`) e
**5 tipos de aresta** na carga. A loja acrescenta uma sexta,
`:ADICIONOU_AO_CARRINHO`, sem nenhuma migração — exemplo prático do critério
"flexibilidade" da comparação. As justificativas de cada escolha estão em
[`docs/01-modelagem.md`](docs/01-modelagem.md).

### Volume carregado

| Entidade | Quantidade |
|---|---|
| `Cliente` | 100 nós |
| `Produto` | 100 nós |
| `Avaliacao` | ~250 nós |
| `Categoria` | 10 nós |
| `Marca` | 20 nós |
| `:COMPROU` | ~500 arestas |
| Demais arestas | ~700 |
| **Total** | **~1.680 registros** (mínimo exigido: 500) |

---

## Recursos do Neo4j exercitados

- **Cypher** em todas as operações.
- **`shortestPath`** e **`allShortestPaths`** entre dois clientes.
- **Similaridade de Jaccard** implementada em Cypher puro (sem o plugin GDS, que
  não está disponível no AuraDB Free).
- **Centralidade de grau** com alcance de segundo grau.
- **Constraints de unicidade** e índices de apoio.
- **Tipos temporais nativos** (`date`) em vez de datas como texto.
- **Agregações nativas** (`count`, `sum`, `avg`, `min`, `max`) — nada é calculado
  na aplicação.
