# J4 — estados do feed no site/app web (2026-12-27)

Modelo de canais: Telegram, WhatsApp, site e app são canais automáticos do
Radar, todos com opção de envio manual avulso. A contenção atual do WhatsApp
existe enquanto não há destino válido/piloto; não é remoção de função nem
modelo permanente. Este documento trata só da leitura pública do catálogo.

## Estados distintos
- `live`: catálogo consultado com ofertas.
- `empty`: catálogo consultado e realmente vazio (`total: 0`).
- `preparing`: feed ainda não publicado/configurado.
- `stale`: último catálogo verificado servido durante falha, rotulado com
  `generatedAt`, `servedAt` e `staleUntil` (validade máxima de 5 minutos a
  partir de `generatedAt`). Nunca é apresentado como fresco.
- `unavailable`: falha/limite do feed, `total: null` (desconhecido), código e
  `Retry-After`. A tela diz explicitamente que indisponível não é vazio.

## Retry-After e filtrados
Servidor do site bloqueia novas consultas ao upstream até o prazo, serve
stale válido quando existe e devolve 503 honesto depois da validade. A tela
desabilita sincronizar/tentar/carregar mais com contagem regressiva.
Itens sem id, preço positivo ou link HTTPS são filtrados na fronteira, com
log estruturado no servidor e contagem `filteredOut` exibida sem expor dados.

## Verificação
Testes de contrato cobrem unavailable, stale upstream, stale local sob 429 e
expiração após 5 minutos. Testes de navegador cobrem unavailable com retry
desabilitado e stale/vazio como estados diferentes. Reteste ao vivo após o
reset do limite do provedor segue pendente e não deve religar coleta ou
publicação.
