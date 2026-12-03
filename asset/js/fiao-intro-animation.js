/* Apertura cinematográfica de FIA'O para la portada HTML.
   Conserva 1.2 segundos la marca y luego hace zoom hacia el hueco de la O. */
(() => {
  'use strict';
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (document.getElementById('fiaoIntroAnimation')) return;
  // Solo la primera vez por pestaña: al volver a Inicio desde el menú no se repite.
  if (sessionStorage.getItem('fiao_intro_seen')) { document.documentElement.classList.add('fiao-intro-skip'); return; }
  sessionStorage.setItem('fiao_intro_seen', '1');

  const overlay = document.createElement('div');
  overlay.id = 'fiaoIntroAnimation';
  overlay.className = 'fiao-intro-animation';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.innerHTML = `
    <div class="fiao-intro-animation__logo">
      <svg viewBox="0 0 599 181" class="fiao-intro-animation__svg" xmlns="http://www.w3.org/2000/svg">
        <path d="M-2000,-2000H2600V2200H-2000ZM461,96.5a43,45.5 0 1 0 86,0a43,45.5 0 1 0 -86,0Z" fill="#af1311" fill-rule="evenodd"/>
        <path fill="#f1f1f1" fill-rule="evenodd" d="M10,19H118V46H46V82H109V109H46V159H10ZM142,19H178V159H142ZM196,159L258,19H293L355,159H319L307,131H243L231,159ZM254,105H296L275,52ZM385,9C397,9 406,17 406,29C406,39 401,49 397,58L387,81H368L376,49C377,47 375,47 373,46C367,43 365,36 365,29C365,17 373,9 385,9Z"/>
        <path fill="#f2c92c" fill-rule="evenodd" d="M423,97a81.5,76 0 1 0 163,0a81.5,76 0 1 0 -163,0ZM461,96.5a43,45.5 0 1 0 86,0a43,45.5 0 1 0 -86,0Z"/>
      </svg>
    </div>
    <p class="fiao-intro-animation__label">FIA'O</p>`;
  document.body.appendChild(overlay);

  // Calcula el centro de la O en coordenadas de pantalla para abrir un hueco
  // verdaderamente transparente en la capa roja, mostrando la página debajo.
  const logo = overlay.querySelector('.fiao-intro-animation__logo');
  const setAperture = () => {
    const rect = logo.getBoundingClientRect();
    const x = rect.left + rect.width * (504.5 / 599);
    const y = rect.top + rect.height * (97 / 181);
    const radius = Math.max(rect.width * (44 / 599), rect.height * (45.5 / 181));
    overlay.style.setProperty('--fiao-hole-x', `${(x / window.innerWidth) * 100}%`);
    overlay.style.setProperty('--fiao-hole-y', `${(y / window.innerHeight) * 100}%`);
    overlay.style.setProperty('--fiao-hole-start', `${radius}px`);
    overlay.style.setProperty('--fiao-hole-radius', `${radius}px`);
  };
  setAperture();
  window.addEventListener('resize', setAperture, { passive: true });

  // 1.2 s de presentación + 1.4 s de zoom + 0.4 s de fundido (termina a los 2.9 s).
  // El pequeño margen evita retirar el overlay antes de acabar el CSS.
  window.setTimeout(() => {
    window.removeEventListener('resize', setAperture);
    overlay.remove();
  }, 3000);
})();
