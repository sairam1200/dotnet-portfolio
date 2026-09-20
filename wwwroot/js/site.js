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

const chatToggle = document.getElementById('chatToggle');
const chatBox = document.getElementById('chatBox');
const chatClose = document.getElementById('chatClose');
const chatForm = document.getElementById('chatForm');
const chatInput = document.getElementById('userInput');
const messages = document.getElementById('messages');

function setChat(open) {
    if (!chatToggle || !chatBox) return;
    chatBox.hidden = !open;
    chatToggle.setAttribute('aria-expanded', String(open));
    if (open) chatInput?.focus();
}

function addMessage(text, type) {
    if (!messages) return null;
    const element = document.createElement('div');
    element.className = `message ${type}`;
    element.textContent = text;
    messages.appendChild(element);
    messages.scrollTop = messages.scrollHeight;
    return element;
}

chatToggle?.addEventListener('click', () => setChat(chatBox?.hidden ?? true));
chatClose?.addEventListener('click', () => setChat(false));
document.querySelectorAll('.js-open-chat').forEach((button) => button.addEventListener('click', () => setChat(true)));

addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    setMenu(false);
    setChat(false);
});

chatForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const text = chatInput?.value.trim();
    if (!text || !chatInput) return;
    addMessage(text, 'user');
    chatInput.value = '';
    const pending = addMessage('Thinking...', 'bot');
    try {
        const response = await fetch('/api/chat/response', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: text })
        });
        const data = await response.json();
        if (pending) pending.textContent = data.reply ?? 'No response was returned.';
    } catch {
        if (pending) pending.textContent = 'The assistant is temporarily unavailable. Please use the contact page instead.';
    }
    messages.scrollTop = messages.scrollHeight;
});
