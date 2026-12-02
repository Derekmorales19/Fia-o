document.addEventListener('DOMContentLoaded', function() {
    if (window.self !== window.top) {
        const navbar = document.querySelector('.navbar');
        if (navbar) navbar.style.display = 'none';
    }

    // Cargar idioma y tema guardados al iniciar
    const savedLang = (localStorage.getItem('fia_lang') || 'EN').toLowerCase();
    applyCurrentLanguage(savedLang);

    if (localStorage.getItem('fia_theme') === 'dark') {
        document.body.classList.add('dark-theme');
    }
    
    setupMobileCardToggle();
    autoResizeIframe();
});

// ESCUCHAR COMUNICACIÓN EN VIVO DESDE EL INDEX (IDIOMA Y TEMA)
window.addEventListener('message', function(e) {
    if (e.data) {
        if (e.data.fiaoLang) {
            localStorage.setItem('fia_lang', String(e.data.fiaoLang).toUpperCase());
            applyCurrentLanguage(e.data.fiaoLang);
        }
        if (e.data.fiaoTheme) {
            localStorage.setItem('fia_theme', e.data.fiaoTheme);
            if (e.data.fiaoTheme === 'dark') {
                document.body.classList.add('dark-theme');
            } else {
                document.body.classList.remove('dark-theme');
            }
        }
    }
});

function applyCurrentLanguage(lang) {
    const currentLang = lang || (localStorage.getItem('fia_lang') || 'EN').toLowerCase();
    document.querySelectorAll('[data-en]').forEach(el => {
        if (el.hasAttribute('data-es') && el.hasAttribute('data-en')) {
            el.innerHTML = currentLang === 'es' ? el.getAttribute('data-es') : el.getAttribute('data-en');
        } else {
            el.textContent = currentLang === 'es' ? el.getAttribute('data-es') : el.getAttribute('data-en');
        }
    });
}

function setupMobileCardToggle() {
    const interactiveCards = document.querySelectorAll('.creative-mv-card, .benefit-interactive-card');
    
    interactiveCards.forEach(card => {
        card.addEventListener('click', function(e) {
            interactiveCards.forEach(c => {
                if (c !== card) c.classList.remove('touch-active');
            });
            card.classList.toggle('touch-active');
            setTimeout(autoResizeIframe, 300);
        });
    });
}

function autoResizeIframe() {
    if (window.self !== window.top) {
        const height = document.body.scrollHeight;
        window.parent.postMessage({ fiaoHeight: height }, '*');
    }
}