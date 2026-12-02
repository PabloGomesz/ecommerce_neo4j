"""Conexao com o Neo4j (credenciais no .env)."""

import os
from pathlib import Path

from dotenv import load_dotenv
from neo4j import GraphDatabase
from neo4j.time import Date, DateTime, Duration, Time

load_dotenv(Path(__file__).parent / ".env")

URI_PADRAO = os.getenv("NEO4J_URI", "neo4j+s://SEU_ID.databases.neo4j.io")
USUARIO_PADRAO = os.getenv("NEO4J_USERNAME", "neo4j")
SENHA_PADRAO = os.getenv("NEO4J_PASSWORD", "")
DATABASE_PADRAO = os.getenv("NEO4J_DATABASE", "neo4j")


def normalizar(valor):
    # datas do neo4j viram texto pro json
    if isinstance(valor, (Date, DateTime, Time, Duration)):
        return str(valor)
    if isinstance(valor, list):
        return [normalizar(v) for v in valor]
    if isinstance(valor, dict):
        return {k: normalizar(v) for k, v in valor.items()}
    return valor


def criar_driver(uri=None, usuario=None, senha=None):
    # o AuraDB derruba conexao parada, isso evita "defunct connection"
    return GraphDatabase.driver(
        uri or URI_PADRAO,
        auth=(usuario or USUARIO_PADRAO, senha or SENHA_PADRAO),
        liveness_check_timeout=30,
        max_connection_lifetime=240,
    )


def executar(driver, cypher, parametros=None, database=None):
    """Roda a consulta e devolve lista de dicts."""
    registros, _, _ = driver.execute_query(
        cypher, parametros or {}, database_=database or DATABASE_PADRAO
    )
    return [normalizar(registro.data()) for registro in registros]
