class HistoryService {
    constructor(databaseService) {
        this.db = databaseService;
    }

    /**
     * Add a new translation to history
     */
    async addEntry(sourceText, translatedText, direction) {
        if (!sourceText || !translatedText) return null;

        try {
            const result = this.db.addHistoryEntry(sourceText, translatedText, direction);
            return result;
        } catch (error) {
            console.error('Error adding history entry:', error);
            return null;
        }
    }

    /**
     * Get history entries with pagination and optional search
     */
    async getHistory(limit = 50, offset = 0, search = null) {
        try {
            const entries = this.db.getHistory(limit, offset, search);
            return entries.map(entry => ({
                id: entry.id,
                sourceText: entry.source_text,
                translatedText: entry.translated_text,
                direction: entry.direction,
                timestamp: entry.timestamp
            }));
        } catch (error) {
            console.error('Error getting history:', error);
            return [];
        }
    }

    /**
     * Delete a single history entry
     */
    async deleteEntry(id) {
        try {
            const result = this.db.deleteHistoryEntry(id);
            return result.changes > 0;
        } catch (error) {
            console.error('Error deleting history entry:', error);
            return false;
        }
    }

    /**
     * Clear all history entries
     */
    async clearAll() {
        try {
            this.db.clearHistory();
            return true;
        } catch (error) {
            console.error('Error clearing history:', error);
            return false;
        }
    }
}

module.exports = HistoryService;
