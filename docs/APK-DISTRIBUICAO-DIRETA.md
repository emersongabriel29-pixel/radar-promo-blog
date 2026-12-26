# APK Android por distribuição direta (pelo site, sem Play Store)

Estado em 2026-12-26: **nenhum APK assinado publicado**. A página `/app` do
site mostra "em breve" e só libera download quando o ambiente do servidor
tiver `APK_DOWNLOAD_URL` + `APK_VERSION` + `APK_SHA256` válidos (ver
`lib/app-download.js`). **APK debug nunca é publicado como release.**

## Decisão que vem antes de tudo: qual keystore?

A fonte 0.5.0+8 trava o build release no certificado original
(`c5f617…d5a4`, o mesmo do 0.4.1 instalado) e bloqueia sem a keystore
original — sem fallback debug. Dois caminhos, decisão do Emerson:

| Caminho | Efeito |
|---|---|
| **Keystore original** (se ainda existir) | Atualiza o 0.4.1 por cima, mantém favoritos/buscas. É o caminho certo se o arquivo for encontrado. |
| **Keystore nova** de distribuição direta | Identidade nova para o Android: quem tem o 0.4.1 precisa **desinstalar antes** (perde favoritos/buscas locais) e a trava de certificado da fonte precisa ser trocada de propósito, com o novo SHA-256 registrado. Depois disso, essa keystore vira a definitiva — perder ela = repetir o problema. |

Nada aqui gera chave definitiva: este documento é o checklist; a geração é
um passo separado, com a senha definida pelo Emerson pelo fluxo seguro.

## Checklist do build assinado

### 1. Keystore (só no caminho "nova"; pular se usar a original)

- [ ] Senha definida pelo Emerson e guardada no gerenciador de senhas dele
      (fluxo seguro) — **nunca no chat, nunca no repo, nunca em arquivo
      junto da keystore**.
- [ ] Gerar localmente (na máquina do Emerson, não em CI público):

  ```bash
  keytool -genkeypair -v \
    -keystore radar-promo-release.jks \
    -alias radar-promo \
    -keyalg RSA -keysize 4096 -validity 10000 \
    -dname "CN=Emerson Gabriel de Moraes Sousa, O=Radar Promo Brasil, C=BR"
  ```

  (Sem CNPJ: o CN é o nome do responsável pessoa física.)
- [ ] Backup da `.jks` em **dois lugares offline** diferentes (ex.: HD
      externo + nuvem privada dele). Sem a keystore não há atualização
      futura do app — ela é o ativo mais importante da distribuição direta.
- [ ] Registrar o SHA-256 do certificado novo no repo do app
      (`signing-certificate.sha256`) substituindo a trava antiga, em commit
      explícito que explique a troca de identidade.
- [ ] Confirmar que `*.jks`, `*.keystore` e `key.properties` estão no
      `.gitignore` do app (já estavam na auditoria de 2026-12-26).

### 2. Build release

- [ ] Fonte do app publicada/atualizada (push git autenticado dos binários,
      pendência conhecida do repo `radar-promo-ofertas-apk`).
- [ ] `android/key.properties` **local** (gitignored) apontando para a
      keystore, ou secrets do CI (`ANDROID_KEYSTORE_BASE64` etc.) se o
      build for no GitHub Actions — senha só via secret, nunca em YAML.
- [ ] Subir `version` no `pubspec.yaml` a cada release (ex.: `0.5.0+9`).
- [ ] `flutter build apk --release` (APK único p/ distribuição direta;
      AAB é formato de Play Store e não instala direto).
- [ ] Conferir a assinatura do arquivo gerado:

  ```bash
  apksigner verify --print-certs build/app/outputs/flutter-apk/app-release.apk
  sha256sum build/app/outputs/flutter-apk/app-release.apk
  ```

  O certificado tem que ser o esperado (original ou o novo registrado) —
  se aparecer certificado de debug, **parar**: build errado.
- [ ] Testar em aparelho real: instalar limpo, abrir, feed (catálogo vazio
      honesto enquanto a coleta estiver desligada), alertas, TalkBack.
      No caminho keystore nova: testar também o fluxo "desinstalar 0.4.1 →
      instalar novo". No caminho original: atualizar por cima do 0.4.1.

### 3. Publicar pelo site

- [ ] Criar GitHub Release no repo do app (ex.: tag `v0.5.0`) e anexar o
      APK como asset `radar-promo-0.5.0.apk` — grátis, fora do disco e da
      banda da EC2; a página `/app` do site é a vitrine oficial.
- [ ] Na EC2, preencher em `/etc/radar-promo/radar-promo.env`:

  ```ini
  APK_DOWNLOAD_URL=https://github.com/emersongabriel29-pixel/radar-promo-ofertas-apk/releases/download/v0.5.0/radar-promo-0.5.0.apk
  APK_VERSION=0.5.0
  APK_SHA256=<sha256sum do arquivo publicado>
  APK_SIZE_MB=<tamanho em MB, ex.: 24,5>
  ```

- [ ] `sudo systemctl restart radar-promo` e conferir
      `https://radar-promo.duckdns.org/app`: botão de download, versão e
      SHA-256 iguais aos do arquivo da Release.
- [ ] Baixar pelo celular a partir da página e instalar seguindo as
      instruções da própria `/app` (permissão "instalar aplicativos
      desconhecidos" só para o navegador).

### 4. Cada atualização seguinte

Repetir 2–3 com versão maior e SHA-256 novo. Nunca reutilizar o mesmo nome
de arquivo com conteúdo diferente, e nunca trocar a keystore sem registrar
a troca — é a assinatura que permite atualizar por cima.
