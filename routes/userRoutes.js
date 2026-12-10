import express from "express";
import {
  followUser,
  unfollowUser,
  getFollowers,
  getFollowing,
  updateTags,
  searchUsersByTag,
} from "../controllers/userController.js";
import protect from "../middlewares/authMiddleware.js";
import validate from "../middlewares/validate.js";
import { limiters } from "../middlewares/rateLimit.js";
import {
  pageQuery,
  tagQuery,
  tagsBody,
  userIdParams,
} from "../schemas/index.js";

const router = express.Router();

// Every route here is limited (the same limiter as the rest of /api).
router.use(limiters.general);

const withId = validate({ params: userIdParams });

router.post("/:id/follow", protect, withId, followUser);
router.post("/:id/unfollow", protect, withId, unfollowUser);
router.patch("/me/tags", protect, validate({ body: tagsBody }), updateTags);
router.get(
  "/:id/followers",
  protect,
  validate({ params: userIdParams, query: pageQuery }),
  getFollowers
);
router.get(
  "/:id/following",
  protect,
  validate({ params: userIdParams, query: pageQuery }),
  getFollowing
);
router.get("/", protect, validate({ query: tagQuery }), searchUsersByTag);

export default router;
