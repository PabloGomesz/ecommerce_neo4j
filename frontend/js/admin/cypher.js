// mostra o cypher usado em cada tela e outras funções do painel

import { el, mostrar } from "../comum/ui.js";
import { icone } from "../comum/icones.js";

// consultas é uma lista de { titulo, cypher }
export function mostrarCypher(container, consultas) {
  mostrar(container, el("details", { class: "expansor expansor--cypher" },
    el("summary", {}, icone("codigo"), "Ver consulta Cypher desta tela"),
    consultas.map(({ titulo, cypher }) => el("div", { class: "cypher" },
      titulo && el("p", { class: "cypher__titulo" }, titulo),
      el("pre", { class: "codigo" }, el("code", {}, cypher))))));
}

// busca o texto nos campos passados
export function filtrarPorTexto(registros, texto, campos) {
  const termo = texto.trim().toLocaleLowerCase("pt-BR");
  if (!termo) return registros;
  return registros.filter((r) =>
    campos.some((c) => String(r[c] ?? "").toLocaleLowerCase("pt-BR").includes(termo)));
}

// ex: 2025-03-14 vira 14/03/2025
export function dataBr(iso) {
  if (!iso) return "—";
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

// tabela com colunas definidas, com aoClicar as linhas ficam clicáveis
export function tabelaDe(registros, colunas, { vazio = "Nada encontrado.", aoClicar } = {}) {
  if (!registros.length) return el("p", { class: "texto-suave vazio" }, vazio);
  const linhas = registros.map((registro) => {
    const linha = el("tr", { class: aoClicar ? "clicavel" : null, tabindex: aoClicar ? "0" : null },
      colunas.map((c) => el("td", { class: c.numero ? "numero" : null }, c.valor(registro))));
    if (aoClicar) {
      linha.addEventListener("click", () => aoClicar(registro, linha));
      linha.addEventListener("keydown", (e) => { if (e.key === "Enter") aoClicar(registro, linha); });
    }
    return linha;
  });
  return el("div", { class: "tabela-rolavel" },
    el("table", { class: "tabela" },
      el("thead", {}, el("tr", {}, colunas.map((c) =>
        el("th", { scope: "col", class: c.numero ? "numero" : null }, c.titulo)))),
      el("tbody", {}, linhas)));
}
