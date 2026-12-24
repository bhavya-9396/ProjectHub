require("dotenv").config();

// Keep public visitors out of the original application database.
process.env.DB_PATH = (process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_ENVIRONMENT_ID)
  ? "/data/projecthub-demo-v1.sqlite"
  : process.env.DEMO_DB_PATH || "./data/projecthub-demo-v1.sqlite";
const app = require("./app");
const seedDemo = require("./database/demo");
const { initializeDatabase } = require("./config/database");

const port = Number(process.env.PORT) || 3000;

async function startServer() {
  try {
    await initializeDatabase();
    app.locals.samples = await seedDemo();
    console.log("Demo database ready with %d sample records", app.locals.samples.length);

    app.listen(port, () => {
      console.log(`ProjectHub API listening on port ${port}`);
    });
  } catch (error) {
    console.error("Failed to initialize the database:", error);
    process.exitCode = 1;
  }
}

startServer();
