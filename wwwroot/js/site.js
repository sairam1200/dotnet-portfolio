document.body.classList.add('js-ready');

const navToggle = document.querySelector('.navbar-toggler');
const navLinks = document.querySelector('.navbar-links');
const navClose = document.querySelector('.nav-close');

function setMenu(open) {
    if (!navToggle || !navLinks) return;
    navToggle.setAttribute('aria-expanded', String(open));
    navLinks.classList.toggle('is-open', open);
    document.body.classList.toggle('menu-open', open);
}

navToggle?.addEventListener('click', () => setMenu(navToggle.getAttribute('aria-expanded') !== 'true'));
navClose?.addEventListener('click', () => setMenu(false));
navLinks?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setMenu(false)));

if (document.body.classList.contains('mode-forge') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const items = document.querySelectorAll('[data-reveal]');
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: .06, rootMargin: '0px 0px -4% 0px' });
    items.forEach((item) => observer.observe(item));
}

const scrollButton = document.getElementById('scrollToTop');
if (scrollButton) {
    addEventListener('scroll', () => scrollButton.classList.toggle('is-visible', scrollY > 420), { passive: true });
    scrollButton.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));
}
