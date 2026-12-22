const { db } = require("../config/database");

function all(projectId) {
  const sql = projectId
    ? "SELECT * FROM tasks WHERE project_id = ? ORDER BY id"
    : "SELECT * FROM tasks ORDER BY id";
  const parameters = projectId ? [projectId] : [];

  return new Promise((resolve, reject) => {
    db.all(sql, parameters, (error, rows) => {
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
    db.get("SELECT * FROM tasks WHERE id = ?", [id], (error, row) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(row || null);
    });
  });
}

function create(task) {
  const fields = Object.keys(task);
  const columns = fields.join(", ");
  const placeholders = fields.map(() => "?").join(", ");
  const values = fields.map((field) => task[field]);

  return new Promise((resolve, reject) => {
    db.run(
      `INSERT INTO tasks (${columns}) VALUES (${placeholders})`,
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

function update(id, task) {
  const fields = Object.keys(task);
  const assignments = fields.map((field) => `${field} = ?`).join(", ");
  const values = fields.map((field) => task[field]);
  values.push(id);

  return new Promise((resolve, reject) => {
    db.run(
      `UPDATE tasks SET ${assignments}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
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
    db.run("DELETE FROM tasks WHERE id = ?", [id], function onDelete(error) {
      if (error) {
        reject(error);
        return;
      }

      resolve(this.changes);
    });
  });
}

module.exports = { all, create, findById, remove, update };
