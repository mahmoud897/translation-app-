// Renderer process JavaScript for main window

// State
let currentDirection = 'en-ar';
let isHistoryOpen = false;
let debounceTimer = null;

// DOM Elements
const inputText = document.getElementById('input-text');
const outputText = document.getElementById('output-text');
const charCount = document.getElementById('char-count');
const btnTranslate = document.getElementById('btn-translate');
const btnSwap = document.getElementById('btn-swap');
const btnCopy = document.getElementById('btn-copy');
const btnClear = document.getElementById('btn-clear');
const btnPaste = document.getElementById('btn-paste');
const btnHistory = document.getElementById('btn-history');
const btnFloating = document.getElementById('btn-floating');
const historyPanel = document.getElementById('history-panel');
const historyList = document.getElementById('history-list');
const historySearch = document.getElementById('history-search');
const btnClearHistory = document.getElementById('btn-clear-history');
const sourceLang = document.getElementById('source-lang');
const targetLang = document.getElementById('target-lang');
const toast = document.getElementById('toast');

// Window Controls
document.getElementById('btn-minimize').addEventListener('click', () => {
    window.api.minimizeWindow();
});

document.getElementById('btn-maximize').addEventListener('click', () => {
    window.api.maximizeWindow();
});

document.getElementById('btn-close').addEventListener('click', () => {
    window.api.hideWindow();
});

// Translation Functions
async function translate() {
    const text = inputText.value.trim();
    if (!text) {
        outputText.innerHTML = '<span class="placeholder">Translation will appear here...</span>';
        btnCopy.disabled = true;
        return;
    }

    btnTranslate.classList.add('loading');

    try {
        const result = await window.api.translate(text, currentDirection);

        if (result.translatedText) {
            outputText.textContent = result.translatedText;
            outputText.dir = result.targetLanguage === 'ar' ? 'rtl' : 'ltr';
            btnCopy.disabled = false;

            // Refresh history if open
            if (isHistoryOpen) {
                loadHistory();
            }
        }
    } catch (error) {
        console.error('Translation error:', error);
        showToast('Translation failed', 'error');
    } finally {
        btnTranslate.classList.remove('loading');
    }
}

function swapLanguages() {
    currentDirection = currentDirection === 'en-ar' ? 'ar-en' : 'en-ar';
    updateLanguageDisplay();

    // Swap input/output text
    const oldInput = inputText.value;
    const oldOutput = outputText.textContent;

    if (oldOutput && !outputText.querySelector('.placeholder')) {
        inputText.value = oldOutput;
        outputText.textContent = oldInput;
        outputText.dir = currentDirection === 'en-ar' ? 'rtl' : 'ltr';
        inputText.dir = currentDirection === 'en-ar' ? 'ltr' : 'rtl';
        updateCharCount();
    }
}

function updateLanguageDisplay() {
    if (currentDirection === 'en-ar') {
        sourceLang.innerHTML = '<span class="lang-flag">🇬🇧</span><span class="lang-name">English</span>';
        targetLang.innerHTML = '<span class="lang-flag">🇸🇦</span><span class="lang-name">العربية</span>';
        inputText.dir = 'ltr';
        inputText.placeholder = 'Type or paste text to translate...';
    } else {
        sourceLang.innerHTML = '<span class="lang-flag">🇸🇦</span><span class="lang-name">العربية</span>';
        targetLang.innerHTML = '<span class="lang-flag">🇬🇧</span><span class="lang-name">English</span>';
        inputText.dir = 'rtl';
        inputText.placeholder = 'اكتب أو الصق النص للترجمة...';
    }
}

function updateCharCount() {
    charCount.textContent = inputText.value.length;
}

// History Functions
async function loadHistory(search = '') {
    try {
        const history = await window.api.getHistory(50, 0, search || null);
        renderHistory(history);
    } catch (error) {
        console.error('Failed to load history:', error);
    }
}

function renderHistory(items) {
    if (!items || items.length === 0) {
        historyList.innerHTML = '<div class="history-empty">No translation history yet</div>';
        return;
    }

    historyList.innerHTML = items.map(item => `
        <div class="history-item" data-id="${item.id}" data-source="${escapeHtml(item.sourceText)}" data-translated="${escapeHtml(item.translatedText)}" data-direction="${item.direction}">
            <div class="history-item-source">${escapeHtml(item.sourceText)}</div>
            <div class="history-item-translated">${escapeHtml(item.translatedText)}</div>
            <div class="history-item-meta">
                <span class="history-item-direction">${item.direction === 'en-ar' ? 'EN → AR' : 'AR → EN'}</span>
                <span class="history-item-time">${formatTime(item.timestamp)}</span>
                <button class="history-item-delete" data-id="${item.id}" title="Delete">✕</button>
            </div>
        </div>
    `).join('');

    // Add click handlers
    historyList.querySelectorAll('.history-item').forEach(item => {
        item.addEventListener('click', (e) => {
            if (e.target.classList.contains('history-item-delete')) return;

            const source = item.dataset.source;
            const direction = item.dataset.direction;

            currentDirection = direction;
            updateLanguageDisplay();
            inputText.value = source;
            updateCharCount();
            translate();
        });
    });

    historyList.querySelectorAll('.history-item-delete').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            e.stopPropagation();
            const id = parseInt(btn.dataset.id);
            await window.api.deleteHistoryItem(id);
            loadHistory(historySearch.value);
            showToast('Entry deleted', 'success');
        });
    });
}

function toggleHistory() {
    isHistoryOpen = !isHistoryOpen;
    historyPanel.classList.toggle('open', isHistoryOpen);
    btnHistory.classList.toggle('active', isHistoryOpen);

    if (isHistoryOpen) {
        loadHistory();
    }
}

// Utility Functions
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatTime(timestamp) {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;

    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;

    return date.toLocaleDateString();
}

function showToast(message, type = 'info') {
    toast.textContent = message;
    toast.className = `toast show ${type}`;

    setTimeout(() => {
        toast.classList.remove('show');
    }, 2500);
}

async function copyResult() {
    const text = outputText.textContent;
    if (text && !outputText.querySelector('.placeholder')) {
        await window.api.copyToClipboard(text);
        showToast('Copied to clipboard!', 'success');
    }
}

async function pasteFromClipboard() {
    const text = await window.api.readClipboard();
    if (text) {
        inputText.value = text;
        updateCharCount();

        // Auto-detect language
        const detectedLang = await window.api.detectLanguage(text);
        if (detectedLang === 'ar' && currentDirection === 'en-ar') {
            swapLanguages();
        } else if (detectedLang === 'en' && currentDirection === 'ar-en') {
            swapLanguages();
        }
    }
}

function clearInput() {
    inputText.value = '';
    outputText.innerHTML = '<span class="placeholder">Translation will appear here...</span>';
    outputText.dir = 'auto';
    btnCopy.disabled = true;
    updateCharCount();
    inputText.focus();
}

// Event Listeners
btnTranslate.addEventListener('click', translate);
btnSwap.addEventListener('click', swapLanguages);
btnCopy.addEventListener('click', copyResult);
btnClear.addEventListener('click', clearInput);
btnPaste.addEventListener('click', pasteFromClipboard);
btnHistory.addEventListener('click', toggleHistory);

btnFloating.addEventListener('click', () => {
    // This will be handled by main process via IPC
    window.api.minimizeWindow();
});

inputText.addEventListener('input', () => {
    updateCharCount();

    // Debounced auto-translate
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
        if (inputText.value.trim()) {
            translate();
        }
    }, 500);
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    // Ctrl+Enter to translate
    if (e.ctrlKey && e.key === 'Enter') {
        e.preventDefault();
        translate();
    }

    // Ctrl+S to swap languages
    if (e.ctrlKey && e.key === 's') {
        e.preventDefault();
        swapLanguages();
    }

    // Escape to clear
    if (e.key === 'Escape') {
        clearInput();
    }
});

// History search with debounce
let searchTimer = null;
historySearch.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
        loadHistory(historySearch.value);
    }, 300);
});

btnClearHistory.addEventListener('click', async () => {
    if (confirm('Are you sure you want to clear all history?')) {
        await window.api.clearHistory();
        loadHistory();
        showToast('History cleared', 'success');
    }
});

// Listen for toggle history from main process (global shortcut)
window.api.onToggleHistory(() => {
    toggleHistory();
});

// Initialize
updateLanguageDisplay();
updateCharCount();
inputText.focus();
