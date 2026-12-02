// ids de clientes e produtos, ficam em cache até a base mudar

import { admin as api } from "../comum/api.js";
import { el, mostrar } from "../comum/ui.js";

let cache = null;

export async function listasDeIds() {
  cache ??= api.ids().catch((erro) => { cache = null; throw erro; });
  return cache;
}

export function invalidarIds() {
  cache = null;
}

// sugestões dos campos de cliente
export async function atualizarSugestoesDeClientes() {
  const { clientes } = await listasDeIds();
  mostrar(document.getElementById("lista-clientes"),
    clientes.map((c) => el("option", { value: c.id }, c.nome)));
}
