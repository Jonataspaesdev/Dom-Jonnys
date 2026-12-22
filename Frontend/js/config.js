    (function inicializarConfigDomJonnys() {
        const isLocalHost =
            window.location.hostname === 'localhost' ||
            window.location.hostname === '127.0.0.1';

        // URL HTTPS definitiva do backend no Render (sem barra "/" no final)
        const URL_PRODUCAO_API = "https://dom-jonnys-1.onrender.com";

        const baseUrl = isLocalHost
            ? 'http://localhost:8080'
            : String(URL_PRODUCAO_API || '').trim().replace(/\/+$/, '');

        window.DOM_JONNYS_CONFIG = {
            API_BASE_URL: baseUrl,
            API_AGENDAMENTOS: `${baseUrl}/api/agendamentos`,
            API_PROFISSIONAIS: `${baseUrl}/api/profissionais`
        };(function inicializarConfigDomJonnys() {
    const isLocalHost =
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1';

    // URL HTTPS definitiva do backend no Render (sem barra "/" no final)
    const URL_PRODUCAO_API = "https://dom-jonnys-1.onrender.com";

    const baseUrl = isLocalHost
        ? 'http://localhost:8080'
        : String(URL_PRODUCAO_API || '').trim().replace(/\/+$/, '');

    window.DOM_JONNYS_CONFIG = {
        API_BASE_URL: baseUrl,
        API_AGENDAMENTOS: `${baseUrl}/api/agendamentos`,
        API_PROFISSIONAIS: `${baseUrl}/api/profissionais`,
        API_AUTH_LOGIN: `${baseUrl}/api/auth/login`
    };
})();
    })();