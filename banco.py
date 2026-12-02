"""Driver unico do Neo4j usado pelo servidor."""

import conexao

_driver = None


def driver():
    global _driver
    if _driver is None:
        _driver = conexao.criar_driver()
    return _driver


def reconectar():
    global _driver
    if _driver is not None:
        _driver.close()
    _driver = None
    driver().verify_connectivity()


def consultar(cypher, parametros=None):
    return conexao.executar(driver(), cypher, parametros)


def mascarar(uri):
    # esconde parte do id da instancia
    host = uri.split("://")[-1].split("/")[0]
    if "." in host:
        identificador, dominio = host.split(".", 1)
        return f"{identificador[:4]}***.{dominio}"
    return host


def status():
    total = consultar("MATCH (n) RETURN count(n) AS n")[0]["n"]
    return {
        "servidor": mascarar(conexao.URI_PADRAO),
        "base": conexao.DATABASE_PADRAO,
        "nos": total,
    }
