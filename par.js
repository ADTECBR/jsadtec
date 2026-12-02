/**
 * Este script cria uma barra de navegação no topo da página com links para sites parceiros.
 * As configurações de cor, tamanho e classe CSS podem ser passadas via parâmetros na URL do script.
 * Exemplo: <script src="https://servidor/caminho/par.js?cor1=FFFFFF&cor2=FF0000&tamanho=800&classeMenu=minha-classe-responsiva"></script>
 * Cores: informe o hex sem '#' (ex: cor1=333333) ou codificado (cor1=%23333333). Um '#' literal na URL
 * inicia o fragmento e faz o navegador descartar todos os parâmetros seguintes.
 * classeMenu aceita uma ou mais classes separadas por espaço (codifique o espaço como %20).
 */

(function() {
    // Função para obter parâmetros da URL do script
    function getScriptParameters() {
        // document.currentScript é o próprio <script> em execução (scripts síncronos e async)
        let currentScript = document.currentScript;

        // Fallback: procura um script cujo arquivo seja exatamente "par.js"
        if (!currentScript || !currentScript.src) {
            const scripts = document.getElementsByTagName("script");
            for (let i = 0; i < scripts.length; i++) {
                if (/(^|\/)par\.js(\?|#|$)/.test(scripts[i].src)) {
                    currentScript = scripts[i];
                    break;
                }
            }
        }

        if (!currentScript) {
            console.error("Script atual não encontrado.");
            return {};
        }

        const url = new URL(currentScript.src);
        const params = {};
        for (const [key, value] of url.searchParams.entries()) {
            params[key] = value;
        }
        return params;
    }

    const params = getScriptParameters();

    const defaultBgColor = "#333333";
    const defaultTextColor = "#FFFFFF";
    const defaultMenuWidth = "100%"; // Largura padrão para o menu interno
    const defaultMenuClass = ""; // Classe CSS padrão para o menu interno

    // Aceita hex com ou sem '#' ("FFF", "FFFFFF", "#FFFFFF") ou qualquer cor CSS válida ("red", "rgb(...)")
    function parseColor(value, fallback) {
        if (!value) return fallback;
        const hex = value.replace(/^#/, "");
        if (/^([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(hex)) return `#${hex}`;
        return (window.CSS && CSS.supports && CSS.supports("color", value)) ? value : fallback;
    }

    const bgColor = parseColor(params.cor1, defaultBgColor);
    const textColor = parseColor(params.cor2, defaultTextColor);
    const tamanho = parseInt(params.tamanho, 10);
    const menuWidth = tamanho > 0 ? `${tamanho}px` : defaultMenuWidth;
    // Apenas nomes de classe válidos (letras, números, '-' e '_'), separados por espaço
    const menuClasses = (params.classeMenu || defaultMenuClass)
        .split(/\s+/)
        .filter(name => /^-?[A-Za-z_][A-Za-z0-9_-]*$/.test(name));

    // Dados dos sites parceiros
    const partners = [
        { name: "ACONTECE", url: "https://acontece.org" },
        { name: "BRASILBUZZ", url: "https://www.brasilbuzz.com.br" },
        { name: "CULTURA POP", url: "https://culturapop.io" },
        { name: "EV NEWS", url: "https://www.evnews.com.br" },
        { name: "RETROGAMER BRASIL", url: "https://www.retrogamer.com.br" }
    ];

    // Cria os elementos da barra de navegação
    const navBar = document.createElement("div");
    navBar.style.backgroundColor = bgColor;
    navBar.style.color = textColor;
    navBar.style.width = "100%"; // A barra principal sempre terá 100% de largura
    navBar.style.textAlign = "center";
    navBar.style.position = "relative"; // Para garantir que fique no topo
    navBar.style.zIndex = "9999"; // Para garantir que fique acima de outros elementos

    const ul = document.createElement("ul");
    ul.style.listStyle = "none";
    ul.style.margin = "0 auto"; // Centraliza o menu interno
    ul.style.padding = "0";
    ul.style.display = "flex";
    ul.style.justifyContent = "center";
    ul.style.flexWrap = "wrap";

    // Aplica a largura configurável ao menu interno SOMENTE se nenhuma classe CSS for fornecida
    if (menuClasses.length === 0) {
        ul.style.width = menuWidth;
    } else {
        ul.classList.add(...menuClasses);
    }

    partners.forEach(partner => {
        const li = document.createElement("li");
        li.style.margin = "0 15px";

        const a = document.createElement("a");
        a.href = partner.url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = partner.name.toUpperCase();
        a.style.color = textColor;
        a.style.textDecoration = "none";
        a.style.fontWeight = "bold";
        a.style.fontSize = "12px";
        a.style.whiteSpace = "nowrap"; // Evita quebra de linha em nomes longos

        // Efeito hover simples
        a.onmouseover = function() { this.style.textDecoration = "underline"; };
        a.onmouseout = function() { this.style.textDecoration = "none"; };

        li.appendChild(a);
        ul.appendChild(li);
    });

    navBar.appendChild(ul);

    // Insere a barra de navegação no topo do body
    if (document.body) {
        document.body.insertBefore(navBar, document.body.firstChild);
    } else {
        // Se o body ainda não estiver disponível, espera o DOM carregar
        document.addEventListener("DOMContentLoaded", () => {
            document.body.insertBefore(navBar, document.body.firstChild);
        });
    }
})();
