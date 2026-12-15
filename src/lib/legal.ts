// Textos da Política de privacidade e dos Termos de uso (LGPD, Lei 13.709/2018).
//
// RASCUNHO: revisar com um advogado antes de tratar como versão final. Os textos
// ficam aqui, como dados, para as páginas /privacidade e /termos e para os testes.
//
// Sem imports, para rodar com `node --test`.

/** Data da versão em vigor, mostrada no topo das duas páginas. */
export const VERSAO_TEXTOS_LEGAIS = "14/12/2026";

/**
 * Quem responde pelo Ofício. Só o nome e a cidade: o CPF do dono nunca aparece
 * nas páginas. Quando houver CNPJ, ele entra aqui com o OK do dono.
 */
export const RESPONSAVEL = {
  nome: "José Willames Santos da Costa",
  cidade: "Maceió/AL",
};

export type SecaoLegal = { titulo: string; paragrafos: string[] };

export const POLITICA_DE_PRIVACIDADE: SecaoLegal[] = [
  {
    titulo: "1. Quem somos",
    paragrafos: [
      "O Ofício é um aplicativo para prestadores de serviço organizarem clientes, orçamentos, contratos, recibos e estoque. Esta política explica quais dados pessoais o Ofício trata, para quê e como você exerce os seus direitos, conforme a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018).",
      `O Ofício é mantido por ${RESPONSAVEL.nome}, de ${RESPONSAVEL.cidade}.`,
    ],
  },
  {
    titulo: "2. Os dois papéis do Ofício",
    paragrafos: [
      "Sobre os dados da sua conta e da sua empresa, o Ofício é o controlador: decide como esses dados são usados para oferecer o serviço.",
      "Sobre os dados dos seus clientes que você cadastra no app, quem decide é você, prestador de serviço, que é o controlador. O Ofício é o operador: guarda e processa esses dados só para você usar o app, seguindo as suas instruções.",
    ],
  },
  {
    titulo: "3. Que dados tratamos",
    paragrafos: [
      "Da sua conta: nome, e-mail, senha (guardada de forma cifrada, ninguém consegue lê-la) e o ofício que você escolheu.",
      "Da sua empresa: razão social, CPF ou CNPJ, telefone, endereço, logo, assinatura, dados bancários e chave Pix, que entram nos seus documentos.",
      "Dos seus clientes: nome, telefone, e-mail, CPF ou CNPJ, endereço, observações, orçamentos, serviços e documentos emitidos.",
      "Do uso do app: datas de cadastro e de acesso, necessárias para a segurança da conta e para o período de teste.",
    ],
  },
  {
    titulo: "4. Para que usamos",
    paragrafos: [
      "Para criar e manter a sua conta, mostrar os seus dados no app, gerar orçamentos, contratos e recibos com a sua marca, controlar o período de teste e a assinatura, dar suporte quando você pedir e proteger o serviço contra uso indevido.",
      "Não vendemos dados pessoais e não usamos os dados dos seus clientes para propaganda.",
    ],
  },
  {
    titulo: "5. Base legal",
    paragrafos: [
      "Dados da conta e da empresa: execução do contrato de uso do app (art. 7º, V, da LGPD) e, para segurança e prevenção de fraudes, legítimo interesse (art. 7º, IX).",
      "Dados dos seus clientes: você, como controlador, é responsável por ter uma base legal para cadastrá-los, como a execução do serviço que você presta a eles.",
      "Dados que a lei obriga a guardar: cumprimento de obrigação legal (art. 7º, II).",
    ],
  },
  {
    titulo: "6. Com quem compartilhamos",
    paragrafos: [
      "Os dados ficam guardados num serviço de banco de dados e hospedagem na nuvem contratado pelo Ofício. Esses servidores podem ficar fora do Brasil; nesse caso, a transferência segue o art. 33 da LGPD, com fornecedores que adotam proteção adequada.",
      "Fora isso, só compartilhamos dados quando a lei ou uma autoridade exigir, ou quando você mesmo envia um documento, por exemplo pelo WhatsApp.",
    ],
  },
  {
    titulo: "7. Quem dentro do Ofício pode ver os dados",
    paragrafos: [
      "Cada empresa só vê os próprios dados: o banco bloqueia o acesso de uma empresa aos dados de outra.",
      "A administração do Ofício tem acesso técnico a todas as contas e só o usa para suporte que você pediu, para resolver falhas, para segurança ou por obrigação legal.",
    ],
  },
  {
    titulo: "8. Por quanto tempo guardamos",
    paragrafos: [
      "Enquanto a sua conta existir. Se você pedir a exclusão, apagamos a conta, a empresa e os dados dos seus clientes em até 30 dias, menos o que a lei nos obrigar a guardar, que fica separado e só pelo prazo legal.",
      "Antes de excluir, você pode baixar uma cópia dos seus dados em Configurações.",
    ],
  },
  {
    titulo: "9. Segurança",
    paragrafos: [
      "Usamos conexão cifrada (HTTPS), senha guardada de forma cifrada, separação dos dados de cada empresa no próprio banco e arquivos de logo e assinatura privados. Nenhum sistema é totalmente imune; se acontecer um incidente que possa trazer risco a você, avisamos você e a Autoridade Nacional de Proteção de Dados (ANPD), como a lei manda.",
    ],
  },
  {
    titulo: "10. Os seus direitos",
    paragrafos: [
      "Você pode, a qualquer momento: confirmar se tratamos seus dados, acessar e baixar uma cópia, corrigir dados errados, pedir a exclusão, pedir informação sobre com quem compartilhamos, e revogar consentimentos quando houver (art. 18 da LGPD).",
      "Para baixar seus dados, use Configurações > Seus dados. Para os outros pedidos, fale com a gente pelo WhatsApp indicado abaixo. Respondemos em até 15 dias.",
      "Se um cliente seu pedir algo sobre os dados dele, o pedido é para você, que é o controlador. Você pode corrigir ou apagar o cadastro dele no próprio app.",
      "Você também pode reclamar na ANPD (gov.br/anpd).",
    ],
  },
  {
    titulo: "11. Cookies e armazenamento no aparelho",
    paragrafos: [
      "O Ofício guarda no seu navegador só o necessário para funcionar: a sessão de login e a preferência de tema claro ou escuro. Não usamos cookies de propaganda.",
    ],
  },
  {
    titulo: "12. Menores de idade",
    paragrafos: ["O Ofício é para profissionais maiores de 18 anos."],
  },
  {
    titulo: "13. Mudanças nesta política",
    paragrafos: [
      "Quando a política mudar, atualizamos a data no topo e avisamos no app se a mudança for importante.",
    ],
  },
];

export const TERMOS_DE_USO: SecaoLegal[] = [
  {
    titulo: "1. O que é o Ofício",
    paragrafos: [
      "O Ofício é um aplicativo para prestadores de serviço organizarem clientes, orçamentos, contratos, recibos e estoque. Ao criar a conta, você concorda com estes termos e com a Política de privacidade.",
    ],
  },
  {
    titulo: "2. Quem pode usar",
    paragrafos: [
      "O cadastro é só para clientes convidados e maiores de 18 anos. Cada conta é pessoal: guarde a sua senha e não a compartilhe. Se alguém da sua equipe precisar usar, peça um acesso próprio para essa pessoa.",
    ],
  },
  {
    titulo: "3. Período de teste e assinatura",
    paragrafos: [
      "Novas contas podem ter um período de teste gratuito. Depois do fim do teste, sem assinatura, a conta fica só para leitura: você continua vendo e baixando os seus dados, mas não cria coisas novas. Preço e forma de pagamento são combinados pelo WhatsApp.",
    ],
  },
  {
    titulo: "4. As suas responsabilidades",
    paragrafos: [
      "Você é responsável pelas informações que cadastra, pelos documentos que emite e por ter autorização ou outra base legal para cadastrar os dados dos seus clientes.",
      "Não use o Ofício para atividades ilegais, para enviar mensagens em massa sem consentimento ou para tentar acessar dados de outras contas.",
    ],
  },
  {
    titulo: "5. Documentos e cálculos",
    paragrafos: [
      "Orçamentos, contratos e recibos são gerados a partir do que você preenche; confira antes de enviar. O recibo do Ofício não substitui a nota fiscal.",
      "A calculadora de imposto mostra estimativas para ajudar a decidir. Ela não é consultoria contábil: confirme com um contador antes de mudar de regime.",
    ],
  },
  {
    titulo: "6. Disponibilidade",
    paragrafos: [
      "Trabalhamos para o app ficar no ar o tempo todo, mas podem acontecer paradas para manutenção ou por falhas de fornecedores. Recomendamos baixar uma cópia dos seus dados de vez em quando, em Configurações > Seus dados.",
    ],
  },
  {
    titulo: "7. Cancelamento",
    paragrafos: [
      "Você pode deixar de usar o Ofício quando quiser e pedir a exclusão da conta. Podemos suspender contas que descumprirem estes termos, avisando antes sempre que possível.",
    ],
  },
  {
    titulo: "8. Limite de responsabilidade",
    paragrafos: [
      "O Ofício não responde por decisões tomadas só com base nos cálculos do app, nem por dados preenchidos errado. Nada nestes termos tira direitos que você tem pelo Código de Defesa do Consumidor quando ele se aplicar.",
    ],
  },
  {
    titulo: "9. Mudanças e foro",
    paragrafos: [
      "Quando estes termos mudarem, atualizamos a data no topo e avisamos no app se a mudança for importante. Fica eleito o foro de Maceió/AL, sem prejuízo do foro do seu domicílio quando a lei garantir.",
    ],
  },
];

/** Mensagem que abre no WhatsApp para pedidos sobre dados pessoais. */
export const MENSAGEM_PEDIDO_DE_DADOS =
  "Olá, quero fazer um pedido sobre os meus dados no Ofício (LGPD): ";

/** Mensagem que abre no WhatsApp para pedir a exclusão da conta. */
export function mensagemExcluirConta(email: string | null | undefined): string {
  const conta = email ? ` A conta é a do e-mail ${email}.` : "";
  return `Olá, quero excluir a minha conta do Ofício e os dados dela.${conta}`;
}

/** Nome do arquivo da cópia dos dados: oficio-meus-dados-AAAA-MM-DD.json */
export function nomeArquivoMeusDados(hoje: Date = new Date()): string {
  const aaaa = hoje.getFullYear();
  const mm = String(hoje.getMonth() + 1).padStart(2, "0");
  const dd = String(hoje.getDate()).padStart(2, "0");
  return `oficio-meus-dados-${aaaa}-${mm}-${dd}.json`;
}
