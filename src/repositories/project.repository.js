const { db } = require("../config/database");

function all() {
  return new Promise((resolve, reject) => {
    db.all("SELECT * FROM projects ORDER BY id", (error, rows) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(rows);
    });
  });
}

function findById(id) {
  return new Promise((resolve, reject) => {
    db.get("SELECT * FROM projects WHERE id = ?", [id], (error, row) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(row || null);
    });
  });
}

function create(project) {
  const fields = Object.keys(project);
  const columns = fields.join(", ");
  const placeholders = fields.map(() => "?").join(", ");
  const values = fields.map((field) => project[field]);

  return new Promise((resolve, reject) => {
    db.run(
      `INSERT INTO projects (${columns}) VALUES (${placeholders})`,
      values,
      function onInsert(error) {
        if (error) {
          reject(error);
          return;
        }

        resolve(this.lastID);
      }
    );
  });
}

function update(id, project) {
  const fields = Object.keys(project);
  const assignments = fields.map((field) => `${field} = ?`).join(", ");
  const values = fields.map((field) => project[field]);
  values.push(id);

  return new Promise((resolve, reject) => {
    db.run(
      `UPDATE projects SET ${assignments}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      values,
      function onUpdate(error) {
        if (error) {
          reject(error);
          return;
        }

        resolve(this.changes);
      }
    );
  });
}

function remove(id) {
  return new Promise((resolve, reject) => {
    db.run("DELETE FROM projects WHERE id = ?", [id], function onDelete(error) {
      if (error) {
        reject(error);
        return;
      }

      resolve(this.changes);
    });
  });
}

module.exports = { all, create, findById, remove, update };
