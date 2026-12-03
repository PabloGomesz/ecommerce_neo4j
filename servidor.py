"""Servidor Flask: paginas e API da loja e do admin."""

import mimetypes
import os
import secrets
from functools import wraps
from pathlib import Path

from flask import Flask, jsonify, redirect, request, send_from_directory, session
from neo4j.exceptions import DriverError, Neo4jError
from werkzeug.exceptions import HTTPException

import admin
import autenticacao
import banco
import loja
from consultas import TODAS

PASTA_FRONTEND = Path(__file__).parent / "frontend"
POR_PAGINA = 12

# no windows o .js as vezes sai como text/plain
mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("text/css", ".css")

app = Flask(__name__, static_folder=None)
app.json.sort_keys = False  # mantem a ordem das colunas
# sem SECRET_KEY no .env a sessao cai quando o servidor reinicia
app.secret_key = os.getenv("SECRET_KEY") or secrets.token_hex(32)
app.config.update(SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE="Lax")


# Erros (sempre voltam como json)
class ErroDeRequisicao(Exception):
    def __init__(self, mensagem, codigo=400):
        super().__init__(mensagem)
        self.codigo = codigo


@app.errorhandler(ErroDeRequisicao)
def tratar_erro_requisicao(erro):
    return jsonify(erro=str(erro)), erro.codigo


def resposta_de_erro(mensagem_cliente, mensagem_admin, erro, codigo):
    # admin ve o detalhe, cliente so a mensagem
    if (session.get("usuario") or {}).get("papel") == "admin":
        return jsonify(erro=mensagem_admin, detalhe=str(erro)[:500]), codigo
    return jsonify(erro=mensagem_cliente), codigo


@app.errorhandler(DriverError)
def tratar_sem_conexao(erro):
    # erro de conexao
    return resposta_de_erro("Não foi possível concluir agora. Tente novamente em instantes.",
                            "Falha de conexão com o Neo4j.", erro, 503)


@app.errorhandler(Neo4jError)
def tratar_erro_neo4j(erro):
    return resposta_de_erro("Não foi possível concluir agora. Tente novamente.",
                            "O Neo4j recusou a consulta.", erro, 500)


@app.errorhandler(Exception)
def tratar_erro_inesperado(erro):
    if isinstance(erro, HTTPException):  # ex: 404
        return erro
    app.logger.exception(erro)
    return resposta_de_erro("Algo deu errado. Tente novamente.",
                            "Erro inesperado no servidor.", erro, 500)


def corpo_json():
    return request.get_json(silent=True) or {}


def texto_obrigatorio(dados, campo, rotulo=None):
    valor = str(dados.get(campo, "")).strip()
    if not valor:
        raise ErroDeRequisicao(f"Preencha o campo {rotulo or campo}.")
    return valor


def inteiro_positivo(valor, rotulo):
    try:
        numero = int(valor)
    except (TypeError, ValueError):
        raise ErroDeRequisicao(f"{rotulo} inválida.")
    if not 1 <= numero <= 99:
        raise ErroDeRequisicao(f"{rotulo} deve ficar entre 1 e 99.")
    return numero


# Sessao
DESTINO_POR_PAPEL = {"cliente": "/loja", "admin": "/admin"}


def usuario_logado():
    return session.get("usuario")


def exigir_papel(papel):
    # 401 sem login, 403 papel errado
    def decorador(rota):
        @wraps(rota)
        def protegida(*args, **kwargs):
            usuario = usuario_logado()
            if not usuario:
                return jsonify(erro="Sua sessão expirou. Entre novamente."), 401
            if usuario["papel"] != papel:
                return jsonify(erro="Acesso não permitido para este perfil."), 403
            return rota(*args, **kwargs)
        return protegida
    return decorador


def cliente_id():
    return usuario_logado()["id"]


def iniciar_sessao(usuario):
    session.clear()
    session["usuario"] = usuario
    return jsonify({**usuario, "destino": DESTINO_POR_PAPEL[usuario["papel"]]})


# Paginas
def pagina(nome):
    return send_from_directory(PASTA_FRONTEND / "paginas", f"{nome}.html")


@app.get("/")
def raiz():
    usuario = usuario_logado()
    return redirect(DESTINO_POR_PAPEL[usuario["papel"]] if usuario else "/login")


@app.get("/login")
def pagina_login():
    usuario = usuario_logado()
    return redirect(DESTINO_POR_PAPEL[usuario["papel"]]) if usuario else pagina("login")


@app.get("/loja")
def pagina_loja():
    usuario = usuario_logado()
    if not usuario or usuario["papel"] != "cliente":
        return redirect("/login")
    return pagina("loja")


@app.get("/admin")
def pagina_admin():
    usuario = usuario_logado()
    if not usuario or usuario["papel"] != "admin":
        return redirect("/login")
    return pagina("admin")


@app.get("/css/<path:arquivo>")
def arquivos_css(arquivo):
    return send_from_directory(PASTA_FRONTEND / "css", arquivo)


@app.get("/js/<path:arquivo>")
def arquivos_js(arquivo):
    return send_from_directory(PASTA_FRONTEND / "js", arquivo)


# Login
@app.post("/api/login")
def login():
    dados = corpo_json()
    usuario = autenticacao.autenticar(
        texto_obrigatorio(dados, "usuario", "usuário"),
        texto_obrigatorio(dados, "senha", "senha"),
    )
    if not usuario:
        raise ErroDeRequisicao("Usuário ou senha incorretos.", 401)
    return iniciar_sessao(usuario)


@app.post("/api/cadastro")
def cadastro():
    dados = corpo_json()
    nome = texto_obrigatorio(dados, "nome", "nome")
    senha = texto_obrigatorio(dados, "senha", "senha")
    perfil = dados.get("perfil")
    if len(senha) < 6:
        raise ErroDeRequisicao("A senha precisa ter pelo menos 6 caracteres.")
    if perfil not in autenticacao.PERFIS:
        raise ErroDeRequisicao("Escolha um perfil de interesse.")
    return iniciar_sessao(autenticacao.cadastrar_cliente(nome, senha, perfil)), 201


@app.post("/api/logout")
def logout():
    session.clear()
    return jsonify(ok=True)


@app.get("/api/sessao")
def sessao():
    usuario = usuario_logado()
    if not usuario:
        return jsonify(erro="Sem sessão."), 401
    return jsonify(usuario)


# Loja
@app.get("/api/loja/filtros")
@exigir_papel("cliente")
def loja_filtros():
    return jsonify(loja.opcoes_filtro())


@app.get("/api/loja/catalogo")
@exigir_papel("cliente")
def loja_catalogo():
    args = request.args
    try:
        filtros = {
            "categorias": args.getlist("categoria"),
            "marcas": args.getlist("marca"),
            "preco_min": float(args.get("preco_min") or 0),
            "preco_max": float(args.get("preco_max") or 1e12),
            "busca": args.get("busca", "").strip(),
        }
        pagina_atual = int(args.get("pagina", 0))
    except ValueError:
        raise ErroDeRequisicao("Filtros inválidos.")
    return jsonify(loja.catalogo(filtros, args.get("ordem", ""), pagina_atual, POR_PAGINA))


@app.get("/api/loja/recomendacoes")
@exigir_papel("cliente")
def loja_recomendacoes():
    itens = loja.recomendacoes(cliente_id())
    if itens:
        return jsonify(tipo="personalizada", itens=itens)
    # conta nova, sem compras ainda
    return jsonify(tipo="populares", itens=loja.mais_vendidos())


@app.get("/api/loja/carrinho")
@exigir_papel("cliente")
def loja_carrinho():
    return jsonify(loja.carrinho(cliente_id()))


@app.post("/api/loja/carrinho")
@exigir_papel("cliente")
def loja_adicionar():
    dados = corpo_json()
    produto = texto_obrigatorio(dados, "produto", "produto")
    quantidade = inteiro_positivo(dados.get("quantidade", 1), "Quantidade")
    if not loja.adicionar_ao_carrinho(cliente_id(), produto, quantidade):
        raise ErroDeRequisicao("Produto não encontrado.", 404)
    return jsonify(loja.carrinho(cliente_id())), 201


@app.patch("/api/loja/carrinho/<produto>")
@exigir_papel("cliente")
def loja_alterar_quantidade(produto):
    quantidade = inteiro_positivo(corpo_json().get("quantidade"), "Quantidade")
    if not loja.alterar_quantidade(cliente_id(), produto, quantidade):
        raise ErroDeRequisicao("Este produto não está no carrinho.", 404)
    return jsonify(loja.carrinho(cliente_id()))


@app.delete("/api/loja/carrinho/<produto>")
@exigir_papel("cliente")
def loja_remover(produto):
    loja.remover_do_carrinho(cliente_id(), produto)
    return jsonify(loja.carrinho(cliente_id()))


@app.post("/api/loja/carrinho/finalizar")
@exigir_papel("cliente")
def loja_finalizar():
    itens = loja.finalizar_compra(cliente_id())
    if not itens:
        raise ErroDeRequisicao("Seu carrinho está vazio.")
    return jsonify(itens=itens, total=round(sum(i["subtotal"] for i in itens), 2))


@app.get("/api/loja/produtos/<produto_id>")
@exigir_papel("cliente")
def loja_produto(produto_id):
    detalhe = loja.produto(produto_id)
    if detalhe is None:
        raise ErroDeRequisicao("Produto não encontrado.", 404)
    return jsonify(detalhe)


# Minha conta
@app.get("/api/loja/conta")
@exigir_papel("cliente")
def loja_conta():
    return jsonify(loja.dados_da_conta(cliente_id()))


@app.patch("/api/loja/conta")
@exigir_papel("cliente")
def loja_atualizar_conta():
    dados = corpo_json()
    nome = texto_obrigatorio(dados, "nome", "nome")
    perfil = dados.get("perfil")
    if perfil not in autenticacao.PERFIS:
        raise ErroDeRequisicao("Escolha um interesse da lista.")
    atualizado = loja.atualizar_dados(cliente_id(), nome, perfil)
    session["usuario"] = {**usuario_logado(), "nome": atualizado["nome"]}
    return jsonify(atualizado)


@app.post("/api/loja/conta/senha")
@exigir_papel("cliente")
def loja_alterar_senha():
    dados = corpo_json()
    atual = texto_obrigatorio(dados, "senha_atual", "senha atual")
    nova = texto_obrigatorio(dados, "senha_nova", "nova senha")
    if len(nova) < 6:
        raise ErroDeRequisicao("A nova senha precisa ter pelo menos 6 caracteres.")
    if not autenticacao.alterar_senha(cliente_id(), atual, nova):
        raise ErroDeRequisicao("A senha atual não confere.", 400)
    return jsonify(ok=True)


@app.get("/api/loja/pedidos")
@exigir_papel("cliente")
def loja_pedidos():
    return jsonify(loja.meus_pedidos(cliente_id()))


@app.get("/api/loja/avaliacoes")
@exigir_papel("cliente")
def loja_minhas_avaliacoes():
    return jsonify(loja.minhas_avaliacoes(cliente_id()))


@app.post("/api/loja/avaliacoes")
@exigir_papel("cliente")
def loja_avaliar():
    dados = corpo_json()
    produto = texto_obrigatorio(dados, "produto", "produto")
    try:
        nota = int(dados.get("nota"))
    except (TypeError, ValueError):
        raise ErroDeRequisicao("Escolha de 1 a 5 estrelas.")
    if not 1 <= nota <= 5:
        raise ErroDeRequisicao("Escolha de 1 a 5 estrelas.")
    comentario = str(dados.get("comentario", "")).strip()[:500]
    if not loja.avaliar(cliente_id(), produto, nota, comentario):
        raise ErroDeRequisicao("Você só pode avaliar produtos que comprou, uma vez cada.")
    return jsonify(ok=True), 201


# Admin
@app.get("/api/admin/status")
@exigir_papel("admin")
def admin_status():
    return jsonify(banco.status())


@app.post("/api/admin/reconectar")
@exigir_papel("admin")
def admin_reconectar():
    banco.reconectar()
    return jsonify(banco.status())


@app.get("/api/admin/visao-geral")
@exigir_papel("admin")
def admin_visao_geral():
    return jsonify(admin.visao_geral())


@app.get("/api/admin/produtos")
@exigir_papel("admin")
def admin_produtos():
    return jsonify(admin.produtos())


@app.get("/api/admin/clientes")
@exigir_papel("admin")
def admin_clientes():
    return jsonify(admin.clientes())


@app.get("/api/admin/vendas")
@exigir_papel("admin")
def admin_vendas():
    return jsonify(admin.vendas())


@app.get("/api/admin/volumetria")
@exigir_papel("admin")
def admin_volumetria():
    return jsonify(admin.volumetria())


@app.get("/api/admin/ids")
@exigir_papel("admin")
def admin_ids():
    return jsonify(admin.listar_ids())


@app.post("/api/admin/clientes")
@exigir_papel("admin")
def admin_inserir_cliente():
    dados = corpo_json()
    resultado = admin.inserir_cliente({
        "id": texto_obrigatorio(dados, "id", "ID do cliente").upper(),
        "label": texto_obrigatorio(dados, "nome", "nome"),
        "tipo": texto_obrigatorio(dados, "tipo", "tipo"),
        "perfil": texto_obrigatorio(dados, "perfil", "perfil"),
        "prod_id": texto_obrigatorio(dados, "produto", "produto"),
        "qtd": inteiro_positivo(dados.get("quantidade", 1), "Quantidade"),
    })
    if not resultado:
        raise ErroDeRequisicao("Produto não encontrado.", 404)
    return jsonify(resultado), 201


@app.patch("/api/admin/produtos/<produto_id>/preco")
@exigir_papel("admin")
def admin_atualizar_preco(produto_id):
    try:
        preco = float(corpo_json().get("preco"))
    except (TypeError, ValueError):
        raise ErroDeRequisicao("Preço inválido.")
    if preco <= 0:
        raise ErroDeRequisicao("O preço deve ser maior que zero.")
    resultado = admin.atualizar_preco(produto_id, preco)
    if not resultado:
        raise ErroDeRequisicao("Produto não encontrado.", 404)
    return jsonify(resultado)


@app.delete("/api/admin/clientes/<id_cliente>")
@exigir_papel("admin")
def admin_remover_cliente(id_cliente):
    resultado = admin.remover_cliente(id_cliente)
    if not resultado:
        raise ErroDeRequisicao("Cliente não encontrado.", 404)
    return jsonify(resultado[0])


CONSULTAS_POR_NUMERO = {c["numero"]: c for c in TODAS}


@app.get("/api/admin/consultas")
@exigir_papel("admin")
def admin_listar_consultas():
    return jsonify(TODAS)


@app.post("/api/admin/consultas/<int:numero>/executar")
@exigir_papel("admin")
def admin_executar_consulta(numero):
    consulta = CONSULTAS_POR_NUMERO.get(numero)
    if consulta is None:
        raise ErroDeRequisicao("Consulta inexistente.", 404)
    return jsonify(banco.consultar(consulta["cypher"]))


@app.post("/api/admin/consultas/sanidade")
@exigir_papel("admin")
def admin_teste_de_sanidade():
    linhas = []
    for c in TODAS:
        try:
            qtd = len(banco.consultar(c["cypher"]))
            situacao = "OK" if qtd else "VAZIO"
        except Neo4jError as erro:
            qtd, situacao = 0, f"ERRO: {str(erro)[:80]}"
        linhas.append({"#": c["numero"], "Tipo": c["tipo"], "Consulta": c["titulo"],
                       "Linhas": qtd, "Status": situacao})
    return jsonify(linhas)


@app.get("/api/admin/recomendacao/<id_cliente>")
@exigir_papel("admin")
def admin_recomendacao(id_cliente):
    analise = admin.analise_recomendacao(id_cliente)
    if analise is None:
        raise ErroDeRequisicao(f"Cliente {id_cliente} não encontrado.", 404)
    return jsonify(analise)


@app.get("/api/admin/caminho")
@exigir_papel("admin")
def admin_caminho():
    origem = texto_obrigatorio(request.args, "origem", "cliente de origem")
    destino = texto_obrigatorio(request.args, "destino", "cliente de destino")
    try:
        max_saltos = int(request.args.get("max_saltos", 8))
    except ValueError:
        raise ErroDeRequisicao("Máximo de saltos inválido.")
    if not 2 <= max_saltos <= 10:
        raise ErroDeRequisicao("O máximo de saltos deve ficar entre 2 e 10.")
    return jsonify(admin.caminho_mais_curto(origem, destino, max_saltos))

@app.get("/admin/grafo")
def pagina_admin_grafo():
    usuario = usuario_logado()
    if not usuario or usuario["papel"] != "admin":
        return redirect("/login")
    return pagina("grafo")

@app.get("/api/admin/grafo")
@exigir_papel("admin")
def admin_grafo():
    tipos = request.args.getlist("tipo")
    cliente = request.args.get("cliente", "").strip()
    try:
        limite = int(request.args.get("limite", 300))
    except ValueError:
        raise ErroDeRequisicao("Limite inválido.")
    return jsonify(admin.grafo(tipos=tipos, cliente_id=cliente, limite=limite))

if __name__ == "__main__":
    if not autenticacao.ADMIN_SENHA:
        print("Aviso: ADMIN_SENHA nao definida no .env - o painel admin fica fechado.")
    print("Abra http://localhost:5000 no navegador.")
    app.run(debug=True, port=5000)
