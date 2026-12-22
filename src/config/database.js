const fs = require("node:fs");
const path = require("node:path");
const sqlite3 = require("sqlite3").verbose();

const databasePath = path.resolve(
  process.cwd(),
  process.env.DB_PATH || "./data/projecthub.sqlite"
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

      db.exec(schema, callback);
    });
  });
}

module.exports = {
  db,
  initializeDatabase
};
