// routes/profileRoutes.js
import express from "express";
import {
  createOrUpdateProfile,
  getMyProfile,
  getUserProfileById,
} from "../controllers/profileController.js";
import authMiddleware from "../middlewares/authMiddleware.js";
import validate from "../middlewares/validate.js";
import { limiters } from "../middlewares/rateLimit.js";
import { uploadAvatar } from "../utils/multer.js";
import { profileBody, profileParams } from "../schemas/index.js";

const router = express.Router();

// Every route here is limited (the same limiter as the rest of /api).
router.use(limiters.general);

router.post(
  "/",
  authMiddleware,
  uploadAvatar.single("avatar"),
  validate({ body: profileBody }),
  createOrUpdateProfile
);
router.get("/me", authMiddleware, getMyProfile);
router.get("/:userId", validate({ params: profileParams }), getUserProfileById);

export default router;
