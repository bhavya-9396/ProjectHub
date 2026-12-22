require("dotenv").config();

const app = require("./app");
const { initializeDatabase } = require("./config/database");

const port = Number(process.env.PORT) || 3000;

async function startServer() {
  try {
    await initializeDatabase();

    app.listen(port, () => {
      console.log(`ProjectHub API listening on port ${port}`);
    });
  } catch (error) {
    console.error("Failed to initialize the database:", error);
    process.exitCode = 1;
  }
}

startServer();
