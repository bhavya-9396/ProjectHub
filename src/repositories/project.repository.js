const { db } = require("../config/database");

function all(userId) {
  return new Promise((resolve, reject) => {
    db.all(
      "SELECT * FROM projects WHERE user_id = ? ORDER BY id",
      [userId],
      (error, rows) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(rows);
      },
    );
  });
}

function findById(userId, id) {
  return new Promise((resolve, reject) => {
    db.get(
      "SELECT * FROM projects WHERE id = ? AND user_id = ?",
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

function create(userId, project) {
  project = { ...project, user_id: userId };
  const fields = Object.keys(project);
  const columns = fields.join(", ");
  const placeholders = fields.map(() => "?").join(", ");
  const values = fields.map((field) => project[field]);

  return new Promise((resolve, reject) => {
    db.all(
      `INSERT INTO projects (${columns}) VALUES (${placeholders}) RETURNING *`,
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

function update(userId, id, project) {
  const fields = Object.keys(project);
  const assignments = fields.map((field) => `${field} = ?`).join(", ");
  const values = fields.map((field) => project[field]);
  values.push(id, userId);

  return new Promise((resolve, reject) => {
    db.all(
      `UPDATE projects SET ${assignments}, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ? RETURNING *`,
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
      "DELETE FROM projects WHERE id = ? AND user_id = ?",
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
