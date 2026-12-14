# Copy da página inicial

Análise feita em 13/12/2026 sobre `src/routes/index.tsx`, `src/components/dia-rolagem.tsx` e `src/components/demo-comando.tsx`, comparando o que a página diz com o que o app faz.

## O que o app faz hoje

| Disponível | Em construção |
| --- | --- |
| Clientes: endereço pelo CEP, telefone, atalho para WhatsApp e mapa | Comando por voz (a folha do microfone mostra só a demonstração) |
| Orçamento com tabela de preços, PDF com a marca da empresa, envio pelo WhatsApp e status (rascunho, enviado, aprovado, recusado) | Agenda, rota do dia no Google Maps ou Waze, manutenção periódica |
| Contrato, recibo e certificado de serviço (com garantia e retorno sugerido) gerados a partir do orçamento aprovado | Contas a receber, aviso de vencido e atrasado, mensagem de cobrança |
| Calculadora de imposto 2027, gratuita e pública | Aviso para chamar o cliente de volta |

## Pontos de melhoria encontrados

1. **A página promete o que ainda não existe.** A abertura, a demonstração e quatro dos cinco momentos do "dia com o Ofício" vendem voz, rota, cobrança e retorno como prontos. Quem cria a conta encontra "em breve" em Agenda e Dinheiro e "ainda em construção" no microfone. Isso gera frustração no primeiro uso, abandono e perda de confiança. Num app que cuida de dinheiro, confiança é o produto. Há também risco de publicidade enganosa (CDC, art. 37).
2. **A página esconde o que já funciona e é forte.** Contrato, recibo e certificado de garantia saindo do orçamento aprovado, sem redigitar, não aparecem em lugar nenhum. O status do orçamento também não.
3. **O título fala do mecanismo, não do resultado.** "Você fala. O Ofício organiza." descreve como o app funciona (e um recurso que ainda não existe). O técnico quer fechar mais serviço e parar de perder tempo com papel.
4. **O público é genérico.** "Para técnicos e prestadores de serviço" não fala com ninguém em especial. O nicho de entrada é ar-condicionado e refrigeração, e todos os exemplos da página já são desse serviço.
5. **O subtítulo é uma lista de módulos.** "Agenda, clientes, orçamentos, recibos e cobranças no bolso" é lista de recursos; "o resto fica anotado" é vago.
6. **A chamada não tira o medo do cadastro.** "Criar conta grátis" sem dizer que não pede cartão nem instalação.
7. **A frase grande da rolagem é longa** (34 palavras em letra de 64 px) e volta a prometer a voz ("cabe em uma frase dita no caminho").
8. **"Quatro ferramentas que conversam entre si"** é um clichê centrado no produto, e os quatro cartões misturam o que existe com o que não existe.
9. **Não há resposta para objeções.** Precisa instalar? Serve para o meu serviço? O documento sai com o meu nome? Quem vê os meus dados? Recibo substitui nota fiscal?
10. **A calculadora de imposto 2027 não tem nenhum link na página inicial.** É uma ferramenta gratuita que atrai visita e é uma porta de entrada.
11. **As descrições para o Google e para o WhatsApp repetem as promessas** (recibos, cobranças, "você fala"). A descrição de `/auth` fala em "contratos e controlar despesas", e despesas não existem no app.
12. **O fechamento pede a coisa errada.** "Preencha os dados da sua empresa e anote o primeiro cliente" descreve trabalho, não o resultado do primeiro uso.

## Estratégia

- **Prometer só o que entrega e mostrar o que vem.** A abertura vende o que já funciona. A voz continua sendo a visão do produto, com o mesmo bordão, mas numa seção própria marcada "Em construção". Cada momento do dia mostra se está disponível ou em construção.
- **Liderar pelo resultado mais concreto que existe hoje:** orçamento com a marca do técnico, enviado ainda na casa do cliente. Em seguida, o diferencial: o orçamento aprovado vira contrato, recibo e certificado de garantia sem redigitar.
- **Falar com o nicho** (ar-condicionado e refrigeração) sem fechar a porta para os outros prestadores.
- **Tirar o atrito da chamada:** sem cartão, abre no navegador do celular.
- **Responder às objeções** numa seção curta de perguntas, só com respostas verdadeiras hoje.
- **Usar a calculadora de imposto como segunda porta de entrada**, com link na página e no rodapé.
- **Alinhar descrições e títulos** (Google, WhatsApp, manifest) ao que o app faz.

## O que ficou de fora e precisa de decisão

- **Preço.** A página diz "grátis", mas não diz até quando nem o que acontece depois. Quando houver plano pago, a pergunta "Quanto custa?" entra nas perguntas frequentes.
- **Prova social.** Não há depoimentos nem números de uso. Não invente: colete dos primeiros usuários (nome, cidade, serviço, uma frase) e acrescente uma seção.
- **Quando um módulo ficar pronto,** troque "Em construção" por "Disponível" em `dia-rolagem.tsx`, mova o item da seção "Em construção" para "Já funciona hoje" em `index.tsx` e revise as perguntas.

## Segunda rodada: destacar o que já funciona (13/12/2026)

O app entregava mais do que os três cartões contavam. Entraram na página, todos conferidos no código:

- **Opções lado a lado no mesmo orçamento.** Cada opção tem o seu preço por item, o cliente escolhe e o PDF marca a escolhida (`orcamentos.tabela.tsx`, `cartoesOpcoes` em `documentos-pdf.ts`). O exemplo da abertura agora mostra duas opções com a escolhida marcada.
- **Chave Pix no PDF do orçamento** (bloco "Pagamento por Pix"). Não aparece no recibo, então a página não promete Pix no recibo.
- **Assinatura e cor do logo** em contrato, recibo e certificado (`marca.ts`, `assinaturaEm`).
- **Documento emitido não muda.** O conteúdo é copiado na emissão e a tabela `issued_documents` só tem políticas de leitura e criação.
- Contrato com sinal para reservar a data, recibo com valor por extenso, observações e origem do cliente.

**Nicho.** A única tabela modelo e os textos de contrato e certificado do app são de higienização de estofados. Por decisão do Willames, a página cita os dois serviços: "Para ar-condicionado, higienização de estofados e outros serviços". Os exemplos continuam de ar-condicionado.

## Cadastro só por convite (14/12/2026)

O Ofício passou a ser produto para clientes convidados. O que mudou na página:

- As chamadas "Criar conta grátis" viraram "Quero ser cliente", que abre o WhatsApp profissional. A linha abaixo diz "Exclusivo para clientes convidados".
- O cartão da calculadora virou "Imposto em 2027: exclusivo para clientes". A página `/imposto-2027` não tem mais a calculadora: explica o que ela mostra e leva ao WhatsApp. A calculadora segue em `/calculadora`, dentro do app.
- Nova pergunta frequente: "Como faço para usar o Ofício?".
- Os pontos 6 e 10 acima e a frase "Tirar o atrito da chamada" da estratégia ficaram para trás: a chamada agora é falar com a gente, não criar conta sozinho.
- O número do WhatsApp fica em `src/lib/convites.ts`. Os e-mails liberados ficam só no banco (tabela `invited_emails`), nunca no código, porque o repositório é público.
