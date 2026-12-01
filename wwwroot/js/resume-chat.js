(() => {
    const byId = id => document.getElementById(id);
    const panel = byId('chatBox'), launcher = byId('chatToggle'), ask = byId('ask-selection');
    const form = byId('chatForm'), input = byId('userInput'), messages = byId('messages');
    const emailButton = byId('email-resume'), prompts = panel.querySelector('.chat-prompts');
    const mobile = matchMedia('(max-width: 760px)');
    let context = null, previousQuestion = '', busy = false, collectingEmail = false;
    let opener = launcher;

    function syncLayout() {
        for (const item of document.querySelectorAll('body > header, main, body > footer, #scrollToTop'))
            item.inert = !panel.hidden && mobile.matches;
    }

    function openChat(origin) {
        if (panel.hidden) opener = origin || launcher;
        panel.hidden = false;
        document.body.classList.add('chat-open');
        launcher.setAttribute('aria-expanded', 'true');
        syncLayout();
        input.focus({ preventScroll: true });
    }

    function closeChat() {
        if (panel.hidden) return;
        panel.hidden = true;
        document.body.classList.remove('chat-open');
        launcher.setAttribute('aria-expanded', 'false');
        syncLayout();
        opener.focus({ preventScroll: true });
    }

    function addMessage(text, role) {
        const node = document.createElement('div');
        node.className = 'message ' + role;
        node.textContent = text;
        messages.append(node);
        messages.scrollTop = messages.scrollHeight;
        return node;
    }

    function emailMode(active) {
        collectingEmail = active;
        input.value = '';
        input.type = active ? 'email' : 'text';
        input.autocomplete = active ? 'email' : 'off';
        input.placeholder = active ? 'Your email address' : 'Ask a question…';
        form.querySelector('label').textContent = input.placeholder;
        emailButton.textContent = active ? 'Cancel email request' : 'Email me the résumé';
    }

    function updateSelection() {
        if (document.activeElement === ask && !ask.hidden) return;
        const selection = getSelection();
        const text = selection?.toString().trim();
        const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
        const node = range?.commonAncestorContainer;
        const el = node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
        const group = el?.closest('.tech-stack, #expertise, .experience-highlight, .experience-page, #experience, .project-card, #work, .summary-content');
        if (!group || !text || busy) {
            ask.hidden = true;
            context = null;
            return;
        }
        const card = el.closest('article, .experience-card, li, .experience-highlight, section');
        const section = [...(card?.querySelectorAll('h2,h3') || [])].slice(0,2).map(h => h.textContent.trim()).join(' · ').slice(0,160);
        const kind = group.matches('.tech-stack, #expertise, .summary-content') ? 'skill'
            : group.matches('.project-card, #work') ? 'project' : 'experience';
        context = { selection: text.slice(0,320), section, kind };
        const rect = range.getBoundingClientRect();
        ask.hidden = rect.bottom < 0 || rect.top > innerHeight;
        if (ask.hidden) return;
        const { width, height } = ask.getBoundingClientRect();
        ask.style.left = Math.max(6, Math.min(innerWidth - width - 6, rect.left + (rect.width - width) / 2)) + 'px';
        ask.style.top = (rect.top >= height + 8 ? rect.top - height - 6 : Math.min(innerHeight - height, rect.bottom + 5)) + 'px';
    }

    async function submit(text, selected = null) {
        if (busy) return;
        const sendingEmail = collectingEmail;
        busy = true;
        ask.hidden = true;
        form.querySelector('button').disabled = emailButton.disabled = true;
        prompts.hidden = true;
        addMessage(text, 'user');
        const pending = addMessage(sendingEmail ? 'Sending résumé…' : 'Checking the résumé…', 'bot');
        input.value = '';
        try {
            const response = await fetch('/api/chat/' + (sendingEmail ? 'resume' : 'response'), {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(sendingEmail ? { email: text } : { message: text, previousQuestion,
                    selection: selected?.selection, section: selected?.section })
            });
            if (response.status === 429) throw new Error('Please wait a minute and try again.');
            const data = await response.json();
            pending.textContent = data.reply || 'Please check your input and try again.';
            if (sendingEmail && response.ok) emailMode(false);
            if (data.askEmail) emailMode(true);
            if (data.sources?.length) previousQuestion = selected?.selection || text;
            const sources = [...(data.sources || [])];
            if (sendingEmail && !response.ok) sources.push({ title: 'Download résumé', url: '/files/Sairam-Chikkala-Resume.pdf' });
            for (const source of sources) {
                const link = document.createElement('a');
                link.href = new URL(source.url, location.origin).pathname + new URL(source.url, location.origin).hash;
                link.textContent = source.title;
                link.target = '_blank';
                link.rel = 'noopener';
                pending.append(link);
            }
        } catch (error) {
            pending.textContent = error.message.startsWith('Please wait') ? error.message : 'The request could not be confirmed. Please try again.';
        } finally {
            form.querySelector('button').disabled = emailButton.disabled = busy = false;
            messages.scrollTop = messages.scrollHeight;
        }
    }

    launcher.onclick = () => openChat(launcher);
    byId('chatClose').onclick = closeChat;
    document.querySelectorAll('.js-open-chat').forEach(button => button.onclick = () => openChat(button));
    mobile.addEventListener('change', syncLayout);
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') { closeChat(); setMenu(false); ask.hidden = true; }
    });
    for (const name of ['selectionchange','scroll','resize'])
        (name === 'selectionchange' ? document : window).addEventListener(name, updateSelection, { passive: true });
    ask.onpointerdown = e => e.preventDefault();
    ask.onclick = () => {
        if (!context || busy) return;
        const selected = context;
        ask.hidden = true;
        getSelection().removeAllRanges();
        openChat(launcher);
        emailMode(false);
        const quote = '“' + selected.selection + '”';
        const question = selected.kind === 'skill' ? 'Where has Sai Ram used ' + quote + '?'
            : selected.kind === 'project' ? 'How does ' + quote + ' fit into this project?'
            : 'What did Sai Ram contribute to ' + quote + ' in this role?';
        submit(question, selected);
    };
    emailButton.onclick = () => {
        emailMode(!collectingEmail);
        if (collectingEmail) addMessage('What email address should I send my résumé to?', 'bot');
        input.focus();
    };
    prompts.onclick = e => {
        if (!e.target.matches('button') || busy) return;
        emailMode(false);
        submit(e.target.textContent);
    };
    form.onsubmit = e => {
        e.preventDefault();
        if (input.value.trim()) submit(input.value.trim());
    };
})();
