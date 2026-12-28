const fs = require("node:fs");
const path = require("node:path");
const sqlite3 = require("sqlite3").verbose();

const databasePath = path.resolve(
  process.cwd(),
  process.env.AUTH_DB_PATH ||
    (process.env.RAILWAY_ENVIRONMENT
      ? "/data/private-v1.sqlite"
      : process.env.DB_PATH) ||
    "./data/private-v1.sqlite",
);

let db;
const opened = runDatabaseCommand((callback) => {
  fs.mkdirSync(path.dirname(databasePath), { recursive: true });
  db = new sqlite3.Database(databasePath, callback);
});

function runDatabaseCommand(command) {
  return new Promise((resolve, reject) => {
    command((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

async function initializeDatabase() {
  await opened;
  const schemaPath = path.join(__dirname, "..", "database", "schema.sql");
  const schema = fs.readFileSync(schemaPath, "utf8");

  return runDatabaseCommand((callback) => {
    db.run("PRAGMA foreign_keys = ON", (pragmaError) => {
      if (pragmaError) {
        callback(pragmaError);
        return;
      }

      db.get(
        "SELECT count(*) AS legacy FROM pragma_table_info('projects') WHERE name='id' AND NOT EXISTS (SELECT 1 FROM pragma_table_info('projects') WHERE name='user_id')",
        (err, row) => {
          if (err || row.legacy)
            return callback(
              err ||
                new Error(
                  "Legacy database preserved. Choose a separate AUTH_DB_PATH.",
                ),
            );
          db.exec(schema, callback);
        },
      );
    });
  });
}

module.exports = {
  db,
  initializeDatabase,
};
