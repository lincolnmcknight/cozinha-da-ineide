# Cozinha da Ineide

Site de pedidos de marmitas com Pix. São só arquivos estáticos: não tem servidor, banco de dados nem mensalidade.

| Arquivo | Para quem | O que faz |
|---|---|---|
| `index.html` | Clientes | Monta a marmita, gera o Pix (QR Code e copia e cola) e envia o pedido pronto no WhatsApp |
| `painel.html` | Ineide | Importa os pedidos colados do WhatsApp, confirma Pix, controla preparo/entrega, mostra a produção do dia, edita o cardápio |
| `marca.html` | Todos | Manual da marca: selo, logotipo, cores, fontes, aplicações |
| `ineide.svg` | — | Caricatura (vetor, dá para imprimir em qualquer tamanho) |
| `core.js` | — | Cardápio padrão, preços, gerador do Pix (padrão BR Code do Banco Central) |

## Como funciona o dia a dia

1. A cliente abre o link, monta a marmita, paga o Pix e toca em **Enviar pedido no WhatsApp**.
2. A Ineide recebe a mensagem, copia e cola no **Painel** → **Importar pedido**.
3. Quando o Pix cair no banco, toca em **Recebi o pagamento**. Vai avançando: preparo → saiu → entregue, e pode avisar a cliente pelo WhatsApp com um toque.

O Pix é estático (chave CNPJ 46.354.710/0001-10): não tem taxa nenhuma, mas a confirmação é feita olhando o extrato do banco. O código do pedido (ex.: `CI4X2K`) vai no Pix como identificador.

## Cardápio do dia

No painel, aba **Cardápio e Pix**: edite, salve e toque em **Copiar link do cardápio**. Esse link leva o cardápio junto. O cardápio padrão fica em `core.js`.

Os preços novos (P R$ 20, G R$ 25) já entram sozinhos em 01/01/2027.

## Onde hospedar de graça (sem mexer nos outros projetos)

Recomendado: **GitHub Pages num repositório novo**, só para isso (ex.: `cozinha-da-ineide`). Cada repositório do Pages é independente: não usa o limite de build do Vercel nem afeta os outros sites.

```powershell
cd C:\Users\linco\cozinha-da-ineide
git init; git add .; git commit -m "Cozinha da Ineide"
gh repo create cozinha-da-ineide --public --source . --push
gh api -X POST repos/{owner}/cozinha-da-ineide/pages -f "source[branch]=main" -f "source[path]=/"
```

O site fica em `https://SEU-USUARIO.github.io/cozinha-da-ineide/` e o painel em `.../painel.html`.

## Limites honestos

- Os pedidos ficam guardados **no celular da Ineide** (no navegador). Use a aba **Backup** uma vez por semana.
- Se ela limpar os dados do navegador, perde o histórico (por isso o backup).
- O painel não tem senha; só quem souber o endereço `painel.html` chega nele, e os pedidos de um aparelho não aparecem em outro.
