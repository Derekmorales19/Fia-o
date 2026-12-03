// Menú único de FIA'O. Cada página pone, al inicio del <body>:
//   <div id="navbar"></div>
//   <script src="asset/js/navbar.js"></script>
// Se dibuja en cuanto carga este archivo, así los scripts de la página (fiao-app.js) ya encuentran
// profileToggle, userInitials y logoutBtn.
(() => {
    const container = document.getElementById('navbar');
    if (!container) return;

    const page = window.location.pathname.split('/').pop() || 'index.html';

    // Sin cambio de tema: el sitio se usa siempre en claro. Se borra la preferencia vieja
    // antes de que los scripts de la página la lean.
    localStorage.removeItem('fia_theme');
    // Todo el sitio va en inglés: se fija el idioma antes de que las páginas traduzcan sus textos.
    localStorage.setItem('fia_lang', 'EN');
    const PRIVATE_PAGES = ['owner-dashboard.html', 'owner-credits.html', 'owner-clients.html', 'owner-products.html',
        'owner-reports.html', 'profile.html', 'customer-dashboard.html'];
    const isPrivate = PRIVATE_PAGES.includes(page);

    const LINKS = [
        ['index.html', 'Home', 'Inicio'],
        ['about.html', 'About Us', 'Nosotros'],
        ['owner-dashboard.html', 'Dashboard', 'Panel'],
        ['owner-credits.html', 'Credits', 'Créditos'],
        ['owner-clients.html', 'Clients', 'Clientes'],
        ['owner-products.html', 'Products', 'Productos'],
        ['owner-reports.html', 'Reports', 'Reportes'],
        ['contacto.html', 'Support', 'Soporte'],
    ];

    const links = LINKS.map(([href, en, es]) =>
        `<a href="${href}" class="nav-link${href === page ? ' active' : ''}" data-en="${en}" data-es="${es}">${en}</a>`
    ).join('');

    const account = isPrivate ? `
                <div class="profile-menu-container">
                    <button type="button" class="profile-avatar-btn" id="profileToggle" aria-label="Account menu / Menú de cuenta">
                        <span id="userInitials">US</span>
                    </button>
                    <div class="profile-dropdown" id="profileDropdown">
                        <a href="profile.html" class="dropdown-item">
                            <i class="fa-regular fa-user" aria-hidden="true"></i> <span data-en="Profile & Settings" data-es="Perfil y Ajustes">Profile & Settings</span>
                        </a>
                        <div class="dropdown-divider"></div>
                        <a href="login.html" class="dropdown-item logout" id="logoutBtn">
                            <i class="fa-solid fa-arrow-right-from-bracket" aria-hidden="true"></i> <span data-en="Sign Out" data-es="Cerrar Sesión">Sign Out</span>
                        </a>
                    </div>
                </div>` : `
                <a href="login.html" class="action-pill-btn nav-login-btn" data-en="Sign In" data-es="Iniciar sesión">Sign In</a>`;

    container.innerHTML = `
    <header class="navbar-container">
        <div class="navbar-content">
            <a href="index.html" class="nav-logo">FIA<span>'</span>O</a>
            <nav class="nav-menu">${links}</nav>
            <div class="nav-right-actions">
${account}
            </div>
        </div>
    </header>`;

    // Páginas sin fiao-app.js (index, about, legales): textos en inglés y menú de perfil se manejan aquí.
    document.addEventListener('DOMContentLoaded', () => {
        if (window.FiaoApp) return; // fiao-app.js ya lo hace (initPreferences / initUserChrome)

        document.querySelectorAll('[data-en]').forEach((el) => {
            el.innerHTML = el.getAttribute('data-en');
        });

        const dropdown = document.getElementById('profileDropdown');
        document.getElementById('profileToggle')?.addEventListener('click', (event) => {
            event.stopPropagation();
            dropdown.classList.toggle('active');
        });
        window.addEventListener('click', () => dropdown?.classList.remove('active'));
    });
})();
