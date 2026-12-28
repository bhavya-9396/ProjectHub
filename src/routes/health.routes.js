const express = require("express");

const router = express.Router();

router.get(
  "/",
  require("../utils/asyncHandler")(async (_req, res) => {
    await require("../middleware/session").get("SELECT id FROM users LIMIT 1");
    res.status(200).json({
      success: true,
      data: {
        status: "ok",
        service: "ProjectHub API",
      },
    });
  }),
);

module.exports = router;
