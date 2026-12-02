// aba 3: as 10 consultas (mais 2 extras), o cypher fica no servidor

import { admin as api } from "../../comum/api.js";
import { $, mostrar, tabela, mensagem, executarCom, preencherSelect } from "../../comum/ui.js";

let todas = [];

const rotulo = (c) => `${String(c.numero).padStart(2, "0")}. [${c.tipo}] ${c.titulo}`;

function disponiveis() {
  return $("#consulta-extras").checked ? todas : todas.slice(0, 10);
}

function consultaEscolhida() {
  return todas.find((c) => String(c.numero) === $("#consulta-escolha").value);
}

function preencherLista() {
  preencherSelect($("#consulta-escolha"), disponiveis(), {
    valor: (c) => String(c.numero),
    rotulo,
  });
  exibirConsulta();
}

function exibirConsulta() {
  const consulta = consultaEscolhida();
  if (!consulta) return;
  $("#consulta-finalidade").textContent = `Finalidade: ${consulta.finalidade}`;
  $("#consulta-resultado-esperado").textContent = `Resultado esperado: ${consulta.resultado}`;
  $("#consulta-cypher").textContent = consulta.cypher;
  mostrar($("#consulta-saida"));
}

async function iniciar() {
  todas = await api.consultas();
  preencherLista();

  $("#consulta-extras").addEventListener("change", preencherLista);
  $("#consulta-escolha").addEventListener("change", exibirConsulta);

  $("#consulta-executar").addEventListener("click", (evento) =>
    executarCom({ botao: evento.currentTarget, container: $("#consulta-saida") }, async () => {
      const dados = await api.executarConsulta(consultaEscolhida().numero);
      if (!dados.length) {
        return mensagem("alerta",
          "A consulta não retornou resultados. Confira se a base foi populada com python popular_banco.py.");
      }
      return [mensagem("sucesso", `${dados.length} registro(s) retornado(s).`), tabela(dados)];
    }));

  $("#consulta-sanidade").addEventListener("click", (evento) =>
    executarCom({ botao: evento.currentTarget, container: $("#consulta-sanidade-saida") },
      async () => tabela(await api.testeDeSanidade())));
}

export default { iniciar };
