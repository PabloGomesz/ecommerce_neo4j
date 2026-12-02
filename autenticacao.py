"""Login de clientes e do admin."""

import hmac
import os

from werkzeug.security import check_password_hash, generate_password_hash

import banco

# senha dos clientes gerados no popular_banco.py
SENHA_PADRAO_CLIENTE = "cliente123"

ADMIN_USUARIO = os.getenv("ADMIN_USUARIO", "admin")
ADMIN_SENHA = os.getenv("ADMIN_SENHA", "")

PERFIS = ["Gamer", "Tech", "Escritorio", "Casa Conectada", "Audio e Video"]


def gerar_hash(senha):
    return generate_password_hash(senha)


def autenticar(usuario, senha):
    """Devolve papel, id e nome, ou None se errar."""
    usuario = usuario.strip()

    if usuario.lower() == ADMIN_USUARIO.lower():
        # sem ADMIN_SENHA no .env ninguem entra
        if ADMIN_SENHA and hmac.compare_digest(senha.encode(), ADMIN_SENHA.encode()):
            return {"papel": "admin", "id": ADMIN_USUARIO, "nome": "Administrador"}
        return None

    registro = banco.consultar(
        "MATCH (c:Cliente {id: $id}) "
        "RETURN c.id AS id, c.label AS nome, c.senha_hash AS senha_hash",
        {"id": usuario.upper()},
    )
    if not registro or not registro[0]["senha_hash"]:
        return None
    if not check_password_hash(registro[0]["senha_hash"], senha):
        return None
    return {"papel": "cliente", "id": registro[0]["id"], "nome": registro[0]["nome"]}


def alterar_senha(cliente_id, senha_atual, senha_nova):
    registro = banco.consultar(
        "MATCH (c:Cliente {id: $id}) RETURN c.senha_hash AS senha_hash", {"id": cliente_id})
    if not registro or not check_password_hash(registro[0]["senha_hash"] or "", senha_atual):
        return False
    banco.consultar("MATCH (c:Cliente {id: $id}) SET c.senha_hash = $hash",
                    {"id": cliente_id, "hash": gerar_hash(senha_nova)})
    return True


def cadastrar_cliente(nome, senha, perfil):
    # pega o proximo codigo livre (CLI-101, CLI-102...)
    resultado = banco.consultar("""
        OPTIONAL MATCH (existente:Cliente)
        WITH coalesce(max(toInteger(substring(existente.id, 4))), 0) + 1 AS numero
        WITH 'CLI-' + CASE WHEN numero < 1000
                           THEN right('00' + toString(numero), 3)
                           ELSE toString(numero) END AS novo_id
        CREATE (c:Cliente {id: novo_id, label: $nome, tipo: 'PF', perfil: $perfil,
                           senha_hash: $senha_hash, criado_em: date()})
        RETURN c.id AS id, c.label AS nome
    """, {"nome": nome, "perfil": perfil, "senha_hash": gerar_hash(senha)})
    return {"papel": "cliente", **resultado[0]}
