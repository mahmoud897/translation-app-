// Floating window renderer

let currentDirection = 'en-ar';
let debounceTimer = null;

const inputText = document.getElementById('input-text');
const outputText = document.getElementById('output-text');
const btnSwap = document.getElementById('btn-swap');
const btnCopy = document.getElementById('btn-copy');
const btnClear = document.getElementById('btn-clear');
const btnClose = document.getElementById('btn-close');
const sourceLang = document.getElementById('source-lang');
const targetLang = document.getElementById('target-lang');

// Close button
btnClose.addEventListener('click', () => {
    window.api.closeWindow();
});

// Translation
async function translate() {
    const text = inputText.value.trim();
    if (!text) {
        outputText.innerHTML = '<span class="placeholder">Translation...</span>';
        btnCopy.disabled = true;
        return;
    }

    try {
        const result = await window.api.translate(text, currentDirection);
        if (result.translatedText) {
            outputText.textContent = result.translatedText;
            outputText.dir = result.targetLanguage === 'ar' ? 'rtl' : 'ltr';
            btnCopy.disabled = false;
        }
    } catch (error) {
        console.error('Translation error:', error);
    }
}

// Swap languages
function swapLanguages() {
    currentDirection = currentDirection === 'en-ar' ? 'ar-en' : 'en-ar';

    if (currentDirection === 'en-ar') {
        sourceLang.textContent = 'EN';
        targetLang.textContent = 'AR';
        inputText.dir = 'ltr';
        inputText.placeholder = 'Type to translate...';
    } else {
        sourceLang.textContent = 'AR';
        targetLang.textContent = 'EN';
        inputText.dir = 'rtl';
        inputText.placeholder = 'اكتب للترجمة...';
    }

    // Swap content
    const oldInput = inputText.value;
    const oldOutput = outputText.textContent;

    if (oldOutput && !outputText.querySelector('.placeholder')) {
        inputText.value = oldOutput;
        outputText.textContent = oldInput;
        outputText.dir = currentDirection === 'en-ar' ? 'rtl' : 'ltr';
    }
}

// Copy result
async function copyResult() {
    const text = outputText.textContent;
    if (text && !outputText.querySelector('.placeholder')) {
        await window.api.copyToClipboard(text);
        btnCopy.textContent = '✓ Copied';
        setTimeout(() => {
            btnCopy.textContent = '📋 Copy';
        }, 1500);
    }
}

// Clear
function clearInput() {
    inputText.value = '';
    outputText.innerHTML = '<span class="placeholder">Translation...</span>';
    btnCopy.disabled = true;
    inputText.focus();
}

// Event listeners
btnSwap.addEventListener('click', swapLanguages);
btnCopy.addEventListener('click', copyResult);
btnClear.addEventListener('click', clearInput);

inputText.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
        if (inputText.value.trim()) {
            translate();
        }
    }, 400);
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 'Enter') {
        e.preventDefault();
        translate();
    }
    if (e.key === 'Escape') {
        window.api.closeWindow();
    }
});

// Focus input on load
inputText.focus();
