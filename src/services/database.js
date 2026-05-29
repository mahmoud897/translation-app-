const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');
const { app } = require('electron');

class DatabaseService {
    constructor() {
        this.db = null;
        this.dbPath = null;
        this.SQL = null;
    }

    async initialize(customDataPath = null) {
        try {
            // Initialize SQL.js
            this.SQL = await initSqlJs();

            let userDataPath;
            if (customDataPath) {
                userDataPath = customDataPath;
            } else {
                try {
                    // Attempt to get user data path from Electron app
                    const { app } = require('electron');
                    userDataPath = app.getPath('userData');
                } catch (e) {
                    // Fallback for testing/Node environment if Electron app is not available
                    const path = require('path');
                    userDataPath = path.join(__dirname, '../../data');
                    const fs = require('fs');
                    if (!fs.existsSync(userDataPath)) {
                        fs.mkdirSync(userDataPath, { recursive: true });
                    }
                }
            }

            this.dbPath = path.join(userDataPath, 'dictionary.sqlite');

            // Ensure directory exists
            if (!fs.existsSync(userDataPath)) {
                fs.mkdirSync(userDataPath, { recursive: true });
            }

            // Load existing database or create new one
            if (fs.existsSync(this.dbPath)) {
                const buffer = fs.readFileSync(this.dbPath);
                this.db = new this.SQL.Database(buffer);
            } else {
                this.db = new this.SQL.Database();
            }

            // Create tables
            this.createTables();

            // Populate dictionary if empty
            await this.populateDictionary();

            // Save database
            this.save();

            console.log('Database initialized at:', this.dbPath);
            return true;
        } catch (error) {
            console.error('Database initialization error:', error);
            throw error;
        }
    }

    save() {
        if (this.db && this.dbPath) {
            const data = this.db.export();
            const buffer = Buffer.from(data);
            fs.writeFileSync(this.dbPath, buffer);
        }
    }

    createTables() {
        // Dictionary table
        this.db.run(`
            CREATE TABLE IF NOT EXISTS dictionary (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                english TEXT NOT NULL,
                arabic TEXT NOT NULL,
                category TEXT DEFAULT 'general',
                UNIQUE(english, arabic)
            )
        `);

        // Create indexes for fast lookup
        this.db.run(`CREATE INDEX IF NOT EXISTS idx_english ON dictionary(english COLLATE NOCASE)`);
        this.db.run(`CREATE INDEX IF NOT EXISTS idx_arabic ON dictionary(arabic)`);

        // History table
        this.db.run(`
            CREATE TABLE IF NOT EXISTS history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                source_text TEXT NOT NULL,
                translated_text TEXT NOT NULL,
                direction TEXT NOT NULL,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        this.db.run(`CREATE INDEX IF NOT EXISTS idx_timestamp ON history(timestamp DESC)`);
        this.db.run(`CREATE INDEX IF NOT EXISTS idx_source ON history(source_text)`);
    }

    async populateDictionary() {
        const result = this.db.exec('SELECT COUNT(*) as count FROM dictionary');
        const count = result.length > 0 ? result[0].values[0][0] : 0;

        if (count > 0) {
            console.log(`Dictionary already has ${count} entries`);
            return;
        }

        console.log('Populating dictionary with initial data...');

        // Load dictionary data
        const dictionaryData = require('./dictionary-data');

        // Prepare statement
        const stmt = this.db.prepare(`
            INSERT OR IGNORE INTO dictionary (english, arabic, category) VALUES (?, ?, ?)
        `);

        for (const entry of dictionaryData) {
            stmt.run([entry.english, entry.arabic, entry.category]);
        }
        stmt.free();

        // Save after bulk insert
        this.save();

        const newResult = this.db.exec('SELECT COUNT(*) as count FROM dictionary');
        const newCount = newResult.length > 0 ? newResult[0].values[0][0] : 0;
        console.log(`Dictionary populated with ${newCount} entries`);
    }

    // Dictionary lookup methods
    lookupEnglish(word) {
        const stmt = this.db.prepare(`
            SELECT arabic, category FROM dictionary 
            WHERE lower(english) = lower(?)
            LIMIT 1
        `);
        stmt.bind([word]);

        if (stmt.step()) {
            const row = stmt.getAsObject();
            stmt.free();
            return row;
        }
        stmt.free();
        return null;
    }

    lookupArabic(word) {
        const stmt = this.db.prepare(`
            SELECT english, category FROM dictionary 
            WHERE arabic = ?
            LIMIT 1
        `);
        stmt.bind([word]);

        if (stmt.step()) {
            const row = stmt.getAsObject();
            stmt.free();
            return row;
        }
        stmt.free();
        return null;
    }

    // History methods
    addHistoryEntry(sourceText, translatedText, direction) {
        this.db.run(`
            INSERT INTO history (source_text, translated_text, direction, timestamp)
            VALUES (?, ?, ?, datetime('now', 'localtime'))
        `, [sourceText, translatedText, direction]);
        this.save();
        return { changes: 1 };
    }

    getHistory(limit = 50, offset = 0, search = null) {
        let query = `
            SELECT id, source_text, translated_text, direction, timestamp
            FROM history
        `;
        const params = [];

        if (search) {
            query += ` WHERE source_text LIKE ? OR translated_text LIKE ?`;
            params.push(`%${search}%`, `%${search}%`);
        }

        query += ` ORDER BY timestamp DESC LIMIT ? OFFSET ?`;
        params.push(limit, offset);

        const stmt = this.db.prepare(query);
        stmt.bind(params);

        const results = [];
        while (stmt.step()) {
            results.push(stmt.getAsObject());
        }
        stmt.free();

        return results;
    }

    deleteHistoryEntry(id) {
        this.db.run('DELETE FROM history WHERE id = ?', [id]);
        this.save();
        return { changes: 1 };
    }

    clearHistory() {
        this.db.run('DELETE FROM history');
        this.save();
        return { changes: 1 };
    }

    close() {
        if (this.db) {
            this.save();
            this.db.close();
            this.db = null;
        }
    }
}

module.exports = DatabaseService;
