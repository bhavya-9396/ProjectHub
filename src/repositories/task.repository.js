const { db } = require("../config/database");

function all(userId, projectId) {
  const sql = projectId
    ? "SELECT * FROM tasks WHERE project_id = ? AND project_id IN (SELECT id FROM projects WHERE user_id = ?) ORDER BY id"
    : "SELECT * FROM tasks WHERE project_id IN (SELECT id FROM projects WHERE user_id = ?) ORDER BY id";
  const parameters = projectId ? [projectId, userId] : [userId];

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

function findById(userId, id) {
  return new Promise((resolve, reject) => {
    db.get(
      "SELECT * FROM tasks WHERE id = ? AND project_id IN (SELECT id FROM projects WHERE user_id = ?)",
      [id, userId],
      (error, row) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(row || null);
      },
    );
  });
}

function create(userId, task) {
  const fields = Object.keys(task);
  const columns = fields.join(", ");
  const placeholders = fields.map(() => "?").join(", ");
  const values = fields.map((field) => task[field]);
  values.push(task.project_id, userId);

  return new Promise((resolve, reject) => {
    db.all(
      `INSERT INTO tasks (${columns}) SELECT ${placeholders} WHERE EXISTS (SELECT 1 FROM projects WHERE id=? AND user_id=?) RETURNING *`,
      values,
      (error, rows) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(rows[0]);
      },
    );
  });
}

function update(userId, id, task) {
  const fields = Object.keys(task);
  const assignments = fields.map((field) => `${field} = ?`).join(", ");
  const values = fields.map((field) => task[field]);
  values.push(id, userId);

  return new Promise((resolve, reject) => {
    db.all(
      `UPDATE tasks SET ${assignments}, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND project_id IN (SELECT id FROM projects WHERE user_id = ?) RETURNING *`,
      values,
      (error, rows) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(rows[0]);
      },
    );
  });
}

function remove(userId, id) {
  return new Promise((resolve, reject) => {
    db.run(
      "DELETE FROM tasks WHERE id = ? AND project_id IN (SELECT id FROM projects WHERE user_id = ?)",
      [id, userId],
      function onDelete(error) {
        if (error) {
          reject(error);
          return;
        }

        resolve(this.changes);
      },
    );
  });
}

module.exports = { all, create, findById, remove, update };
