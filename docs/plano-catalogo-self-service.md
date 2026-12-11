# Catálogo Savigny com pedido pelo cliente: diagnóstico e plano (fase 1)

Data: 11/12/2026. Só investigação: nada foi publicado, nenhum dado real foi alterado e nenhuma
credencial de produção foi usada.

## 1. Como o catálogo funciona hoje

**De onde vêm os produtos:** de uma tabela própria (`products`), num banco Supabase separado
("Savigny Catalogo"), que **não tem ligação com a Menoh nem com o ERPNext**. Os produtos entraram
por planilha exportada do sistema antigo (SIC7), pelo script `scripts/import-catalogo.mjs` ou pela
tela Admin. As categorias foram adivinhadas por palavras do nome
(`scripts/classify-categories.mjs`) e as fotos foram buscadas no Google (serviço Serper). A última
alteração foi em 03/07/2026: preços e produtos estão parados desde então.

**O que funciona:**

- O site compila e os testes passam (verificado nesta sessão).
- Vitrine com categorias, busca por nome, paginação, foto, preço ou "Consulte".
- Carrinho ("lista de cotação") com quantidades.
- Ao finalizar, abre o WhatsApp da central (um número fixo no código) com a lista de itens.
- Tela Admin para importar planilha, trocar categoria e buscar fotos.

**O que está quebrado ou não atende ao objetivo:**

| Problema | Consequência |
|---|---|
| Fonte errada (planilha do SIC7, não o ERPNext) | Preço e produto desatualizados; o código do produto pode não bater com o do ERP |
| O pedido vai só por WhatsApp, como texto | Nada chega na Menoh: a vendedora redigita tudo |
| O **cliente escolhe** o vendedor numa lista fixa (Jefferson, Jecksa, Karla) | O pedido não fica ligado a quem mandou o link; para mudar a lista é preciso mexer no código |
| A mensagem não leva código nem preço | A vendedora precisa procurar cada item |
| O carrinho some se a página recarregar | O cliente perde o que montou |
| Selo "Pronta Entrega" aparece mesmo sem informação de estoque | Promessa que pode não ser verdade |
| Produtos "FARDO" foram descartados na importação | Itens vendidos em fardo não aparecem |
| Lint com 5 erros | Não impede o site de rodar; é limpeza |

Não abri o site no ar nem o banco do catálogo (seria preciso credencial), então não sei quantos
produtos estão lá hoje.

## 2. Como um pedido nasce na Menoh

- Os pedidos ficam em `vendas_pedidos` (+ itens e histórico). **Só a função `vendas-gateway`
  grava**, pela rotina `vendas_salvar_pedido`. O navegador nunca grava direto.
- O `vendas-gateway` **exige usuário logado** da empresa com papel de vendedor, gestor ou caixa.
  Um cliente de fora não consegue usá-lo.
- **O preço é sempre recalculado no servidor** a partir do ERP (Preço 1, 2 e 3). O navegador
  nunca manda preço. Preço 3 ou preço digitado abaixo do Preço 2 pede aprovação do gestor.
- Todo pedido nasce como **orçamento** e passa por: orçamento → (aprovação) → confirmado → vai
  para o ERP como Pedido de Venda → faturado → entregue.
- **Todo pedido precisa de um cliente já cadastrado no ERP** (campo obrigatório). Cliente novo
  é o ponto mais delicado do projeto.
- Já existe um caso parecido com o que queremos: a **Sara no WhatsApp** (`sara-vendas`) cria
  orçamentos *em nome de uma vendedora* sem ela estar na tela. O orçamento nasce no painel dela,
  com o Preço 1, marcado "revisar", e **não pode ser enviado nem confirmado antes de a vendedora
  abrir e salvar**. É exatamente o modelo para o pedido do catálogo.

**Sobre `erp_catalogo_produtos`:** a tabela existe no código, mas **só no ramo
`feat/ux-003-catalogo-erp-supabase`**, ainda não na versão principal da Menoh
(migration `20261221120000_erp_catalogo_copia.sql`). Ela guarda: código, nome, unidade,
categoria, ativo, se tem foto (sim/não; a foto em si fica no ERP), os 3 preços e códigos de
barras. **Não guarda estoque.** Só o servidor lê (nem usuário logado acessa direto), o que é bom
para segurança. A nota do card ERP-021 fala de uma cópia completa da *Família Real*, não da
Savigny. **Precisa confirmar** se essa tabela já está no banco de produção e preenchida para a
Savigny.

## 3. Proposta

**Princípio:** o catálogo passa a ser só uma "vitrine" e um "carrinho". Produto, preço e pedido
moram na Menoh. Nada de banco separado.

1. **Ler produtos e preços:** uma função nova e pública na Menoh (nome provisório
   `catalogo-publico`) lê `erp_catalogo_produtos` da Savigny e devolve **só** o que o cliente pode
   ver: produtos ativos, com o preço escolhido (veja as decisões), nome, unidade, categoria e foto.
   Os outros preços nunca saem do servidor. A tabela não é aberta ao público.
2. **Link do vendedor:** cada vendedor ganha um link próprio, por exemplo
   `.../v/k7p2q` (código curto e aleatório, não o e-mail nem o ID). Uma tabela pequena na Menoh
   liga código → vendedor, igual ao cadastro de telefones da Sara. Dá para desativar um link.
3. **Pedido do cliente:** o carrinho é enviado para a mesma função, que:
   - recalcula os preços no ERP (o preço do navegador é ignorado);
   - grava com `vendas_salvar_pedido` como **orçamento**, com origem nova `catalogo`, em nome do
     vendedor do link, marcado **"revisar"** (o vendedor confere e confirma; ninguém fatura sem
     passar por ele);
   - evita duplicar o mesmo envio e tem limite contra abuso (robô enviando pedido falso).
4. **Cliente:** o cliente informa CNPJ/CPF, nome, empresa e telefone. Se o CNPJ já está no ERP, o
   orçamento já sai ligado a ele. Se não está, há duas saídas (decisão abaixo).
5. **Aviso:** o vendedor vê o orçamento no painel de Vendas; opcionalmente recebe um aviso no
   WhatsApp. O cliente vê "Recebemos seu pedido nº X; o vendedor fulano vai confirmar".
6. **Fotos:** passam a vir do ERP. As fotos já buscadas no catálogo antigo podem ser levadas para o
   ERP uma vez (precisa conferir quantas batem pelo código).

## 4. Decisões que o Saulo precisa tomar

1. **Qual preço o cliente vê?** (a) Preço 1 (recomendado: é o que a Sara já usa e não pede
   aprovação); (b) nenhum preço, só "sob consulta"; (c) preço diferente por cliente (bem mais
   trabalho, exige login).
2. **Precisa de login?** Recomendo **não** no início: o link do vendedor + CNPJ basta, e o
   vendedor confere tudo antes de confirmar. Login só se o preço variar por cliente.
3. **Mostrar estoque?** (a) não mostrar (recomendado no começo); (b) só "disponível/indisponível";
   (c) a quantidade. (b) e (c) exigem acrescentar estoque à cópia do catálogo e escolher o depósito.
4. **Quem aprova o pedido do catálogo?** Recomendo: o **vendedor do link** confere e confirma; o
   gestor só entra pelas regras que já existem (Preço 3 ou desconto abaixo do Preço 2).
5. **Cliente que não está no ERP:** (a) só aceita quem já é cliente; (b) aceita e o orçamento entra
   num cliente provisório ("Cliente do catálogo") com os dados no campo observações, e o vendedor
   cadastra antes de confirmar; (c) cadastra no ERP automaticamente (não recomendo: cadastro sem
   conferência).
6. **Quem chega sem link de vendedor** (site aberto direto): vai para quem? Um vendedor fixo, o
   Jefferson, ou o cliente não consegue enviar?
7. **Quais produtos aparecem:** todos os ativos do ERP, ou só algumas categorias/marcados?
8. **Condição de pagamento:** o cliente escolhe, ou entra "à vista" e o vendedor ajusta?
9. **Onde fica o site e com qual endereço:** manter este projeto (Vercel) só como vitrine, lendo da
   Menoh (recomendado), ou levar para dentro do site da Menoh. E desligar o banco antigo do
   catálogo depois.

## 5. Plano em etapas

Cada etapa termina com algo que o Saulo consegue ver. Nada vai ao ar sem a autorização dele.

| Etapa | O quê | Onde | Precisa de |
|---|---|---|---|
| 0. Conferir | Confirmar se `erp_catalogo_produtos` está em produção e preenchida para a Savigny: quantos produtos ativos, quantos com Preço 1 e com foto. Só leitura. | Menoh | OK do Saulo para consulta só de leitura, ou quem cuida da Menoh responde |
| 1. Decidir | Saulo responde as decisões da seção 4 | — | Saulo / Jefferson |
| 2. Base na Menoh | Migration: origem `catalogo` + tabela de links por vendedor. Função `catalogo-publico` só com **leitura** de produtos. Testes locais, PR. | Menoh (`menoh-tech/menoh-platform`) | Revisão; deploy só com OK |
| 3. Vitrine nova | Catálogo passa a ler da função; link `/v/<código>` guarda o vendedor; carrinho salvo no aparelho; remove selo "Pronta Entrega" falso. Prévia (não produção). | Este repositório | — |
| 4. Envio do pedido | Função grava o orçamento "para revisar" em nome do vendedor; tela de confirmação; aviso ao vendedor. | Menoh + este repositório | Deploy com OK |
| 5. Piloto | 1 vendedor, poucos clientes, 1–2 semanas. Ajustes. | — | Jefferson escolhe |
| 6. Limpeza | Desligar importação de planilha, busca de fotos e o banco antigo do catálogo (depois de copiar as fotos úteis para o ERP). | Este repositório + Supabase antigo | OK do Saulo |

**Riscos principais:** a cópia do catálogo ainda não está na versão principal da Menoh; cliente
fora do ERP; pedidos falsos num link público (por isso limite, "revisar" e confirmação pelo
vendedor); fotos faltando no ERP.
