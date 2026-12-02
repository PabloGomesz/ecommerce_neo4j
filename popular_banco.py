"""Gera os dados de exemplo e grava no Neo4j."""

import random
import sys
from datetime import date, timedelta

from autenticacao import SENHA_PADRAO_CLIENTE, gerar_hash
from conexao import criar_driver, DATABASE_PADRAO, URI_PADRAO

# semente fixa pra base sair sempre igual
random.seed(42)


# Categorias e marcas
CATEGORIAS = [
    {"id": "CAT-01", "label": "Notebooks"},
    {"id": "CAT-02", "label": "Smartphones"},
    {"id": "CAT-03", "label": "Perifericos"},
    {"id": "CAT-04", "label": "Hardware"},
    {"id": "CAT-05", "label": "Monitores"},
    {"id": "CAT-06", "label": "Audio"},
    {"id": "CAT-07", "label": "Redes"},
    {"id": "CAT-08", "label": "Smart Home"},
    {"id": "CAT-09", "label": "Armazenamento"},
    {"id": "CAT-10", "label": "Acessorios"},
]

MARCAS = [
    {"id": "MAR-01", "label": "Dell"},
    {"id": "MAR-02", "label": "Lenovo"},
    {"id": "MAR-03", "label": "Samsung"},
    {"id": "MAR-04", "label": "Apple"},
    {"id": "MAR-05", "label": "Logitech"},
    {"id": "MAR-06", "label": "Razer"},
    {"id": "MAR-07", "label": "HyperX"},
    {"id": "MAR-08", "label": "Corsair"},
    {"id": "MAR-09", "label": "ASUS"},
    {"id": "MAR-10", "label": "Acer"},
    {"id": "MAR-11", "label": "LG"},
    {"id": "MAR-12", "label": "Sony"},
    {"id": "MAR-13", "label": "JBL"},
    {"id": "MAR-14", "label": "TP-Link"},
    {"id": "MAR-15", "label": "Intelbras"},
    {"id": "MAR-16", "label": "Kingston"},
    {"id": "MAR-17", "label": "SanDisk"},
    {"id": "MAR-18", "label": "Xiaomi"},
    {"id": "MAR-19", "label": "Redragon"},
    {"id": "MAR-20", "label": "AMD"},
]


# Produtos (10 por categoria)
CATALOGO_BASE = {
    "CAT-01": ("Equipamento",
               ["Notebook Pro 15", "Ultrabook Air 14", "Notebook Gamer Nitro",
                "Notebook Studio 16", "Chromebook Edu"],
               ["MAR-01", "MAR-02", "MAR-04", "MAR-09", "MAR-10"], (2400, 8900)),
    "CAT-02": ("Equipamento",
               ["Smartphone Galaxy S", "Smartphone Pro Max", "Smartphone Note 14",
                "Smartphone Edge", "Smartphone Ultra"],
               ["MAR-03", "MAR-04", "MAR-18"], (1100, 6800)),
    "CAT-03": ("Acessorio",
               ["Mouse Sem Fio", "Mouse Gamer RGB", "Teclado Mecanico",
                "Teclado Compacto", "Webcam Full HD"],
               ["MAR-05", "MAR-06", "MAR-07", "MAR-08", "MAR-19"], (120, 750)),
    "CAT-04": ("Componente",
               ["Processador Ryzen 7", "Placa de Video RTX", "Memoria RAM 16GB",
                "Placa-Mae ATX", "Fonte Modular 750W"],
               ["MAR-08", "MAR-09", "MAR-16", "MAR-20"], (320, 4200)),
    "CAT-05": ("Equipamento",
               ["Monitor 24 IPS", "Monitor Gamer 144Hz", "Monitor Ultrawide 29",
                "Monitor 4K Studio", "Monitor Curvo 27"],
               ["MAR-01", "MAR-03", "MAR-09", "MAR-10", "MAR-11"], (680, 3200)),
    "CAT-06": ("Acessorio",
               ["Headset Gamer 7.1", "Fone Bluetooth ANC", "Caixa de Som Portatil",
                "Microfone Condensador", "Soundbar Dolby"],
               ["MAR-05", "MAR-07", "MAR-12", "MAR-13", "MAR-18"], (150, 1800)),
    "CAT-07": ("Equipamento",
               ["Roteador Wi-Fi 6", "Switch Gigabit 8P", "Repetidor Mesh",
                "Access Point Dual Band", "Placa de Rede PCIe"],
               ["MAR-09", "MAR-14", "MAR-15"], (140, 1200)),
    "CAT-08": ("Equipamento",
               ["Camera Wi-Fi Full HD", "Lampada Smart RGB", "Tomada Inteligente",
                "Fechadura Digital", "Sensor de Presenca"],
               ["MAR-14", "MAR-15", "MAR-18"], (75, 950)),
    "CAT-09": ("Componente",
               ["SSD NVMe 1TB", "SSD SATA 480GB", "HD Externo 2TB",
                "Pen Drive USB 3.2 128GB", "Cartao MicroSD 256GB"],
               ["MAR-03", "MAR-16", "MAR-17"], (90, 850)),
    "CAT-10": ("Acessorio",
               ["Hub USB-C 7 em 1", "Mousepad Extended", "Suporte Articulado",
                "Mochila Executiva", "Carregador GaN 65W"],
               ["MAR-01", "MAR-02", "MAR-05", "MAR-18", "MAR-19"], (60, 420)),
}

marca_por_id = {m["id"]: m["label"] for m in MARCAS}

produtos = []
prod_idx = 1
for cat_id, (tipo_prod, nomes_base, marcas_cat, (p_min, p_max)) in CATALOGO_BASE.items():
    for i in range(10):
        nome_modelo = nomes_base[i % len(nomes_base)]
        marca_id = marcas_cat[i % len(marcas_cat)]
        geracao = "Gen 2" if i >= len(nomes_base) else "Gen 1"
        produtos.append({
            "id": f"PROD-{prod_idx:03d}",
            "label": f"{nome_modelo} {marca_por_id[marca_id]} {geracao}",
            "tipo": tipo_prod,
            "preco": round(random.uniform(p_min, p_max), 2),
            "cat_id": cat_id,
            "marca_id": marca_id,
        })
        prod_idx += 1


# Clientes
PRIMEIROS_NOMES = [
    "Lucas", "Mariana", "Pedro", "Juliana", "Gabriel", "Fernanda", "Rafael",
    "Camila", "Matheus", "Beatriz", "Thiago", "Larissa", "Bruno", "Amanda",
    "Felipe", "Leticia", "Gustavo", "Patricia", "Rodrigo", "Aline",
]
SOBRENOMES = [
    "Silva", "Santos", "Oliveira", "Souza", "Pereira", "Costa", "Rodrigues",
    "Almeida", "Nascimento", "Lima", "Araujo", "Fernandes", "Carvalho", "Gomes",
    "Martins", "Rocha", "Ribeiro", "Alves", "Monteiro", "Mendes",
]

# categorias que cada perfil costuma comprar
PERFIS_CATEGORIAS = {
    "Gamer": ["CAT-03", "CAT-04", "CAT-05", "CAT-06"],
    "Tech": ["CAT-01", "CAT-02", "CAT-04", "CAT-09"],
    "Escritorio": ["CAT-01", "CAT-05", "CAT-03", "CAT-10"],
    "Casa Conectada": ["CAT-07", "CAT-08", "CAT-02", "CAT-06"],
    "Audio e Video": ["CAT-06", "CAT-05", "CAT-09", "CAT-10"],
}
TIPOS_CLIENTE = ["PF", "PF", "PF", "VIP", "PJ"]
perfis_lista = list(PERFIS_CATEGORIAS.keys())

clientes = []
for i in range(1, 101):
    k = i - 1
    nome = f"{PRIMEIROS_NOMES[k % 20]} {SOBRENOMES[(k * 3 + k // 20) % 20]}"
    clientes.append({
        "id": f"CLI-{i:03d}",
        "label": nome,
        "tipo": random.choice(TIPOS_CLIENTE),
        "perfil": perfis_lista[k % len(perfis_lista)],
    })


# Compras
prods_por_cat = {}
for p in produtos:
    prods_por_cat.setdefault(p["cat_id"], []).append(p["id"])

preco_por_produto = {p["id"]: p["preco"] for p in produtos}

compras = []
DATA_INICIO = date(2026, 1, 5)
for c in clientes:
    qtd_compras = random.randint(4, 6)
    cats_afinidade = PERFIS_CATEGORIAS[c["perfil"]]
    escolhidos = set()

    while len(escolhidos) < qtd_compras:
        if random.random() < 0.78:
            # maioria dentro do perfil
            cat_sorteada = random.choice(cats_afinidade)
            pid = random.choice(prods_por_cat[cat_sorteada])
        else:
            # um pouco de compra aleatoria
            pid = random.choice(produtos)["id"]
        escolhidos.add(pid)

    for pid in sorted(escolhidos):
        compras.append({
            "cliente_id": c["id"],
            "produto_id": pid,
            "data": (DATA_INICIO + timedelta(days=random.randint(0, 300))).isoformat(),
            "quantidade": random.choices([1, 2, 3], weights=[70, 20, 10])[0],
        })


# Avaliacoes (so de quem comprou)
COMENTARIOS = {
    5: ["Superou as expectativas.", "Excelente custo-beneficio.", "Chegou antes do prazo."],
    4: ["Bom produto, recomendo.", "Atende bem ao que promete.", "Gostei, so o frete demorou."],
    3: ["Mediano para o preco.", "Funciona, mas esperava mais.", "Qualidade razoavel."],
    2: ["Veio com defeito leve.", "Nao corresponde a descricao."],
    1: ["Produto chegou danificado.", "Nao recomendo."],
}

avaliacoes = []
ava_idx = 1
for compra in compras:
    if random.random() >= 0.50:
        continue
    nota = random.choices([1, 2, 3, 4, 5], weights=[3, 7, 20, 35, 35])[0]
    data_compra = date.fromisoformat(compra["data"])
    avaliacoes.append({
        "id": f"AVA-{ava_idx:03d}",
        "cliente_id": compra["cliente_id"],
        "produto_id": compra["produto_id"],
        "nota": nota,
        "comentario": random.choice(COMENTARIOS[nota]),
        "data": (data_compra + timedelta(days=random.randint(2, 30))).isoformat(),
    })
    ava_idx += 1


# Gravacao no Neo4j
LABELS_COM_ID_UNICO = ["Cliente", "Produto", "Categoria", "Marca", "Avaliacao"]


def popular():
    driver = criar_driver()
    try:
        driver.verify_connectivity()
    except Exception as erro:
        print("Nao foi possivel conectar ao Neo4j.")
        print(f"  URI configurada: {URI_PADRAO}")
        print(f"  Erro: {erro}")
        print("\nConfira o arquivo .env (copie de .env.example) e se a instancia")
        print("do AuraDB esta com status 'Running'.")
        sys.exit(1)

    with driver.session(database=DATABASE_PADRAO) as s:
        print("1/7  Limpando a base anterior...")
        s.run("MATCH (n) DETACH DELETE n")

        print("2/7  Criando constraints de unicidade (tambem geram indice)...")
        for label in LABELS_COM_ID_UNICO:
            s.run(
                f"CREATE CONSTRAINT constraint_{label.lower()}_id IF NOT EXISTS "
                f"FOR (n:{label}) REQUIRE n.id IS UNIQUE"
            )
        # indices pros filtros mais usados
        s.run("CREATE INDEX idx_produto_preco IF NOT EXISTS FOR (p:Produto) ON (p.preco)")
        s.run("CREATE INDEX idx_cliente_perfil IF NOT EXISTS FOR (c:Cliente) ON (c.perfil)")

        print(f"3/7  Inserindo {len(CATEGORIAS)} Categorias e {len(MARCAS)} Marcas...")
        s.run("UNWIND $rows AS row CREATE (:Categoria {id: row.id, label: row.label})",
              rows=CATEGORIAS)
        s.run("UNWIND $rows AS row CREATE (:Marca {id: row.id, label: row.label})",
              rows=MARCAS)

        print(f"4/7  Inserindo {len(produtos)} Produtos + :PERTENCE_A + :FABRICADO_POR...")
        s.run("""
            UNWIND $rows AS row
            MATCH (cat:Categoria {id: row.cat_id})
            MATCH (mar:Marca     {id: row.marca_id})
            CREATE (p:Produto {id: row.id, label: row.label,
                               tipo: row.tipo, preco: row.preco})
            CREATE (p)-[:PERTENCE_A]->(cat)
            CREATE (p)-[:FABRICADO_POR]->(mar)
        """, rows=produtos)

        print(f"5/7  Inserindo {len(clientes)} Clientes "
              f"(senha de acesso a loja: {SENHA_PADRAO_CLIENTE})...")
        # senha guardada como hash
        for c in clientes:
            c["senha_hash"] = gerar_hash(SENHA_PADRAO_CLIENTE)
        s.run("""
            UNWIND $rows AS row
            CREATE (:Cliente {id: row.id, label: row.label, tipo: row.tipo,
                              perfil: row.perfil, senha_hash: row.senha_hash})
        """, rows=clientes)

        print(f"6/7  Inserindo {len(compras)} arestas :COMPROU...")
        s.run("""
            UNWIND $rows AS row
            MATCH (c:Cliente {id: row.cliente_id})
            MATCH (p:Produto {id: row.produto_id})
            CREATE (c)-[:COMPROU {data: date(row.data), quantidade: row.quantidade}]->(p)
        """, rows=compras)

        print(f"7/7  Inserindo {len(avaliacoes)} Avaliacoes (+ :AVALIOU e :SOBRE)...")
        s.run("""
            UNWIND $rows AS row
            MATCH (c:Cliente {id: row.cliente_id})
            MATCH (p:Produto {id: row.produto_id})
            CREATE (a:Avaliacao {id: row.id, nota: row.nota,
                                 comentario: row.comentario, data: date(row.data)})
            CREATE (c)-[:AVALIOU]->(a)
            CREATE (a)-[:SOBRE]->(p)
        """, rows=avaliacoes)

        print("\n--- Conferencia da carga -------------------------------------")
        nos = s.run("""
            MATCH (n) RETURN labels(n)[0] AS entidade, count(n) AS qtd
            ORDER BY qtd DESC
        """).data()
        rels = s.run("""
            MATCH ()-[r]->() RETURN type(r) AS relacionamento, count(r) AS qtd
            ORDER BY qtd DESC
        """).data()

        total_nos = sum(linha["qtd"] for linha in nos)
        total_rels = sum(linha["qtd"] for linha in rels)

        print("Nos (vertices):")
        for linha in nos:
            print(f"   {linha['entidade']:<12} {linha['qtd']:>5}")
        print("Relacionamentos (arestas):")
        for linha in rels:
            print(f"   {linha['relacionamento']:<14} {linha['qtd']:>5}")
        print(f"\nTotal: {total_nos} nos + {total_rels} arestas = "
              f"{total_nos + total_rels} registros.")
        print("Minimo exigido pelo enunciado: 500 registros. "
              f"{'OK' if total_nos + total_rels >= 500 else 'ABAIXO DO MINIMO'}")
        print("--------------------------------------------------------------")

    driver.close()
    print("\nCarga concluida. Agora rode:  python servidor.py")
    print(f"Login de cliente: CLI-001 a CLI-100, senha {SENHA_PADRAO_CLIENTE}")


if __name__ == "__main__":
    popular()
