(() => {
    const byId = id => document.getElementById(id);
    const panel = byId('chatBox'), launcher = byId('chatToggle'), ask = byId('ask-selection');
    const form = byId('chatForm'), input = byId('userInput'), messages = byId('messages');
    const emailButton = byId('email-resume'), prompts = panel.querySelector('.chat-prompts');
    const mobile = matchMedia('(max-width: 760px)');
    let context = null, previousQuestion = '', busy = false, collectingEmail = false;
    let opener = launcher;
    const mic = byId('voiceToggle');
    let recognition = null, voiceTurn = false;

    function stopVoice() {
        voiceTurn = false;
        if (recognition) recognition.abort();
        window.speechSynthesis?.cancel();
        mic.setAttribute('aria-pressed', 'false');
        mic.setAttribute('aria-label', 'Start voice chat');
        mic.title = 'Start voice chat';
    }

    mic.onclick = () => {
        if (voiceTurn || recognition) { stopVoice(); return; }
        if (busy || collectingEmail) return;
        const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!Recognition) {
            addMessage('Voice input is unavailable in this browser. You can type your question here.', 'bot');
            return;
        }
        const listener = new Recognition();
        recognition = listener;
        listener.lang = document.documentElement.lang || 'en';
        voiceTurn = true;
        mic.setAttribute('aria-pressed', 'true');
        mic.setAttribute('aria-label', 'Stop voice chat');
        mic.title = 'Stop voice chat';
        const status = addMessage('Listening…', 'bot');
        let submitted = false;
        listener.onresult = e => {
            if (!voiceTurn || submitted) return;
            const question = e.results[0][0].transcript.trim().slice(0, 500);
            if (!question) return;
            submitted = true;
            status.remove();
            submit(question, null, true);
        };
        listener.onerror = e => {
            if (e.error === 'aborted') status.remove();
            else status.textContent = e.error === 'not-allowed' ? 'Allow microphone access in your browser to use voice chat.' : 'I couldn’t hear a question. Try the microphone again or type below.';
        };
        listener.onend = () => {
            recognition = null;
            if (!submitted) {
                if (status.textContent === 'Listening…') status.remove();
                stopVoice();
            }
        };
        try { listener.start(); } catch {
            recognition = null;
            stopVoice();
            status.textContent = 'Microphone unavailable. You can type your question below.';
        }
    };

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
        stopVoice();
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
        mic.disabled = active;
        if (active) stopVoice();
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

    async function readAnswer(response, showEvidence) {
        if (!response.headers.get('content-type')?.includes('application/x-ndjson'))
            return response.json();
        const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
        let buffer = '';
        try {
            while (true) {
                const { done, value } = await reader.read();
                if (done) throw new Error('Incomplete answer');
                buffer += value;
                let end;
                while ((end = buffer.indexOf('\n')) >= 0) {
                    const frame = JSON.parse(buffer.slice(0, end));
                    buffer = buffer.slice(end + 1);
                    if (frame.kind === 'answer') return frame.data;
                    if (frame.kind === 'evidence') showEvidence(frame.data);
                }
            }
        } finally {
            reader.releaseLock();
        }
    }

    async function submit(text, selected = null, spoken = false) {
        if (busy) return;
        if (!spoken) stopVoice();
        const sendingEmail = collectingEmail;
        busy = true;
        panel.classList.toggle('is-thinking', !sendingEmail);
        ask.hidden = true;
        form.querySelector('[type="submit"]').disabled = emailButton.disabled = true;
        prompts.hidden = true;
        addMessage(text, 'user');
        const pending = addMessage(sendingEmail ? 'Sending résumé…' : 'Thinking…', 'bot');
        input.value = '';
        let evidence = null;
        const controller = new AbortController();
        const deadline = sendingEmail ? null : setTimeout(() => controller.abort(), 40000);
        try {
            const response = await fetch('/api/chat/' + (sendingEmail ? 'resume' : 'response'), {
                method: 'POST', signal: controller.signal, headers: { 'Content-Type': 'application/json', Accept: sendingEmail ? 'application/json' : 'application/x-ndjson' },
                body: JSON.stringify(sendingEmail ? { email: text } : { message: text, previousQuestion,
                    selection: selected?.selection, section: selected?.section })
            });
            if (response.status === 429) throw new Error('Please wait a minute and try again.');
            const data = await readAnswer(response, preview => {
                evidence = preview;
                pending.textContent = preview.reply;
                const status = document.createElement('small');
                status.className = 'answer-source';
                status.textContent = 'Portfolio sources · Gemini is drafting a reply…';
                pending.append(status);
                messages.scrollTop = messages.scrollHeight;
            }).catch(error => {
                if (evidence) return evidence;
                throw error;
            });
            pending.textContent = data.reply || 'Please check your input and try again.';
            if (spoken && voiceTurn && window.speechSynthesis && !data.askEmail) {
                const speech = new SpeechSynthesisUtterance(pending.textContent);
                speech.lang = document.documentElement.lang || 'en';
                speech.onend = speech.onerror = () => { if (voiceTurn) stopVoice(); };
                window.speechSynthesis.speak(speech);
            } else if (spoken) stopVoice();
            if (sendingEmail && response.ok) emailMode(false);
            if (data.askEmail) emailMode(true);
            if (data.sources?.length) previousQuestion = selected?.selection || text;
            if (data.answerSource) {
                const label = document.createElement('small');
                label.className = 'answer-source';
                label.textContent = data.answerSource === 'gemini' ? 'Answered by Gemini' : 'From portfolio sources';
                pending.append(label);
            }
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
            if (spoken) stopVoice();
            pending.textContent = error.message.startsWith('Please wait') ? error.message : (sendingEmail ? 'Email delivery could not be confirmed. Please check before retrying.' : 'The chat couldn’t load an answer. Check your connection and try again.');
        } finally {
            clearTimeout(deadline);
            panel.classList.remove('is-thinking');
            form.querySelector('[type="submit"]').disabled = emailButton.disabled = busy = false;
            messages.scrollTop = messages.scrollHeight;
        }
    }

    launcher.onclick = () => openChat(launcher);
    document.querySelectorAll('[data-ask-project]').forEach(button => {
        button.onclick = () => {
            if (busy) return;
            const title = button.dataset.askProject;
            openChat(button);
            emailMode(false);
            submit('What did Sai Ram do on ' + title + '?', { selection: title, section: 'Projects' });
        };
    });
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
