class TranslationService {
    constructor(databaseService) {
        this.db = databaseService;
    }

    /**
     * Detect if text is Arabic or English
     * @param {string} text - Input text
     * @returns {string} 'ar' for Arabic, 'en' for English
     */
    detectLanguage(text) {
        if (!text || text.trim() === '') return 'en';

        // Arabic Unicode range: \u0600-\u06FF (Arabic block)
        // Also includes Arabic Extended-A: \u08A0-\u08FF
        const arabicPattern = /[\u0600-\u06FF\u08A0-\u08FF]/;

        // Count Arabic vs Latin characters
        let arabicCount = 0;
        let latinCount = 0;

        for (const char of text) {
            if (arabicPattern.test(char)) {
                arabicCount++;
            } else if (/[a-zA-Z]/.test(char)) {
                latinCount++;
            }
        }

        return arabicCount > latinCount ? 'ar' : 'en';
    }

    /**
     * Translate text between English and Arabic
     * @param {string} text - Input text to translate
     * @param {string} direction - 'en-ar' or 'ar-en', or 'auto' for auto-detect
     * @returns {Object} Translation result
     */
    async translate(text, direction = 'auto') {
        if (!text || text.trim() === '') {
            return { translatedText: '', direction: direction };
        }

        text = text.trim();

        // Auto-detect language if needed
        if (direction === 'auto') {
            const detectedLang = this.detectLanguage(text);
            direction = detectedLang === 'ar' ? 'ar-en' : 'en-ar';
        }

        let translatedText;

        if (direction === 'en-ar') {
            translatedText = this.translateEnglishToArabic(text);
        } else {
            translatedText = this.translateArabicToEnglish(text);
        }

        return {
            translatedText,
            direction,
            sourceLanguage: direction === 'en-ar' ? 'en' : 'ar',
            targetLanguage: direction === 'en-ar' ? 'ar' : 'en'
        };
    }

    /**
     * Translate English text to Arabic
     */
    translateEnglishToArabic(text) {
        // First try exact match for the full text
        const fullMatch = this.db.lookupEnglish(text.toLowerCase());
        if (fullMatch) {
            return fullMatch.arabic;
        }

        const tokens = this.tokenize(text);
        const translatedTokens = [];
        let i = 0;

        while (i < tokens.length) {
            // Check for punctuation/numbers/spaces
            if (this.isPunctuation(tokens[i]) || this.isNumber(tokens[i])) {
                translatedTokens.push(tokens[i]);
                i++;
                continue;
            }

            // 1. Try 3-gram (3 words)
            if (i + 2 < tokens.length) {
                const phrase3 = tokens.slice(i, i + 3).join(' ');
                const match3 = this.db.lookupEnglish(phrase3.toLowerCase());
                if (match3) {
                    translatedTokens.push(match3.arabic);
                    i += 3;
                    continue;
                }
            }

            // 2. Try 2-gram (2 words)
            if (i + 1 < tokens.length) {
                const phrase2 = tokens.slice(i, i + 2).join(' ');
                const match2 = this.db.lookupEnglish(phrase2.toLowerCase());
                if (match2) {
                    translatedTokens.push(match2.arabic);
                    i += 2;
                    continue;
                }
            }

            // 3. Grammar Rule: English Adjective + Noun -> Arabic Noun + Adjective
            if (i + 1 < tokens.length) {
                const word1 = this.db.lookupEnglish(tokens[i].toLowerCase());
                const word2 = this.db.lookupEnglish(tokens[i + 1].toLowerCase());

                if (word1 && word2) {
                    const isAdj = ['adjective', 'color'].includes(word1.category);
                    const isNoun = ['noun', 'place', 'food', 'body', 'tech', 'time', 'family', 'people', 'animal'].includes(word2.category);

                    if (isAdj && isNoun) {
                        // Swap order: Noun then Adjective
                        translatedTokens.push(word2.arabic);
                        translatedTokens.push(word1.arabic);
                        i += 2;
                        continue;
                    }
                }
            }

            // 4. Single word lookup
            let match1 = this.db.lookupEnglish(tokens[i].toLowerCase());

            // If not found, try Stemming (smart morphological reduction)
            if (!match1) {
                const stemmed = this.stemEnglish(tokens[i].toLowerCase());
                if (stemmed !== tokens[i].toLowerCase()) {
                    match1 = this.db.lookupEnglish(stemmed);
                }
            }

            if (match1) {
                translatedTokens.push(match1.arabic);
            } else {
                translatedTokens.push(tokens[i]);
            }
            i++;
        }

        return translatedTokens.join(' ');
    }

    /**
     * Simple English Stemmer
     * Handles basic plurals, ing, ed, ly
     */
    stemEnglish(word) {
        if (word.length <= 3) return word;

        // Plural / Third person 's'
        if (word.endsWith('s') && !word.endsWith('ss')) {
            // e.g. cats -> cat, plays -> play
            return word.slice(0, -1);
        }

        // Gerund 'ing'
        if (word.endsWith('ing')) {
            // e.g. playing -> play
            const base = word.slice(0, -3);

            // Handle double consonant: running -> runn -> run, debugging -> debugg -> debug
            // Don't strip if 'ss' (e.g. crossing -> cross), 'll' (filling -> fill)
            if (base.length > 2 &&
                base[base.length - 1] === base[base.length - 2] &&
                !['s', 'l', 'f', 'z'].includes(base[base.length - 1])) {
                return base.slice(0, -1);
            }
            return base;
        }

        // Past tense 'ed'
        if (word.endsWith('ed')) {
            // e.g. played -> play
            return word.slice(0, -2);
        }

        // Adverb 'ly'
        if (word.endsWith('ly')) {
            // e.g. quickly -> quick
            return word.slice(0, -2);
        }

        return word;
    }

    translateArabicToEnglish(text) {
        // First try exact match for the full text
        const fullMatch = this.db.lookupArabic(text);
        if (fullMatch) {
            return fullMatch.english;
        }

        const tokens = this.tokenize(text);
        const translatedTokens = [];
        let i = 0;

        while (i < tokens.length) {
            // Check for punctuation
            if (this.isPunctuation(tokens[i]) || this.isNumber(tokens[i])) {
                translatedTokens.push(tokens[i]);
                i++;
                continue;
            }

            // 1. Try 3-gram
            if (i + 2 < tokens.length) {
                const phrase3 = tokens.slice(i, i + 3).join(' ');
                const match3 = this.db.lookupArabic(phrase3);
                if (match3) {
                    translatedTokens.push(match3.english);
                    i += 3;
                    continue;
                }
            }

            // 2. Try 2-gram
            if (i + 1 < tokens.length) {
                const phrase2 = tokens.slice(i, i + 2).join(' ');
                const match2 = this.db.lookupArabic(phrase2);
                if (match2) {
                    translatedTokens.push(match2.english);
                    i += 2;
                    continue;
                }
            }

            // Single word
            const match1 = this.db.lookupArabic(tokens[i]);
            if (match1) {
                translatedTokens.push(match1.english);
            } else {
                translatedTokens.push(tokens[i]);
            }
            i++;
        }

        return translatedTokens.join(' ');
    }

    /**
     * Fallback to online translation API
     */
    async translateOnline(text, from, to) {
        try {
            // MyMemory API (Free, 1000 words/day)
            const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${from}|${to}`;
            const response = await fetch(url);
            const data = await response.json();

            if (data && data.responseData && data.responseData.translatedText) {
                return data.responseData.translatedText;
            }
            return null;
        } catch (error) {
            console.error('Online translation failed:', error);
            return null;
        }
    }

    /**
     * Translate text between English and Arabic with Online Fallback
     */
    async translate(text, direction = 'auto') {
        if (!text || text.trim() === '') {
            return { translatedText: '', direction: direction };
        }

        text = text.trim();

        // Auto-detect direction
        if (direction === 'auto') {
            direction = this.detectLanguage(text) === 'ar' ? 'ar-en' : 'en-ar';
        }

        let translatedText;
        const sourceLang = direction === 'en-ar' ? 'en' : 'ar';
        const targetLang = direction === 'en-ar' ? 'ar' : 'en';

        // 1. Try Offline Translation
        if (direction === 'en-ar') {
            translatedText = this.translateEnglishToArabic(text);
        } else {
            translatedText = this.translateArabicToEnglish(text);
        }

        // 2. Check quality - if words match input (untranslated), try online
        const tokens = this.tokenize(text);
        const resultTokens = this.tokenize(translatedText);

        // Simple heuristic: if > 40% of tokens are identical (and length > 1 word), it probably failed to translate well
        // Exception: Numbers/punctuations are identical, so we should ignore them.
        let untranslatedCount = 0;
        let significantTokens = 0;

        for (const token of tokens) {
            if (!this.isPunctuation(token) && !this.isNumber(token)) {
                significantTokens++;
                if (resultTokens.includes(token)) {
                    // Check if simplified logic matches
                    untranslatedCount++;
                }
            }
        }

        const untranslatedRatio = significantTokens > 0 ? (untranslatedCount / significantTokens) : 0;

        // If poor quality, try online
        if (untranslatedRatio > 0.4) {
            console.log(`Low confidence offline (${(untranslatedRatio * 100).toFixed(0)}% untranslated). Trying online...`);
            const onlineResult = await this.translateOnline(text, sourceLang, targetLang);
            if (onlineResult) {
                translatedText = onlineResult;
            }
        }

        return {
            translatedText,
            direction,
            sourceLanguage: sourceLang,
            targetLanguage: targetLang
        };
    }

    /**
     * Tokenize text into words, preserving punctuation
     */
    tokenize(text) {
        // Split by whitespace and punctuation, but keep punctuation
        const tokens = [];
        let currentWord = '';

        for (const char of text) {
            if (/\s/.test(char)) {
                if (currentWord) {
                    tokens.push(currentWord);
                    currentWord = '';
                }
            } else if (this.isPunctuation(char)) {
                if (currentWord) {
                    tokens.push(currentWord);
                    currentWord = '';
                }
                tokens.push(char);
            } else {
                currentWord += char;
            }
        }

        if (currentWord) {
            tokens.push(currentWord);
        }

        return tokens;
    }

    /**
     * Check if character is punctuation
     */
    isPunctuation(char) {
        return /^[.,!?;:'"()\[\]{}\-–—…،؛؟]$/.test(char);
    }

    /**
     * Check if string is a number
     */
    isNumber(str) {
        return /^[\d٠-٩]+$/.test(str);
    }
}

module.exports = TranslationService;
