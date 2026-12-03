// Pie de página único de FIA'O. Cada página pone, después de </main>:
//   <div id="footer"></div>
//   <script src="asset/js/footer.js"></script>
// Se dibuja antes de que la página traduzca sus textos (data-en / data-es), así también se traduce.
(() => {
    const container = document.getElementById('footer');
    if (!container) return;

    const link = (href, en, es) => `<li><a href="${href}" data-en="${en}" data-es="${es}">${en}</a></li>`;

    container.innerHTML = `
<footer class="main-footer">
    <div class="footer-container">
        <div class="footer-brand">
            <a href="index.html" class="footer-logo">
                <img src="asset/img/fiao-logo.png" alt="FIA'O Logo" class="logo-icon">
                <span>FIA'O</span>
            </a>
            <p data-en="Digital notebook and credit management for modern businesses."
               data-es="Libreta digital y gestión de créditos para negocios modernos.">Digital notebook and credit management for modern businesses.</p>
        </div>

        <div class="footer-column">
            <h3 data-en="Navigation" data-es="Navegación">Navigation</h3>
            <ul>
                ${link('index.html', 'Home', 'Inicio')}
                ${link('about.html', 'About Us', 'Nosotros')}
                ${link('owner-dashboard.html', 'Dashboard', 'Panel')}
                ${link('owner-credits.html', 'Credits', 'Créditos')}
                ${link('owner-clients.html', 'Clients', 'Clientes')}
            </ul>
        </div>

        <div class="footer-column">
            <h3 data-en="Help & Support" data-es="Ayuda y soporte">Help & Support</h3>
            <ul>
                ${link('contacto.html', 'Help Center', 'Centro de ayuda')}
                ${link('login.html', 'Sign In', 'Iniciar sesión')}
                ${link('register.html', 'Sign Up', 'Crear cuenta')}
            </ul>
        </div>

        <div class="footer-column">
            <h3>Legal</h3>
            <ul>
                ${link('politica.html', 'Privacy Policy', 'Política de privacidad')}
                ${link('terminos.html', 'Terms & Conditions', 'Términos y condiciones')}
            </ul>
        </div>
    </div>

    <div class="footer-bottom">
        <p data-en="© ${new Date().getFullYear()} FIA'O. All rights reserved."
           data-es="© ${new Date().getFullYear()} FIA'O. Todos los derechos reservados.">© ${new Date().getFullYear()} FIA'O. All rights reserved.</p>
        <div class="footer-socials">
            <span aria-label="LinkedIn"><i class="fa-brands fa-linkedin-in" aria-hidden="true"></i></span>
            <span aria-label="Instagram"><i class="fa-brands fa-instagram" aria-hidden="true"></i></span>
        </div>
    </div>
</footer>`;
})();
