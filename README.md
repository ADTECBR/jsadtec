# Google AdManager Simplificado

> Um wrapper JavaScript de alto desempenho para o Google Publisher Tag (GPT) focado em Publishers, implementando nativamente Lazy Load, Refresh Inteligente, Targeting Automático Avançado (Navegg/UTM) e mitigação de Core Web Vitals (CLS).

## 🚀 Quick Start

### 1. Tag no `<head>`

Coloque a biblioteca no cabeçalho ou submeta via Google Tag Manager.

```html
<script src="caminho/para/google-admanager.min.js"></script>
```

> **Domínios autorizados:** esta cópia só funciona nos domínios listados em `ALLOWED_DOMAINS`, no início de `google-admanager.js` (subdomínios incluídos). Em outros domínios o `init()` é rejeitado e nada é carregado. Ao usar em um fork, troque a lista pelos seus domínios, ou deixe `[]` para liberar qualquer um, e regenere o `.min.js`.

> **Hospede a sua própria cópia.** Baixe o `google-admanager.min.js` deste repositório (ou de uma [tag/commit específico](../../tags)) e sirva do seu servidor/CDN. O endereço `t.ad.tec.br` é a instalação de produção da AD TEC: ele muda a cada atualização, sem aviso, e não há garantia de disponibilidade para terceiros.

### 2. Inicialize o Script

Antes do fechamento do `</body>` (ou por um macro no GTM):

```html
<script>
    GoogleAdManager.init({
        networkCode: '1234567',
        adUnitPath: '/rede/site',
        enableLazyLoad: true,
        refresh: 30, // segundos
        refreshOnlyVisible: true
    });
</script>
```

### 3. Delimite os Espaços de Anúncios no HTML

Em qualquer lugar da página, para engatilhar um banner, coloque uma `div` com a classe `pubad` e sua respectiva posição em `data-pos`:

```html
<div class="pubad" data-pos="topo"></div>
<div class="pubad" data-pos="meio"></div>
<div class="pubad" data-pos="rodape"></div>
```

---

## ✨ Features

- **Alta Performance:** Observers otimizados com _debounce_ e Lazy Load nativo garantem impacto quase nulo na renderização da Thread Principal (100% Core Web Vitals friendly).
- **Refresh Inteligente:** Banners são recarregados por tempo especificado **apenas** quando estão sendo vistos na tela (`refreshOnlyVisible`) e nunca com a aba em segundo plano.
- **Targeting Dinâmico & UTM:** Captura e acopla automaticamente qualquer parâmetro UTM (`utm_source`, `utm_campaign`, etc.) direto no targeting do banner. Variáveis customizadas como autor e categoria de CMS também são passadas de forma direta.
- **UTMs na visita inteira:** os UTMs da página de entrada ficam guardados na sessão (`sessionStorage`) e são reaplicados nas páginas seguintes que chegarem sem UTM, então toda a receita da visita fica atribuída à campanha. Um novo clique com UTM substitui os anteriores.
- **Key-value de refresh:** cada slot leva `refresh=0` na primeira impressão e `1`, `2`… a cada refresh (até `5+`), para comparar no relatório o eCPM da primeira impressão com o dos refreshes.
- **Interstitial:** formato `INTERSTITIAL` nativo do GPT, com gatilhos opcionais.
- **Integração NAVEGG nativa:** Injeta dados de persona guardados no localStorage como targetings `nvg_*`, elevando o CPM.
- **Design Líquido & Otimização:** Auto-centralização inteligente de banners e uso de margens negativas configuradas para Banners Over-Size.
- **Posicionamento Sequencial:** Múltiplas divs chamadas `meio` são nativamente auto-iteradas pelo script localmente (ex: `meio_1`, `meio_2`, para métricas granulares por profundidade).

---

## ⚙️ Configuration

No método `GoogleAdManager.init(config)`, as seguintes opções estão disponíveis:

| Propriedade | Tipo | Padrão | Descrição |
|-------------|------|--------|-----------|
| `networkCode` | string | `'1234567'` | **(Obrigatório)** Código da Rede do GA. |
| `adUnitPath` | string | `'/rede/site'`| **(Obrigatório)** Caminho raiz do ad unit. |
| `enableLazyLoad`| boolean | `true` | Habilita Lazy Load nativo de slots do GPT. |
| `refresh` | number | `0` | Tempo (segundos) de refresh de banners (0 desativa). |
| `refreshOnlyVisible`| boolean| `true` | Refresh não ocorre em banners escondidos/scrollados. |
| `enableSingleRequest`|boolean| `false` | Se ligado, descarrega SRA. Padrão falso permite Async fluído. |
| `captureUtmParams` | boolean| `true` | Injeta URL `utm_*` como targeting dos ads da view. |
| `persistUtmParams` | boolean| `true` | Guarda os UTMs na sessão e reaplica nas páginas seguintes sem UTM na URL. |
| `refreshTargetingKey` | string/null | `'refresh'` | Key-value com o número do refresh do slot (`0`, `1`… `5+`). `null` desativa. |
| `refreshTargetingMax` | number | `5` | Teto do contador de refresh no key-value. |
| `interstitial` | boolean/string | `false` | Publica o formato **INTERSTITIAL** (tela cheia entre navegações). Aceita `true` ou `'yes'`. |
| `interstitialTriggers` | object | `null` | Gatilhos extras repassados ao GPT, ex.: `{ navBar: true, unhideWindow: true }`. |
| `nvgAnalytics` | string | `null` | String da chave do Navegg no localStorage para parse de audience. |
| `visitorEmailHash`| string | `null` | PPID: hash (hex/base64, 22–150 caracteres) do identificador do usuário. Valores fora desse formato (ex.: e-mail em texto puro) são ignorados. |
| `centering` | boolean | `false` | Centraliza banner independente do tamanho original recebido. |
| `applyNegativeMargin`|boolean | `false` | Permite margin out-of-bounds (marginConfig parameter). |
| `bottomAnchor` | boolean/string | `false` | Publica o formato **BOTTOM_ANCHOR** (anúncio fixo no rodapé). Aceita `true` ou `'yes'`. |
| `bottomAnchorSpacing` | boolean | `true` | Espaço no fim da página igual à altura visível do anchor (some quando ele é recolhido). `false` = sem espaço (o anchor cobre o fim do rodapé). |
| `bottomAnchorAvoid` | string/array | `null` | Seletores extras de elementos fixos no rodapé que devem subir enquanto o anchor estiver visível (ex.: `'#back-top'`). |
| `debug` | boolean | `false` | Exibe logs de depuração no console (slots, UTMs, refreshes). |

_As categorias Custom (targeting de CMS)_:
Podem ser mapeadas direto via chaves reservadas como `pagePostAuthor`, `pagePostTermsCat` (array/string), `pageAttributes`, `postID`.

### Bottom Anchor

Para exibir o anúncio fixo no rodapé (formato nativo `BOTTOM_ANCHOR` do GPT), basta ligar a opção — não é necessário criar nenhuma `div`:

```javascript
GoogleAdManager.init({
    networkCode: '1234567',
    adUnitPath: '/rede/site',
    bottomAnchor: 'yes'
});
```

- Usa o mesmo `adUnitPath` dos demais slots, com targeting `pos=bottom_anchor` (e os UTMs, se capturados). Para segmentar no GAM, crie line items com o key-value `pos = bottom_anchor`.
- O GPT cria, posiciona e oferece o botão de recolher sozinho. Se a página/dispositivo não suportar o formato, ele simplesmente não é exibido.
- **Sem sobreposição:** enquanto o anchor estiver visível, widgets fixos no rodapé sobem exatamente a altura dele (e descem quando o usuário recolhe o anchor). Já vem configurado para o **AdOpt** e o **One Tap do Google** ("Fazer login com o Google"); outros elementos do tema podem ser incluídos com `bottomAnchorAvoid`:

```javascript
bottomAnchor: 'yes',
bottomAnchorAvoid: ['#back-top', '.botao-whatsapp']
```

- **Espaço no fim da página:** o GPT reserva um padding fixo (120px) no `<body>`, que sobrava como faixa vazia sob o rodapé, inclusive com o anchor recolhido. A lib ajusta esse espaço à altura visível do anchor (`bottomAnchorSpacing: false` remove o espaço).
- Elementos fixos no topo (ex.: One Tap no desktop) não são movidos. Para ajustes via CSS, a lib também expõe a classe `html.gam-bottom-anchor-on` e a variável `--gam-bottom-anchor-height`.

### Interstitial

```javascript
GoogleAdManager.init({
    networkCode: '1234567',
    adUnitPath: '/rede/site',
    interstitial: 'yes',
    interstitialTriggers: { navBar: true, unhideWindow: true } // opcional
});
```

- Usa o mesmo `adUnitPath`, com targeting `pos=interstitial` (e os UTMs). Para segmentar no GAM, crie line items com `pos = interstitial`.
- Quem decide quando exibir é o GPT: ao clicar num link interno do mesmo site e, com `interstitialTriggers`, também ao usar a barra de navegação do navegador (`navBar`) ou ao voltar para a aba (`unhideWindow`). Se a página/dispositivo não suportar o formato, ele não é exibido.

---

## 📚 API Reference

O objeto `GoogleAdManager` expõe globalmente funções poderosas para SPA ou scripts extras:

### `GoogleAdManager.init(config)`
Processa os parâmetros e insere as bibliotecas base. Monitora proativamente (via MutationObserver debounced) a página para qualquer `div.pubad` recém-chegada via JS, e destrói no GPT os slots cujas divs foram removidas (navegação em SPA).

Retorna uma Promise que **rejeita** se o `gpt.js` não puder ser carregado (ex.: adblocker). Pode ser chamado mais de uma vez com segurança.
```javascript
GoogleAdManager.init({ networkCode: '1234567', adUnitPath: '/rede/site' })
  .catch(() => { /* gpt.js bloqueado: esconder espaços, fallback etc. */ });
```

### `GoogleAdManager.updateConfig(config)`
Permite injetar um novo UserHash PPI (ex: após usuário realizar login num SPA) ou renovar dados sem recarregar a tela.

### `GoogleAdManager.refresh(onlyVisible = true)`
Aciona o Refresh em massa manualmente (Ex: Botão "Ler Mais" de feed infinito ou troca de abas dinâmicas).

### `GoogleAdManager.addPosition(position, mapping)`
Cria ou substitui as regras responsivas de uma posição (`data-pos`). As posições padrão (`topo`, `meio`, `lateral`, `barra`, `rodape`, `inread`, `inread-full`, `container`, `big`) seguem o inventário da AD TEC; adapte-as ao seu.

> **Chame antes do `init()`**: os slots são definidos no `init()`, e mudanças feitas depois só valem para divs `.pubad` que entrarem na página a partir dali.
```javascript
GoogleAdManager.addPosition('lateral', [
    { viewport: [0, 0], sizes: [] },
    { viewport: [1000, 0], sizes: [{ width: 300, height: 250 }, { width: 300, height: 600 }] }
]);
```

### `GoogleAdManager.setPositionMargin(position, marginConfig)`
Define regras de reflow visual pós-render para templates com tamanhos rígidos de layout:
```javascript
GoogleAdManager.setPositionMargin('topo', { left: -20, right: -20 });
```

---

## 🛠️ Usando em outro projeto (fork) e gerando o `.min.js`

O código-fonte comentado é o `google-admanager.js`; o `google-admanager.min.js` é a versão de produção, gerada a partir dele. Não há build complexo: só a minificação com o [terser](https://terser.org).

1. **Clone** o repositório (ou baixe uma [versão/tag](../../tags)).
2. **Ajuste os domínios** em `ALLOWED_DOMAINS`, no início do `google-admanager.js`: coloque os seus, ou deixe `[]` para liberar qualquer domínio.
3. (Opcional) **Adapte os tamanhos por posição** em `adSizesByPosition`, ou use `GoogleAdManager.addPosition()` no site.
4. **Gere o `.min.js`**. Requer [Node.js](https://nodejs.org) 18+; não é preciso instalar nada além disso:

   ```bash
   npm run build
   ```

   O comando roda o terser em versão fixa (via `npx`) e sobrescreve o `google-admanager.min.js`. Equivalente, sem o `package.json`:

   ```bash
   npx terser google-admanager.js -o google-admanager.min.js --compress --mangle
   ```

   Sem Node.js? Cole o `google-admanager.js` em um minificador online baseado no terser e salve o resultado como `google-admanager.min.js`.
5. **Hospede** o `google-admanager.min.js` no seu servidor/CDN e use essa URL na tag `<script>`.

> Sempre que editar o `google-admanager.js`, gere o `.min.js` de novo: é ele que os sites carregam.

---

## 📜 License

[MIT](LICENSE) © Luciano Rocha / AD TEC — uso, cópia e modificação livres, sem garantia.
