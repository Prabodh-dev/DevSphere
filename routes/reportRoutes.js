// routes/reportRoutes.js
import express from "express";
import auth from "../middlewares/authMiddleware.js";
import validate from "../middlewares/validate.js";
import { limiters } from "../middlewares/rateLimit.js";
import { createReport } from "../controllers/reportController.js";
import { reportBody } from "../schemas/index.js";

const router = express.Router();

// Every route here is limited (the same limiter as the rest of /api).
router.use(limiters.general);

router.post("/", auth, validate({ body: reportBody }), createReport);

export default router;
