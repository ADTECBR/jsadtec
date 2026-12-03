// Google AdManager - Script Simplificado
// Versão 4.7.0 - UTMs persistidos na sessão (sessionStorage): as páginas seguintes da visita continuam
//                atribuídas à campanha (config `persistUtmParams`). Novo formato INTERSTITIAL (config
//                `interstitial`, gatilhos opcionais `interstitialTriggers`). Key-value `refresh` em cada slot
//                (0 = primeira impressão, 1, 2… a cada refresh) para separar o eCPM do refresh nos relatórios.
// Versão 4.6.0 - BOTTOM_ANCHOR: o espaço que o GPT reserva no fim da página (padding fixo de 120px no body,
//                mesmo com o anchor recolhido) passa a ter exatamente a altura visível do anchor
//                (config `bottomAnchorSpacing`).
// Versão 4.5.0 - Whitelist de domínios (ALLOWED_DOMAINS): a lib só roda nos domínios autorizados.
// Versão 4.4.0 - BOTTOM_ANCHOR não sobrepõe mais widgets fixos do rodapé (AdOpt, One Tap do Google,
//                botões do tema): eles sobem a altura visível do anchor (config `bottomAnchorAvoid`).
// Versão 4.3.0 - Nova feature: formato BOTTOM_ANCHOR (anúncio fixo no rodapé) via config `bottomAnchor`.
//                Valores vazios/'undefined'/'null' (variáveis do GTM sem valor) são ignorados no targeting e no PPID.
// Versão 4.2.0 - Correções: vazamento de listeners no refresh, IDs duplicados em SPA,
//                detecção incremental de slots, tratamento de falha no gpt.js, init idempotente,
//                sanitização de UTMs, validação de PPID, logs atrás da flag `debug`.
// Versão 4.1.0 - (GPT API Update): Migração de slot.setTargeting() e pubads().setTargeting() para setConfig() (API moderna GPT)

/**
 * Configuração do AdManager
 * @typedef {Object} AdManagerConfig
 * @property {string} networkCode - Código da rede do Google AdManager
 * @property {string} adUnitPath - Caminho da unidade de anúncio
 * @property {boolean} [collapseEmptyDivs=true] - Colapsar divs vazias
 * @property {boolean} [enableSingleRequest=false] - Habilitar requisição única (desativado por padrão)
 * @property {boolean} [enableLazyLoad=true] - Habilitar carregamento preguiçoso de anúncios
 * @property {number} [fetchMarginPercent=100] - Porcentagem de margem para buscar anúncios (LazyLoad)
 * @property {number} [renderMarginPercent=50] - Porcentagem de margem para renderizar anúncios (LazyLoad)
 * @property {number} [mobileScaling=2.0] - Escala para dispositivos móveis (LazyLoad)
 * @property {boolean} [centering=false] - Centralizar anúncios automaticamente
 * @property {boolean} [applyNegativeMargin=false] - Aplicar margem negativa para banners maiores que o container
 * @property {Object} [marginConfig] - Configuração de margens negativas por posição
 * @property {number} [refresh=0] - Tempo em segundos para refresh automático (0 = desabilitado)
 * @property {boolean} [refreshOnlyVisible=true] - Atualizar apenas anúncios visíveis
 * @property {boolean} [captureUtmParams=true] - Capturar automaticamente parâmetros UTM da URL
 * @property {boolean} [persistUtmParams=true] - Guardar os UTMs na sessão (sessionStorage) e reaplicá-los nas
 *   páginas seguintes que chegarem sem UTM na URL
 * @property {string|null} [refreshTargetingKey='refresh'] - Key-value com o número do refresh do slot
 *   (0 na primeira impressão; até `refreshTargetingMax`, depois '<max>+'). null desativa
 * @property {number} [refreshTargetingMax=5] - Teto do contador de refresh no key-value
 * @property {boolean|string} [interstitial=false] - Publica o formato INTERSTITIAL do GPT (true ou 'yes')
 * @property {Object} [interstitialTriggers] - Gatilhos extras do interstitial, repassados ao GPT
 *   (ex.: { navBar: true, unhideWindow: true })
 * @property {string|Array} [pageAttributes] - Atributos da página para targeting
 * @property {string|Array} [pagePostAuthor] - Autor do post para targeting
 * @property {string|Array} [pagePostTermsCat] - Categorias do post para targeting
 * @property {string|Array} [pagePostTermsTag] - Tags do post para targeting
 * @property {string|Array} [pagePostType] - Tipo de post para targeting
 * @property {string|Array} [pagePostType2] - Tipo de post secundário para targeting
 * @property {string|number} [postID] - ID do post para targeting
 * @property {string} [visitorEmailHash] - Hash do email do visitante para PPID
 * @property {string} [nvgAnalytics] - String do Analytics da Navegg
 * @property {boolean} [debug=false] - Exibe logs de depuração no console
 * @property {boolean|string} [bottomAnchor=false] - Publica o formato BOTTOM_ANCHOR (true ou 'yes')
 * @property {string|string[]} [bottomAnchorAvoid] - Seletores extras de elementos fixos no rodapé que devem
 *   subir enquanto o anchor estiver visível (somados aos padrões: AdOpt e One Tap do Google)
 * @property {boolean|string} [bottomAnchorSpacing=true] - Espaço no fim da página igual à altura visível do
 *   anchor (true) ou nenhum espaço (false/'no'), no lugar do padding fixo que o GPT aplica
 */

/**
 * Tamanho de anúncio
 * @typedef {Object} AdSize
 * @property {number} width - Largura do anúncio
 * @property {number} height - Altura do anúncio
 */

/**
 * Mapeamento de tamanhos responsivos
 * @typedef {Object} AdSizeMapping
 * @property {number[]} viewport - [largura, altura] da viewport
 * @property {AdSize[]} sizes - Tamanhos de anúncios para esta viewport
 */

/**
 * Configuração de slot de anúncio
 * @typedef {Object} AdSlotConfig
 * @property {string} id - ID do slot
 * @property {AdSize[]} sizes - Tamanhos do anúncio
 * @property {AdSizeMapping[]} [sizeMapping] - Mapeamento de tamanhos responsivos
 * @property {Object<string, string|string[]>} [targeting] - Targeting do anúncio
 * @property {string} position - Posição base do anúncio
 * @property {string} positionWithIndex - Posição com índice sequencial (ex: meio_1, meio_2)
 * @property {boolean} isLoaded - Indica se o anúncio já foi carregado
 * @property {boolean} isVisible - Indica se o anúncio está visível
 */

(function(window, document) {
  'use strict';

  // Namespace global
  window.GoogleAdManager = window.GoogleAdManager || {};

  const VERSION = '4.7.0';

  // Chave do sessionStorage onde os UTMs da visita ficam guardados
  const UTM_STORAGE_KEY = 'gam_utm';

  /**
   * Domínios autorizados a usar esta cópia da biblioteca (subdomínios incluídos:
   * 'exemplo.com.br' libera www.exemplo.com.br, m.exemplo.com.br etc.).
   *
   * FORKS / TERCEIROS: troque pela lista dos seus domínios, ou deixe o array vazio ([])
   * para liberar qualquer domínio, e hospede o arquivo no seu próprio servidor/CDN.
   */
  const ALLOWED_DOMAINS = [
    'retrogamer.com.br',
    'evnews.com.br',
    'culturapop.io',
    'ultimochefe.com.br',
    'acontece.org',
    'brasilbuzz.com.br',
    'brasilbuzz.com'
  ];

  /**
   * Verifica se a página atual pode usar a biblioteca
   * @param {string} hostname
   * @returns {boolean}
   */
  function isDomainAllowed(hostname) {
    if (ALLOWED_DOMAINS.length === 0) return true;
    const host = String(hostname || '').toLowerCase().replace(/\.$/, '');
    return ALLOWED_DOMAINS.some((domain) => {
      const d = String(domain).toLowerCase().trim().replace(/^\.+|\.$/g, '');
      return d && (host === d || host.endsWith('.' + d));
    });
  }

  // Limites de key-values do GAM: valores com até 40 caracteres e sem caracteres reservados
  const MAX_TARGETING_VALUE_LENGTH = 40;
  const INVALID_TARGETING_CHARS = /["'=!+#*~;^()<>[\],&\s]/g;

  // PPID: alfanumérico (hex/base64/uuid), entre 22 e 150 caracteres e nunca PII em texto puro
  const PPID_PATTERN = /^[A-Za-z0-9+/=_-]{22,150}$/;

  // Widgets de terceiros fixos no rodapé que o BOTTOM_ANCHOR cobriria
  const DEFAULT_ANCHOR_AVOID = [
    '[id^="adopt-"]',                // AdOpt (ícone e banner de consentimento)
    '#credential_picker_container',  // Google One Tap ("Fazer login com o Google")
    '#credential_picker_iframe'
  ];

  /**
   * Indica se um valor está vazio. Inclui os textos 'undefined'/'null', que o Google Tag Manager
   * gera quando uma variável {{...}} sem valor é usada entre aspas no Custom HTML.
   * @param {*} value
   * @returns {boolean}
   */
  function isBlank(value) {
    if (value === null || value === undefined) return true;
    if (Array.isArray(value)) return value.every(isBlank);
    if (typeof value === 'string') {
      const v = value.trim().toLowerCase();
      return v === '' || v === 'undefined' || v === 'null';
    }
    return false;
  }

  /**
   * Remove caracteres reservados e limita o tamanho de um valor de targeting vindo da URL
   * @param {string} value
   * @returns {string}
   */
  function sanitizeTargetingValue(value) {
    return String(value).replace(INVALID_TARGETING_CHARS, '').slice(0, MAX_TARGETING_VALUE_LENGTH);
  }

  /**
   * Configuração padrão do AdManager
   * @type {AdManagerConfig}
   */
  const defaultConfig = {
    networkCode: '1234567',
    adUnitPath: '/rede/site',
    collapseEmptyDivs: true,
    enableSingleRequest: false, // Single Request desativado por padrão
    enableLazyLoad: true, // LazyLoad ativado por padrão
    fetchMarginPercent: 100, // 100% = 1 viewport de distância
    renderMarginPercent: 50, // 50% = metade de um viewport de distância
    mobileScaling: 2.0, // Escala para dispositivos móveis
    disableInitialLoad: false, // Carregamento inicial automático para permitir o LazyLoad nativo agir
    centering: false,
    applyNegativeMargin: false,
    marginConfig: {},
    refresh: 0, // 0 = desabilitado
    refreshOnlyVisible: true, // Atualizar apenas anúncios visíveis
    captureUtmParams: true, // Capturar automaticamente parâmetros UTM da URL
    persistUtmParams: true, // Reaplicar os UTMs da sessão nas páginas seguintes da visita
    refreshTargetingKey: 'refresh', // Key-value com o número do refresh (null desativa)
    refreshTargetingMax: 5, // Teto do contador (depois vira '5+')
    interstitial: false, // true ou 'yes' publica o INTERSTITIAL do GPT
    interstitialTriggers: null, // ex.: { navBar: true, unhideWindow: true }
    pageAttributes: null,
    pagePostAuthor: null,
    pagePostTermsCat: null,
    pagePostTermsTag: null,
    pagePostType: null,
    pagePostType2: null,
    postID: null,
    visitorEmailHash: null,
    nvgAnalytics: null,
    bottomAnchor: false, // true ou 'yes' publica o anúncio fixo no rodapé (BOTTOM_ANCHOR)
    bottomAnchorAvoid: null, // seletores extras a desviar do anchor (ex.: '#back-top' ou ['#back-top', '.whatsapp'])
    bottomAnchorSpacing: true, // espaço no fim da página = altura visível do anchor (false = sem espaço)
    debug: false
  };

  /**
   * Mapeamento de posições para tamanhos de anúncios
   * @type {Object<string, AdSizeMapping[]>}
   */
  const adSizesByPosition = {
    'big': [
      { viewport: [0, 0], sizes: [{ width: 320, height: 50 }, { width: 320, height: 100 }] },
      { viewport: [750, 0], sizes: [{ width: 728, height: 90 }] },
      { viewport: [1050, 0], sizes: [{ width: 970, height: 90 }, { width: 970, height: 250 },{ width: 1300, height: 250 }] }
    ],
    'topo': [
      { viewport: [0, 0], sizes: [{ width: 320, height: 50 }, { width: 320, height: 100 }] },
      { viewport: [750, 0], sizes: [{ width: 728, height: 90 }] },
      { viewport: [1050, 0], sizes: [{ width: 970, height: 90 }, { width: 970, height: 250 }] }
    ],    
    'lateral': [
      { viewport: [0, 0], sizes: [] }, // Sem anúncios em mobile
      { viewport: [1000, 0], sizes: [{ width: 300, height: 250 }] }
    ],
    'barra': [
      { viewport: [0, 0], sizes: [] }, // Sem anúncios em mobile
      { viewport: [1000, 0], sizes: [{ width: 300, height: 600 }, { width: 300, height: 250 }] }
    ],
    'meio': [
      { viewport: [0, 0], sizes: [{ width: 320, height: 50 }, { width: 320, height: 100 }] },
      { viewport: [750, 0], sizes: [{ width: 728, height: 90 }] },
      { viewport: [1050, 0], sizes: [{ width: 970, height: 90 }, { width: 970, height: 250 }] }
    ],
    'container': [
      { viewport: [0, 0], sizes: [{ width: 300, height: 250 }] },
      { viewport: [750, 0], sizes: [{ width: 728, height: 90 }] },
      { viewport: [1050, 0], sizes: [{ width: 728, height: 90 }] }
    ],    
    'rodape': [
      { viewport: [0, 0], sizes: [{ width: 320, height: 50 }] },
      { viewport: [750, 0], sizes: [{ width: 728, height: 90 }] }
    ],
    'inread': [
      { viewport: [0, 0], sizes: [{ width: 300, height: 250 }] },
      { viewport: [750, 0], sizes: [{ width: 300, height: 250 }, {width: 336, height: 280}] }
    ],
    'inread-full': [
      { viewport: [0, 0], sizes: [{ width: 300, height: 250 }] },
      { viewport: [750, 0], sizes: [{ width: 728, height: 90 }] },
      { viewport: [1050, 0], sizes: [{ width: 970, height: 250 }] }
    ],    
    // Posição padrão caso não seja especificada
    'default': [
      { viewport: [0, 0], sizes: [{ width: 300, height: 250 }] },
      { viewport: [750, 0], sizes: [{ width: 300, height: 250 }] }
    ]
  };

  /**
   * Classe principal do AdManager
   */
  class AdManager {
    /**
     * Cria uma instância do AdManager
     * @param {Partial<AdManagerConfig>} config - Configuração do AdManager
     */
    constructor(config = {}) {
      this.config = { ...defaultConfig, ...config };
      this.slots = new Map();
      this.initialized = false;
      this.googletag = null;
      this.resizeTimeout = null;
      this.refreshTimeout = null;
      this.slotRenderEndedListeners = new Map();
      this.slotSizes = new Map(); // Armazena os tamanhos reais dos slots renderizados
      this.lastRefreshTime = 0; // Armazena o timestamp do último refresh
      this.positionCounters = {}; // Contador para cada posição
      this.utmParams = {}; // Armazena os parâmetros UTM capturados da URL
      this.lastWindowWidth = typeof window !== 'undefined' ? window.innerWidth : 0; // Para detecção inteligente de resize
      this.initPromise = null; // Garante que o gpt.js seja injetado uma única vez
      this.slotIdCounter = 0; // Contador global e crescente para IDs gerados (evita IDs duplicados em SPA)
      this.visibilityListenerAttached = false;
      this.anchorSlot = null; // Slot out-of-page BOTTOM_ANCHOR (quando habilitado)
      this.interstitialSlot = null; // Slot out-of-page INTERSTITIAL (quando habilitado)
      this.anchorOffset = 0; // Altura visível do anchor (px), usada para subir widgets do rodapé
      this.anchorWatch = null; // Observers do anchor/DOM enquanto o anchor está ativo
    }

    /**
     * Interpreta flags que podem vir como boolean ou string ("yes", "sim", "true", "1")
     * @param {*} value
     * @returns {boolean}
     */
    isEnabled(value) {
      if (value === true || value === 1) return true;
      if (typeof value === 'string') {
        return ['yes', 'sim', 'true', '1', 'on'].includes(value.trim().toLowerCase());
      }
      return false;
    }

    /**
     * Caminho completo da unidade de anúncio (/networkCode/adUnitPath)
     * @returns {string}
     * @private
     */
    getAdUnitPath() {
      const netCode = this.config.networkCode.toString().startsWith('/') ? this.config.networkCode : `/${this.config.networkCode}`;
      const unitPath = this.config.adUnitPath.startsWith('/') ? this.config.adUnitPath : `/${this.config.adUnitPath}`;
      return `${netCode}${unitPath}`;
    }

    /**
     * Lista de seletores a desviar do anchor (padrões + config.bottomAnchorAvoid)
     * @returns {string}
     * @private
     */
    getAnchorAvoidSelector() {
      let extra = this.config.bottomAnchorAvoid;
      if (typeof extra === 'string') extra = extra.split(',');
      const list = DEFAULT_ANCHOR_AVOID.concat(Array.isArray(extra) ? extra : [])
        .map(sel => String(sel).trim())
        .filter(sel => {
          if (!sel) return false;
          try { document.querySelector(sel); return true; }
          catch (e) { console.warn(`[GoogleAdManager] bottomAnchorAvoid: seletor inválido "${sel}"`); return false; }
        });
      return list.join(',');
    }

    /**
     * Altura (px) do anchor que está efetivamente visível no rodapé.
     * Usa o `bottom` inline que o GPT define (0 = aberto, -90px = recolhido), que já é o valor final
     * mesmo durante a animação, para os widgets subirem/descerem junto com o anchor.
     * @param {HTMLElement} el
     * @returns {number}
     * @private
     */
    measureAnchor(el) {
      if (!el || !el.isConnected) return 0;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return 0;
      const height = el.offsetHeight;
      const bottom = parseFloat(el.style.bottom || cs.bottom) || 0;
      return Math.max(0, Math.min(height, Math.round(height + bottom)));
    }

    /**
     * Sobe (via `translate`) os widgets fixos do rodapé para não ficarem atrás do anchor.
     * Só afeta elementos fixed/sticky ancorados na parte de baixo da tela; elementos no topo
     * (ex.: One Tap no desktop) não são movidos.
     * @private
     */
    applyAnchorAvoidance() {
      const selector = this.anchorSelector;
      if (!selector) return;
      const offset = this.anchorOffset;
      const vh = window.innerHeight || document.documentElement.clientHeight;

      document.querySelectorAll(selector).forEach((el) => {
        // Evita mover duas vezes um elemento dentro de outro que já casou com a lista
        if (el.parentElement && el.parentElement.closest(selector)) return;

        const applied = parseFloat(el.dataset.gamAnchorShift || '0');
        const cs = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        // Posição original (sem o deslocamento que já aplicamos)
        const originalBottom = rect.bottom + applied;
        const isBottomFixed = (cs.position === 'fixed' || cs.position === 'sticky') &&
          rect.height > 0 && rect.height < vh * 0.6 && originalBottom > vh - Math.max(offset, applied) - 160;

        if (offset > 0 && isBottomFixed) {
          if (applied !== offset) {
            el.style.setProperty('transition', 'translate .3s ease', 'important');
            el.style.setProperty('translate', `0 -${offset}px`, 'important');
            el.dataset.gamAnchorShift = String(offset);
          }
        } else if (applied) {
          el.style.removeProperty('translate');
          delete el.dataset.gamAnchorShift;
        }
      });
    }

    /**
     * Ajusta o espaço no fim da página ao anchor. O GPT aplica um padding fixo no body (120px), que
     * sobra como faixa vazia sob o rodapé, principalmente com o anchor recolhido (5px visíveis).
     * @private
     */
    applyAnchorSpacing() {
      const body = document.body;
      if (!body) return;
      const spacing = this.config.bottomAnchorSpacing;
      const withSpacing = !(spacing === false || spacing === 0 ||
        (typeof spacing === 'string' && ['no', 'nao', 'não', 'false', '0', 'off'].includes(spacing.trim().toLowerCase())));
      const desired = `${this.bodyBasePadding + (withSpacing ? this.anchorOffset : 0)}px`;
      // Só escreve se mudou (evita laço com o MutationObserver do body)
      if (body.style.getPropertyValue('padding-bottom') !== desired || body.style.getPropertyPriority('padding-bottom') !== 'important') {
        body.style.setProperty('padding-bottom', desired, 'important');
      }
    }

    /**
     * Passa a acompanhar o anchor (abrir/recolher/remover) e o surgimento de widgets no rodapé
     * @param {HTMLElement} el - Elemento <ins> do anchor criado pelo GPT
     * @private
     */
    startAnchorAvoidance(el) {
      if (!el) return;
      this.stopAnchorAvoidance();
      this.anchorSelector = this.getAnchorAvoidSelector();

      let scheduled = null;
      // Padding-bottom original do tema (sem o padding inline que o GPT coloca no body)
      const body = document.body;
      body.style.removeProperty('padding-bottom');
      this.bodyBasePadding = parseFloat(getComputedStyle(body).paddingBottom) || 0;

      const update = () => {
        scheduled = null;
        this.anchorOffset = this.measureAnchor(el);
        document.documentElement.style.setProperty('--gam-bottom-anchor-height', `${this.anchorOffset}px`);
        document.documentElement.classList.toggle('gam-bottom-anchor-on', this.anchorOffset > 0);
        this.applyAnchorAvoidance();
        this.applyAnchorSpacing();
      };
      const schedule = () => {
        if (!scheduled) scheduled = window.setTimeout(update, 100);
      };

      // Mudanças no próprio anchor (o GPT altera o style ao recolher/expandir)
      const anchorObserver = new MutationObserver(schedule);
      anchorObserver.observe(el, { attributes: true, attributeFilter: ['style', 'class', 'hidden', 'aria-hidden'] });
      // Widgets que aparecem depois (One Tap, banner de consentimento) e remoção do anchor
      const domObserver = new MutationObserver(schedule);
      domObserver.observe(document.documentElement, { childList: true, subtree: true });
      window.addEventListener('resize', schedule);
      // O GPT reaplica o padding do body: reagir para manter o valor correto
      const bodyObserver = new MutationObserver(schedule);
      bodyObserver.observe(body, { attributes: true, attributeFilter: ['style'] });

      this.anchorWatch = { anchorObserver, domObserver, bodyObserver, schedule };
      update();
    }

    /**
     * Para de acompanhar o anchor e devolve os widgets à posição original
     * @private
     */
    stopAnchorAvoidance() {
      if (this.anchorWatch) {
        this.anchorWatch.anchorObserver.disconnect();
        this.anchorWatch.domObserver.disconnect();
        this.anchorWatch.bodyObserver.disconnect();
        window.removeEventListener('resize', this.anchorWatch.schedule);
        this.anchorWatch = null;
        // Devolve o padding do body ao tema
        if (document.body) document.body.style.removeProperty('padding-bottom');
      }
      this.anchorOffset = 0;
      document.documentElement.style.removeProperty('--gam-bottom-anchor-height');
      document.documentElement.classList.remove('gam-bottom-anchor-on');
      this.applyAnchorAvoidance();
    }

    /**
     * Define o slot BOTTOM_ANCHOR (anúncio fixo no rodapé gerenciado pelo GPT).
     * Deve rodar dentro de googletag.cmd, antes de enableServices().
     * @returns {boolean} true se o slot foi criado
     * @private
     */
    defineBottomAnchor() {
      if (this.anchorSlot) return true;

      const anchorSlot = this.googletag.defineOutOfPageSlot(
        this.getAdUnitPath(),
        this.googletag.enums.OutOfPageFormat.BOTTOM_ANCHOR
      );

      // O GPT retorna null quando a página/dispositivo não suporta anchor
      if (!anchorSlot) {
        this.log('BOTTOM_ANCHOR não suportado nesta página/dispositivo');
        return false;
      }

      const targeting = { pos: 'bottom_anchor', pos_index: 'bottom_anchor_1' };
      if (this.config.captureUtmParams) {
        Object.assign(targeting, this.utmParams);
      }
      anchorSlot.setConfig({ targeting });
      anchorSlot.addService(this.googletag.pubads());

      this.anchorSlot = anchorSlot;
      this.log('BOTTOM_ANCHOR definido');
      return true;
    }

    /**
     * Define o slot INTERSTITIAL (anúncio de tela cheia que o GPT exibe entre navegações).
     * Deve rodar dentro de googletag.cmd, antes de enableServices().
     * @returns {boolean} true se o slot foi criado
     * @private
     */
    defineInterstitial() {
      if (this.interstitialSlot) return true;

      const slot = this.googletag.defineOutOfPageSlot(
        this.getAdUnitPath(),
        this.googletag.enums.OutOfPageFormat.INTERSTITIAL
      );

      // O GPT retorna null quando a página/dispositivo não suporta interstitial
      if (!slot) {
        this.log('INTERSTITIAL não suportado nesta página/dispositivo');
        return false;
      }

      const targeting = { pos: 'interstitial', pos_index: 'interstitial_1' };
      if (this.config.captureUtmParams) {
        Object.assign(targeting, this.utmParams);
      }
      const slotConfig = { targeting };
      const triggers = this.config.interstitialTriggers;
      if (triggers && typeof triggers === 'object') {
        slotConfig.interstitial = { triggers };
      }
      slot.setConfig(slotConfig);
      slot.addService(this.googletag.pubads());

      this.interstitialSlot = slot;
      this.log('INTERSTITIAL definido', triggers || '');
      return true;
    }

    /**
     * Valor do key-value de refresh para um contador (0, 1, … max, depois 'max+')
     * @param {number} count
     * @returns {string}
     * @private
     */
    refreshTargetingValue(count) {
      const max = Math.max(1, parseInt(this.config.refreshTargetingMax, 10) || 5);
      return count >= max ? `${max}+` : String(count);
    }

    /**
     * Incrementa o contador de refresh dos slots e atualiza o key-value antes do refresh
     * @param {Array<{config: AdSlotConfig, slot: Object}>} entries
     * @private
     */
    bumpRefreshTargeting(entries) {
      const key = this.config.refreshTargetingKey;
      if (isBlank(key)) return;
      entries.forEach(({ config, slot }) => {
        config.refreshCount = (config.refreshCount || 0) + 1;
        slot.setConfig({ targeting: { [key]: this.refreshTargetingValue(config.refreshCount) } });
      });
    }

    /**
     * Log de depuração (somente com config.debug = true)
     */
    log(...args) {
      if (this.config.debug) {
        console.log('[GoogleAdManager]', ...args);
      }
    }

    /**
     * Valida o PPID antes de enviá-lo ao Google (evita envio de e-mail/PII em texto puro)
     * @param {string} value
     * @returns {boolean}
     */
    isValidPpid(value) {
      // Visitante sem hash (ex.: não logado): ignora em silêncio
      if (isBlank(value)) return false;
      if (typeof value !== 'string' || !PPID_PATTERN.test(value)) {
        console.warn('[GoogleAdManager] visitorEmailHash ignorado: o PPID deve ser um hash alfanumérico de 22 a 150 caracteres.');
        return false;
      }
      return true;
    }

    /**
     * Inicializa o Google Ad Manager
     * @returns {Promise<void>} Rejeita se o gpt.js não puder ser carregado (ex.: adblocker)
     */
    init() {
      if (this.initPromise) {
        return this.initPromise;
      }

      this.initPromise = new Promise((resolve, reject) => {
        // Captura os parâmetros UTM da URL se configurado
        if (this.config.captureUtmParams) {
          this.captureUtmParams();
        }

        // Adiciona o script do GPT de forma assíncrona
        const script = document.createElement('script');
        script.async = true;
        script.src = 'https://securepubads.g.doubleclick.net/tag/js/gpt.js';

        script.onerror = () => {
          // Permite uma nova tentativa de init() no futuro
          this.initPromise = null;
          script.remove();
          reject(new Error('GoogleAdManager: falha ao carregar o gpt.js (bloqueado ou indisponível).'));
        };

        script.onload = () => {
          // Garante que o objeto googletag esteja disponível
          window.googletag = window.googletag || { cmd: [] };
          this.googletag = window.googletag;
          
          // Configura o GPT
          this.googletag.cmd.push(() => {
            // Habilita o SRA (Single Request Architecture) se configurado
            if (this.config.enableSingleRequest) {
              this.googletag.pubads().enableSingleRequest();
            }
            
            // Colapsa divs vazias se configurado (API moderna: setConfig)
            // 'ON_NO_FILL' = colapsa após fetch se não houver anúncio (equivale ao antigo collapseEmptyDivs())
            this.googletag.setConfig({
              collapseDiv: this.config.collapseEmptyDivs ? 'ON_NO_FILL' : 'DISABLED'
            });

            // Requerimento estrito: desabilita o carregamento inicial APENAS se explicitamente solicitado
            // ATENÇÃO: Se disableInitialLoad for true, o LazyLoad nativo não renderiza automaticamente
            if (this.config.disableInitialLoad) {
              this.googletag.pubads().disableInitialLoad();
            }

            // Configura o LazyLoad nativo se habilitado (API moderna: setConfig)
            if (this.config.enableLazyLoad) {
              this.googletag.setConfig({
                lazyLoad: {
                  fetchMarginPercent: this.config.fetchMarginPercent,
                  renderMarginPercent: this.config.renderMarginPercent,
                  mobileScaling: this.config.mobileScaling
                }
              });
            }
            
            // Configura o PPID se visitorEmailHash estiver definido
            if (this.config.visitorEmailHash && this.isValidPpid(this.config.visitorEmailHash)) {
              this.googletag.pubads().setPublisherProvidedId(this.config.visitorEmailHash);
            }
            // Configura o Navegg Analytics Caso Precise

            if (this.config.nvgAnalytics) {
              try {
                const persona = JSON.parse(window.localStorage.getItem(this.config.nvgAnalytics));
                if (persona && typeof persona === 'object') {
                  Object.keys(persona).forEach((col) => {
                    const name = ('nvg_' + col).substring(0, 10);
                    this.googletag.setConfig({ targeting: { [name]: persona[col] } });
                    if (typeof window.GA_googleAddAttr === 'function') {
                      window.GA_googleAddAttr(name, persona[col]);
                    }
                  });
                }
              } catch (e) {
                this.log('Navegg: não foi possível ler a persona', e);
              }
            }
            
            
            // Configura os targets globais
            this.setupGlobalTargeting();
            
            // Configura o evento slotRenderEnded para centralização
            this.googletag.pubads().addEventListener('slotRenderEnded', (event) => {
              this.handleSlotRenderEnded(event);
            });
            
            // Configura o evento impressionViewable para rastrear visibilidade
            this.googletag.pubads().addEventListener('impressionViewable', (event) => {
              const slotId = event.slot.getSlotElementId();
              const slotConfig = this.slots.get(slotId);
              
              if (slotConfig) {
                slotConfig.isVisible = true;
                this.log(`Slot ${slotId} está visível`);
              }
            });

            // Define o BOTTOM_ANCHOR se habilitado (antes de enableServices)
            const hasAnchor = this.isEnabled(this.config.bottomAnchor) && this.defineBottomAnchor();

            // Define o INTERSTITIAL se habilitado (antes de enableServices)
            const hasInterstitial = this.isEnabled(this.config.interstitial) && this.defineInterstitial();

            // Ativa os serviços
            this.googletag.enableServices();

            // Exibe o anchor (o GPT cria e posiciona o container fixo sozinho)
            if (hasAnchor) {
              this.googletag.display(this.anchorSlot);
            }

            // Registra o interstitial (o GPT decide quando exibir: navegação ou gatilhos configurados)
            if (hasInterstitial) {
              this.googletag.display(this.interstitialSlot);
            }

            // Listener único de visibilidade da aba para o refresh automático
            this.setupVisibilityListener();

            this.initialized = true;
            resolve();
          });
        };

        document.head.appendChild(script);
      });

      return this.initPromise;
    }

    /**
     * Registra (uma única vez) o listener de visibilidade da aba.
     * Ao voltar para a aba, atualiza os anúncios se o intervalo de refresh já tiver passado.
     */
    setupVisibilityListener() {
      if (this.visibilityListenerAttached) return;
      this.visibilityListenerAttached = true;

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible') return;
        if (!this.config.refresh || this.config.refresh <= 0) return;

        const refreshInterval = this.config.refresh * 1000;
        if (Date.now() - this.lastRefreshTime >= refreshInterval) {
          this.refreshAds();
          // Reinicia o ciclo do timer a partir deste refresh
          this.setupRefresh();
        }
      });
    }

    /**
     * Captura os parâmetros UTM da URL atual
     */
    captureUtmParams() {
      // Lista de parâmetros UTM a serem capturados
      const utmParamsList = [
        'utm_campaign',
        'utm_content',
        'utm_id',
        'utm_medium',
        'utm_source',
        'utm_term'
      ];
      
      // Obtém os parâmetros da URL atual
      const urlParams = new URLSearchParams(window.location.search);
      
      // Captura cada parâmetro UTM se existir
      // Valores vêm da URL (controlados por qualquer visitante): sanitiza antes de usar no targeting
      utmParamsList.forEach(param => {
        const raw = urlParams.get(param);
        const value = raw ? sanitizeTargetingValue(raw) : '';
        if (value) {
          this.utmParams[param] = value;
        }
      });

      // Persistência na sessão: UTMs na URL substituem os guardados (novo clique de campanha);
      // sem UTMs na URL, reaplica os da sessão (páginas seguintes da mesma visita)
      if (this.config.persistUtmParams) {
        try {
          const storage = window.sessionStorage;
          if (Object.keys(this.utmParams).length > 0) {
            storage.setItem(UTM_STORAGE_KEY, JSON.stringify(this.utmParams));
          } else {
            const saved = JSON.parse(storage.getItem(UTM_STORAGE_KEY) || 'null');
            if (saved && typeof saved === 'object') {
              utmParamsList.forEach(param => {
                const value = saved[param] ? sanitizeTargetingValue(saved[param]) : '';
                if (value) this.utmParams[param] = value;
              });
              if (Object.keys(this.utmParams).length > 0) {
                this.log('Parâmetros UTM restaurados da sessão');
              }
            }
          }
        } catch (e) {
          // sessionStorage indisponível (modo privado, bloqueio de storage): segue só com a URL
          this.log('sessionStorage indisponível para os UTMs', e);
        }
      }

      // Log dos parâmetros UTM capturados
      if (Object.keys(this.utmParams).length > 0) {
        this.log('Parâmetros UTM capturados:', this.utmParams);
      }
    }

    /**
     * Configura os targets globais
     */
    setupGlobalTargeting() {
      // Targets padrão da configuração
      const targetingParams = [
        { key: 'pageAttributes', value: this.config.pageAttributes },
        { key: 'pagePostAuthor', value: this.config.pagePostAuthor },
        { key: 'pagePostTermsCat', value: this.config.pagePostTermsCat },
        { key: 'pagePostTermsTag', value: this.config.pagePostTermsTag },
        { key: 'pagePostType', value: this.config.pagePostType },
        { key: 'pagePostType2', value: this.config.pagePostType2 },
        { key: 'postID', value: this.config.postID }
      ];

      
      // Constrói o objeto de targeting e aplica via setConfig (API moderna do GPT)
      const pageTargeting = {};
      targetingParams.forEach(param => {
        if (isBlank(param.value)) return;
        // Em arrays, descarta itens vazios (ex.: ['jogos', 'undefined'])
        pageTargeting[param.key] = Array.isArray(param.value)
          ? param.value.filter(item => !isBlank(item))
          : param.value;
      });
      
      // Adiciona os parâmetros UTM ao targeting global
      if (this.config.captureUtmParams) {
        Object.entries(this.utmParams).forEach(([key, value]) => {
          pageTargeting[key] = value;
        });
      }
      
      // Aplica todos os targets de página via setConfig (substitui pubads().setTargeting())
      if (Object.keys(pageTargeting).length > 0) {
        this.googletag.setConfig({ targeting: pageTargeting });
      }
    }
    
    /**
     * Manipula o evento slotRenderEnded para aplicar tamanho real e centralização
     * @param {Event} event - Evento slotRenderEnded
     */
    handleSlotRenderEnded(event) {
      // O BOTTOM_ANCHOR tem layout próprio controlado pelo GPT: não mexer em tamanho/margens
      if (this.anchorSlot && event.slot === this.anchorSlot) {
        this.log(`BOTTOM_ANCHOR renderizado${event.isEmpty ? ' (vazio)' : ''}`);
        if (event.isEmpty) {
          this.stopAnchorAvoidance();
        } else {
          this.startAnchorAvoidance(document.getElementById(event.slot.getSlotElementId()));
        }
        return;
      }

      // Obtém o ID do slot
      const slotId = event.slot.getSlotElementId();
      
      // Verifica se o slot existe
      const element = document.getElementById(slotId);
      if (!element) return;
      
      // Marca o slot como carregado
      const slotConfig = this.slots.get(slotId);
      if (slotConfig) {
        slotConfig.isLoaded = true;
      }
      
      // Obtém o tamanho do anúncio (null quando o slot volta vazio)
      const size = event.size;

      // Se o tamanho for um array [width, height]
      if (!event.isEmpty && Array.isArray(size) && size.length === 2) {
        const [width, height] = size;
        
        // Armazena o tamanho real do slot
        this.slotSizes.set(slotId, { width, height });
        
        // Obtém a posição do elemento
        const position = element.dataset.pos || 'default';
        
        // Aplica o tamanho real ao elemento
        this.applyRealSize(element, width, height, position);
      }
      
      // Executa listeners personalizados (também em slots vazios: use event.isEmpty para tratar no-fill)
      if (this.slotRenderEndedListeners.has(slotId)) {
        const listeners = this.slotRenderEndedListeners.get(slotId);
        listeners.forEach(listener => listener(event));
      }
    }

    /**
     * Aplica o tamanho real ao elemento e configura centralização/margem negativa
     * @param {HTMLElement} element - Elemento do anúncio
     * @param {number} width - Largura do anúncio
     * @param {number} height - Altura do anúncio
     * @param {string} position - Posição do anúncio
     */
    applyRealSize(element, width, height, position) {
      // Verifica se o elemento existe
      if (!element) return;
      
      // Obtém o contêiner pai
      const parent = element.parentElement;
      const parentWidth = parent ? parent.offsetWidth : window.innerWidth;
      
      // Aplica o tamanho real ao elemento
      element.style.width = `${width}px`;
      element.style.height = `${height}px`;
      
      // Centraliza o anúncio se configurado
      if (this.config.centering) {
        if (width <= parentWidth) {
          // Se o anúncio for menor que o contêiner, centraliza normalmente
          element.style.margin = '0 auto';
          element.style.display = 'block';
        } else if (this.config.applyNegativeMargin) {
          // Se o anúncio for maior que o contêiner e applyNegativeMargin estiver ativado
          // Calcula a margem negativa necessária para centralizar
          const marginLeft = (parentWidth - width) / 2;
          
          // Verifica se há configuração específica de margem para esta posição
          const marginConfig = this.config.marginConfig[position];
          
          if (marginConfig) {
            // Remove margin auto antes
            element.style.margin = '0px';

            // Aplica margem esquerda
            if (marginConfig.left !== undefined) {
              element.style.marginLeft = `${marginConfig.left}px`;
            }

            // Aplica margem direita (opcional)
            if (marginConfig.right !== undefined) {
              element.style.marginRight = `${marginConfig.right}px`;
            }
          } else {
            // Aplica margem calculada automaticamente
            element.style.marginLeft = `${marginLeft}px`;
          }
          
          element.style.display = 'block';
        }
      }
      
      // Procura por iframes dentro do elemento (comum em anúncios)
      setTimeout(() => {
        const iframes = element.querySelectorAll('iframe');
        if (iframes.length > 0) {
          iframes.forEach(iframe => {
            // Ajusta o iframe para o tamanho real
            iframe.style.width = `${width}px`;
            iframe.style.height = `${height}px`;
          });
        }
        
        // Procura por divs do Google dentro do elemento
        const googleDivs = element.querySelectorAll('div[id^="google_ads_iframe_"]');
        if (googleDivs.length > 0) {
          googleDivs.forEach(div => {
            div.style.width = `${width}px`;
            div.style.height = `${height}px`;
          });
        }
      }, 100);
    }

    /**
     * Detecta e configura todos os slots de anúncios na página
     */
    detectAdSlots() {
      if (!this.initialized) {
        console.warn('AdManager não inicializado. Execute init() primeiro.');
        return;
      }

      // Remove do GPT os slots cujos elementos saíram do DOM (navegação em SPA)
      this.cleanupRemovedSlots();

      // Próximo índice de cada posição = maior índice ainda em uso + 1
      const nextIndex = {};
      this.slots.forEach((slotConfig) => {
        nextIndex[slotConfig.position] = Math.max(nextIndex[slotConfig.position] || 0, slotConfig.index);
      });

      // Processa apenas as divs '.pubad' que ainda não foram registradas
      // (redefinir slots existentes falharia no GPT e perderia o estado isLoaded/isVisible)
      const adDivs = document.querySelectorAll('.pubad');
      
      adDivs.forEach((element) => {
        if (element.id && this.slots.has(element.id) && this.slots.get(element.id).element === element) return;

        // Se não tiver ID, gera um único (contador crescente + checagem no DOM)
        if (!element.id) {
          let id;
          do {
            id = `ad-slot-${this.slotIdCounter++}`;
          } while (document.getElementById(id));
          element.id = id;
        }
        const id = element.id;
        
        // Obtém a posição do atributo data-pos ou usa 'default'
        const position = element.dataset.pos || 'default';
        
        // Índice sequencial da posição (ex: meio_1, meio_2)
        const index = (nextIndex[position] || 0) + 1;
        nextIndex[position] = index;
        const positionWithIndex = `${position}_${index}`;
        
        // Registra o índice no elemento
        element.dataset.posIndex = positionWithIndex;
        
        // Obtém o mapeamento de tamanhos para esta posição
        const sizeMapping = adSizesByPosition[position] || adSizesByPosition.default;
        
        // Obtém os tamanhos para a viewport atual
        const currentSizes = this.getCurrentSizes(sizeMapping);
        
        // Configura o slot
        const slotConfig = {
          id,
          element,
          sizes: currentSizes,
          sizeMapping,
          position,
          index,
          positionWithIndex,
          isLoaded: false,
          isVisible: false,
          gptSlot: null
        };
        
        this.slots.set(id, slotConfig);
        
        // Define o slot no GPT
        this.defineSlot(slotConfig);
      });

      // Contadores de posição (slots ativos)
      this.positionCounters = {};
      this.slots.forEach((slotConfig) => {
        this.positionCounters[slotConfig.position] = (this.positionCounters[slotConfig.position] || 0) + 1;
      });

      // Configura o refresh automático se habilitado (e ainda não agendado)
      if (!this.refreshTimeout) {
        this.setupRefresh();
      }
      
      // Log para debug
      this.log('Posições detectadas:', this.positionCounters);
      this.log('Slots configurados:', this.slots);
    }

    /**
     * Destrói no GPT os slots cujos elementos não estão mais no documento
     * @private
     */
    cleanupRemovedSlots() {
      const removed = [];
      this.slots.forEach((slotConfig, id) => {
        // Elemento removido ou substituído por outro com o mesmo ID (re-render do framework)
        if (document.getElementById(id) !== slotConfig.element) {
          removed.push(slotConfig);
          this.slots.delete(id);
          this.slotSizes.delete(id);
        }
      });

      const gptSlots = removed.map(slotConfig => slotConfig.gptSlot).filter(Boolean);
      if (gptSlots.length > 0) {
        this.googletag.cmd.push(() => {
          this.googletag.destroySlots(gptSlots);
        });
        this.log(`${gptSlots.length} slot(s) removido(s) do GPT`);
      }
    }

    /**
     * Retorna o slot do GPT associado a um ID de elemento
     * @param {string} slotId
     * @returns {Object|undefined}
     * @private
     */
    getGptSlot(slotId) {
      const slotConfig = this.slots.get(slotId);
      if (slotConfig && slotConfig.gptSlot) return slotConfig.gptSlot;
      return this.googletag.pubads().getSlots().find(slot => slot.getSlotElementId() === slotId);
    }

    /**
     * Carrega um anúncio específico
     * @param {string} slotId - ID do slot
     */
    loadAd(slotId) {
      const slotConfig = this.slots.get(slotId);
      if (!slotConfig || slotConfig.isLoaded) return;
      
      this.googletag.cmd.push(() => {
        const slot = this.getGptSlot(slotId);
        if (!slot) {
          console.warn(`[GoogleAdManager] Slot ${slotId} não encontrado no GPT.`);
          return;
        }
        // Solicita o anúncio
        this.googletag.pubads().refresh([slot]);
        this.log(`Anúncio ${slotId} carregado`);
      });
    }

    /**
     * Define um slot no GPT
     * @param {AdSlotConfig} config - Configuração do slot
     * @private
     */
    defineSlot(config) {
      this.googletag.cmd.push(() => {
        // Cria o caminho completo da unidade de anúncio protegendo contra sintaxe inválida
        const adUnitPath = this.getAdUnitPath();
        
        // Define o slot com os tamanhos disponíveis
        const slot = this.googletag.defineSlot(
          adUnitPath,
          config.sizes.map(size => [size.width, size.height]),
          config.id
        );
        
        if (!slot) {
          console.warn(`[GoogleAdManager] Não foi possível definir o slot: ${config.id}`);
          return;
        }

        // Guarda a referência para refresh/destroy sem varrer getSlots()
        config.gptSlot = slot;

        // Adiciona o mapeamento de tamanhos responsivos
        if (config.sizeMapping && config.sizeMapping.length > 0) {
          const sizeMapping = this.googletag.sizeMapping();
          
          config.sizeMapping.forEach(mapping => {
            sizeMapping.addSize(
              mapping.viewport,
              mapping.sizes.length > 0 
                ? mapping.sizes.map(size => [size.width, size.height]) 
                : []
            );
          });
          
          slot.defineSizeMapping(sizeMapping.build());
        }
        
        // Constrói o objeto de targeting do slot e aplica via setConfig (API moderna do GPT)
        const slotTargeting = {
          pos: config.position,
          pos_index: config.positionWithIndex
        };

        // Contador de refresh: 0 na primeira impressão (incrementado em refreshAds)
        if (!isBlank(this.config.refreshTargetingKey)) {
          config.refreshCount = 0;
          slotTargeting[this.config.refreshTargetingKey] = this.refreshTargetingValue(0);
        }
        
        // Adiciona os parâmetros UTM ao targeting do slot
        if (this.config.captureUtmParams) {
          Object.entries(this.utmParams).forEach(([key, value]) => {
            slotTargeting[key] = value;
          });
        }
        
        // Adiciona targeting customizado do slot se disponível
        if (config.targeting) {
          Object.entries(config.targeting).forEach(([key, value]) => {
            slotTargeting[key] = value;
          });
        }
        
        // Aplica todo o targeting do slot em uma única chamada (substitui slot.setTargeting())
        slot.setConfig({ targeting: slotTargeting });
        
        // Adiciona o slot
        slot.addService(this.googletag.pubads());
        
        // Aciona o display nativo do GPT. Se o LazyLoad nativo estiver ativo,
        // ele apenas registrará o slot e pausará o fetch até estar visível.
        this.googletag.display(config.id);
      });
    }

    /**
     * Configura o refresh automático dos anúncios
     */
    setupRefresh() {
      // Limpa qualquer timeout existente
      if (this.refreshTimeout) {
        clearTimeout(this.refreshTimeout);
        this.refreshTimeout = null;
      }
      
      // Verifica se o refresh está habilitado
      if (this.config.refresh && this.config.refresh > 0) {
        const refreshInterval = this.config.refresh * 1000; // Converte para milissegundos

        // Marca o início do ciclo para o cálculo do listener de visibilidade
        if (!this.lastRefreshTime) {
          this.lastRefreshTime = Date.now();
        }
        
        // Configura o refresh automático (o listener de visibilidade é registrado uma única vez no init)
        this.refreshTimeout = setTimeout(() => {
          this.refreshTimeout = null;
          this.refreshAds();
          // Configura o próximo refresh
          this.setupRefresh();
        }, refreshInterval);
      }
    }

    /**
     * Verifica se um elemento está visível na viewport
     * @param {HTMLElement} element - Elemento a ser verificado
     * @returns {boolean} - Verdadeiro se o elemento estiver visível
     */
    isElementVisible(element) {
      if (!element) return false;
      
      // Verificação de visibilidade pelo posicionamento do elemento na janela
      const rect = element.getBoundingClientRect();
      const windowHeight = window.innerHeight || document.documentElement.clientHeight;
      
      return (
        rect.top <= windowHeight &&
        rect.bottom >= 0
      );
    }

    /**
     * Obtém os tamanhos para a viewport atual
     * @param {AdSizeMapping[]} sizeMapping - Mapeamento de tamanhos
     * @returns {AdSize[]} Tamanhos para a viewport atual
     * @private
     */
    getCurrentSizes(sizeMapping) {
      // Ordena o mapeamento do maior para o menor
      const sortedMapping = [...sizeMapping].sort((a, b) => {
        return b.viewport[0] - a.viewport[0];
      });
      
      const viewportWidth = window.innerWidth;
      
      // Encontra o primeiro mapeamento que se encaixa na viewport atual
      for (const mapping of sortedMapping) {
        if (viewportWidth >= mapping.viewport[0]) {
          return mapping.sizes;
        }
      }
      
      // Retorna tamanhos padrão se nenhum mapeamento for encontrado
      return [{ width: 300, height: 250 }];
    }

    /**
     * Atualiza os anúncios quando a viewport muda ou manualmente
     */
    refreshAds() {
      if (!this.initialized) return;

      // Não atualiza anúncios com a aba em segundo plano (política de refresh do GAM).
      // Ao voltar para a aba, o listener de visibilidade faz o refresh pendente.
      if (document.hidden) {
        this.log('Refresh ignorado: aba em segundo plano');
        return;
      }
      
      this.googletag.cmd.push(() => {
        // Se deve atualizar apenas anúncios visíveis
        if (this.config.refreshOnlyVisible) {
          const visibleSlots = [];
          const visibleEntries = [];
          
          // Verifica quais slots estão visíveis
          this.slots.forEach((config, id) => {
            const element = document.getElementById(id);
            if (element && this.isElementVisible(element)) {
              const slot = this.getGptSlot(id);
              if (slot) {
                visibleSlots.push(slot);
                visibleEntries.push({ config, slot });
              }
            }
          });
          
          // Atualiza apenas os slots visíveis
          if (visibleSlots.length > 0) {
            this.bumpRefreshTargeting(visibleEntries);
            this.googletag.pubads().refresh(visibleSlots);
            this.log(`Atualizados ${visibleSlots.length} anúncios visíveis em ${new Date().toLocaleTimeString()}`);
          }
        } else {
          // Atualiza todos os anúncios
          const entries = [];
          this.slots.forEach((config, id) => {
            const slot = this.getGptSlot(id);
            if (slot) entries.push({ config, slot });
          });
          this.bumpRefreshTargeting(entries);
          this.googletag.pubads().refresh();
          this.log(`Todos os anúncios atualizados em ${new Date().toLocaleTimeString()}`);
        }
        
        // Registra o timestamp do refresh
        this.lastRefreshTime = Date.now();
      });
    }

    /**
     * Configura o evento de redimensionamento para atualizar anúncios apenas se necessário
     */
    setupResizeListener() {
      window.addEventListener('resize', () => {
        if (this.resizeTimeout) {
          window.clearTimeout(this.resizeTimeout);
        }
        
        // Debounce maior para evitar atualizações durante o redimensionamento contínuo
        this.resizeTimeout = window.setTimeout(() => {
          const currentWidth = window.innerWidth;
          
          // Breakpoints definidos pelas configurações do mapeamento (adSizesByPosition)
          const breakpoints = [750, 1000, 1050, 1300];
          
          let crossedBreakpoint = false;
          for (const bp of breakpoints) {
            // Verifica se a largura cruzou o breakpoint em qualquer direção
            if ((this.lastWindowWidth < bp && currentWidth >= bp) || 
                (this.lastWindowWidth >= bp && currentWidth < bp)) {
              crossedBreakpoint = true;
              break;
            }
          }
          
          if (crossedBreakpoint) {
            this.lastWindowWidth = currentWidth;
            this.refreshAds();
          }
        }, 500);
      });
    }

    /**
     * Configura o mapeamento de tamanhos para uma posição específica
     * @param {string} position - Nome da posição
     * @param {AdSizeMapping[]} mapping - Mapeamento de tamanhos
     */
    setPositionSizeMapping(position, mapping) {
      if (Array.isArray(mapping) && mapping.length > 0) {
        adSizesByPosition[position] = mapping;
      }
    }

    /**
     * Adiciona uma nova posição com mapeamento de tamanhos
     * @param {string} position - Nome da posição
     * @param {AdSizeMapping[]} mapping - Mapeamento de tamanhos
     */
    addPosition(position, mapping) {
      this.setPositionSizeMapping(position, mapping);
    }

    /**
     * Adiciona um listener para o evento slotRenderEnded
     * @param {string} slotId - ID do slot
     * @param {Function} listener - Função de callback
     */
    addSlotRenderEndedListener(slotId, listener) {
      if (!this.slotRenderEndedListeners.has(slotId)) {
        this.slotRenderEndedListeners.set(slotId, []);
      }
      
      this.slotRenderEndedListeners.get(slotId).push(listener);
    }

    /**
     * Configura a margem negativa para uma posição específica
     * @param {string} position - Nome da posição
     * @param {Object} marginConfig - Configuração de margem (left, right)
     */
    setPositionMargin(position, marginConfig) {
      if (!this.config.marginConfig) {
        this.config.marginConfig = {};
      }
      
      this.config.marginConfig[position] = marginConfig;
      
      // Reaplicar margens para slots já renderizados com esta posição
      this.slots.forEach((config, id) => {
        if (config.position === position && this.slotSizes.has(id)) {
          const element = document.getElementById(id);
          if (element) {
            const size = this.slotSizes.get(id);
            this.applyRealSize(element, size.width, size.height, position);
          }
        }
      });
    }

    /**
     * Obtém o tamanho real de um slot renderizado
     * @param {string} slotId - ID do slot
     * @returns {Object|null} Tamanho do slot ou null se não encontrado
     */
    getSlotSize(slotId) {
      return this.slotSizes.get(slotId) || null;
    }

    /**
     * Aplica manualmente o tamanho real a um slot
     * @param {string} slotId - ID do slot
     * @param {number} width - Largura do slot
     * @param {number} height - Altura do slot
     */
    applySlotSize(slotId, width, height) {
      const element = document.getElementById(slotId);
      if (!element) return;
      
      const position = element.dataset.pos || 'default';
      this.slotSizes.set(slotId, { width, height });
      this.applyRealSize(element, width, height, position);
    }

    /**
     * Atualiza a configuração do AdManager
     * @param {Partial<AdManagerConfig>} config - Nova configuração
     */
    updateConfig(config) {
      // Atualiza a configuração
      Object.assign(this.config, config);
      
      // Atualiza o PPID se visitorEmailHash foi alterado
      if (config.visitorEmailHash && this.initialized && this.isValidPpid(config.visitorEmailHash)) {
        this.googletag.cmd.push(() => {
          this.googletag.pubads().setPublisherProvidedId(this.config.visitorEmailHash);
        });
      }
      
      // Reconfigura o refresh automático se o valor foi alterado
      if (config.refresh !== undefined) {
        this.setupRefresh();
      }
      
      // Recaptura os parâmetros UTM se a configuração foi alterada
      if (config.captureUtmParams !== undefined && config.captureUtmParams) {
        this.captureUtmParams();
      }
    }
    
    /**
     * Obtém informações sobre as posições enumeradas
     * @returns {Object} Objeto com contadores de posição
     */
    getPositionInfo() {
      return {
        counters: { ...this.positionCounters },
        slots: Array.from(this.slots.values()).map(slot => ({
          id: slot.id,
          position: slot.position,
          positionWithIndex: slot.positionWithIndex,
          isLoaded: slot.isLoaded,
          isVisible: slot.isVisible
        }))
      };
    }
    
    /**
     * Obtém os parâmetros UTM capturados
     * @returns {Object} Objeto com os parâmetros UTM
     */
    getUtmParams() {
      return { ...this.utmParams };
    }
  }

  // Cria uma instância global do AdManager
  const adManager = new AdManager();

  // Evita registrar resize/MutationObserver mais de uma vez em chamadas repetidas de init()
  let facadeSetupDone = false;
  
  // Expõe a API pública
  window.GoogleAdManager = {
    /**
     * Inicializa o AdManager com configuração personalizada
     * @param {Partial<AdManagerConfig>} config - Configuração do AdManager
     * @returns {Promise<void>}
     */
    init: function(config = {}) {
      // Bloqueia o uso fora dos domínios autorizados (nada é carregado nem enviado ao GPT)
      if (!isDomainAllowed(window.location.hostname)) {
        console.warn(`[GoogleAdManager] Domínio "${window.location.hostname}" não autorizado. Hospede sua própria cópia: https://github.com/ADTECBR/jsadtec`);
        return Promise.reject(new Error('GoogleAdManager: domínio não autorizado.'));
      }

      // Atualiza a configuração
      Object.assign(adManager.config, config);
      
      // Inicializa o AdManager (rejeita se o gpt.js for bloqueado)
      return adManager.init().then(() => {
        // Detecta os slots de anúncios
        adManager.detectAdSlots();

        // Listeners globais (resize, MutationObserver) são configurados uma única vez,
        // mesmo que init() seja chamado várias vezes
        if (facadeSetupDone) return;
        facadeSetupDone = true;

        adManager.log(`v${VERSION} inicializado`);
        
        // Configura o listener de redimensionamento
        adManager.setupResizeListener();
        
        // Setup de timeout para Debounce do MutationObserver
        let mutationObserverTimeout = null;
        
        // Configura um MutationObserver otimizado para detectar novos slots de anúncios
        const observer = new MutationObserver((mutations) => {
          let shouldRefresh = false;
          
          for (const mutation of mutations) {
            if (mutation.type === 'childList') {
              // Novos slots (addedNodes) ou slots removidos em navegação SPA (removedNodes)
              for (const node of [...mutation.addedNodes, ...mutation.removedNodes]) {
                if (node.nodeType === Node.ELEMENT_NODE) {
                  // Primeiro verifica se o próprio nó é o anúncio (muito rápido)
                  if (node.classList && node.classList.contains('pubad')) {
                    shouldRefresh = true;
                    break;
                  }
                  // Se não, busca nos filhos sem processamento duplo complexo
                  if (node.querySelector && node.querySelector('.pubad')) {
                    shouldRefresh = true;
                    break;
                  }
                }
              }
            }
            if (shouldRefresh) break;
          }
          
          if (shouldRefresh) {
            // Aplica um Debounce de 300ms para evitar travamentos na thread principal
            if (mutationObserverTimeout) {
              window.clearTimeout(mutationObserverTimeout);
            }
            mutationObserverTimeout = window.setTimeout(() => {
              adManager.detectAdSlots();
            }, 300);
          }
        });
        
        // Observa mudanças no DOM
        observer.observe(document.body, {
          childList: true,
          subtree: true
        });

        // Configura um timeout para aplicar tamanhos reais aos anúncios
        // que podem ter sido renderizados antes da configuração do listener
        setTimeout(() => {
          adManager.slots.forEach((config, id) => {
            const element = document.getElementById(id);
            if (element) {
              // Procura por iframes dentro do elemento
              const iframes = element.querySelectorAll('iframe');
              if (iframes.length > 0) {
                const iframe = iframes[0];
                const width = parseInt(iframe.width, 10) || iframe.offsetWidth;
                const height = parseInt(iframe.height, 10) || iframe.offsetHeight;
                
                if (width && height) {
                  adManager.applySlotSize(id, width, height);
                }
              }
            }
          });
        }, 1000);
      });
    },
    
    /**
     * Atualiza manualmente os anúncios
     * @param {boolean} [onlyVisible=true] - Atualizar apenas anúncios visíveis
     */
    refresh: function(onlyVisible = true) {
      // Salva a configuração atual
      const originalConfig = adManager.config.refreshOnlyVisible;
      
      // Aplica a configuração temporária
      adManager.config.refreshOnlyVisible = onlyVisible;
      
      // Atualiza os anúncios
      adManager.refreshAds();
      
      // Restaura a configuração original
      adManager.config.refreshOnlyVisible = originalConfig;
    },
    
    /**
     * Carrega manualmente um anúncio específico
     * @param {string} slotId - ID do slot
     */
    loadAd: function(slotId) {
      adManager.loadAd(slotId);
    },
    
    /**
     * Configura o mapeamento de tamanhos para uma posição específica
     * @param {string} position - Nome da posição
     * @param {AdSizeMapping[]} mapping - Mapeamento de tamanhos
     */
    setPositionSizeMapping: function(position, mapping) {
      adManager.setPositionSizeMapping(position, mapping);
    },
    
    /**
     * Adiciona uma nova posição com mapeamento de tamanhos
     * @param {string} position - Nome da posição
     * @param {AdSizeMapping[]} mapping - Mapeamento de tamanhos
     */
    addPosition: function(position, mapping) {
      adManager.addPosition(position, mapping);
    },

    /**
     * Adiciona um listener para o evento slotRenderEnded
     * @param {string} slotId - ID do slot
     * @param {Function} listener - Função de callback
     */
    addSlotRenderEndedListener: function(slotId, listener) {
      adManager.addSlotRenderEndedListener(slotId, listener);
    },

    /**
     * Configura a margem negativa para uma posição específica
     * @param {string} position - Nome da posição
     * @param {Object} marginConfig - Configuração de margem (left, right)
     */
    setPositionMargin: function(position, marginConfig) {
      adManager.setPositionMargin(position, marginConfig);
    },

    /**
     * Obtém o tamanho real de um slot renderizado
     * @param {string} slotId - ID do slot
     * @returns {Object|null} Tamanho do slot ou null se não encontrado
     */
    getSlotSize: function(slotId) {
      return adManager.getSlotSize(slotId);
    },

    /**
     * Aplica manualmente o tamanho real a um slot
     * @param {string} slotId - ID do slot
     * @param {number} width - Largura do slot
     * @param {number} height - Altura do slot
     */
    applySlotSize: function(slotId, width, height) {
      adManager.applySlotSize(slotId, width, height);
    },

    /**
     * Atualiza a configuração do AdManager
     * @param {Partial<AdManagerConfig>} config - Nova configuração
     */
    updateConfig: function(config) {
      adManager.updateConfig(config);
    },
    
    /**
     * Obtém informações sobre as posições enumeradas
     * @returns {Object} Objeto com contadores de posição
     */
    getPositionInfo: function() {
      return adManager.getPositionInfo();
    },
    
    /**
     * Verifica se um elemento está visível na viewport
     * @param {string} slotId - ID do slot
     * @returns {boolean} - Verdadeiro se o elemento estiver visível
     */
    isSlotVisible: function(slotId) {
      const element = document.getElementById(slotId);
      return adManager.isElementVisible(element);
    },
    
    /**
     * Obtém os parâmetros UTM capturados da URL
     * @returns {Object} Objeto com os parâmetros UTM
     */
    getUtmParams: function() {
      return adManager.getUtmParams();
    }
  };

})(window, document);
