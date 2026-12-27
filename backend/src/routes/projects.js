import { Router } from "express";
import User from "../models/User.js";
import Project from "../models/Project.js";
import Task from "../models/Task.js";
import auth from "../middleware/auth.js";
const router = Router();
router.use(auth);
router.get("/", async (req, res, next) => {
  try {
    const projects = await Project.find({
      $or: [{ owner: req.user._id }, { members: req.user._id }],
    })
      .populate("owner", "name email")
      .populate("members", "name email")
      .sort({ updatedAt: -1 });
    res.json(projects);
  } catch (e) {
    next(e);
  }
});
router.post("/", async (req, res, next) => {
  try {
    if (!req.body.name?.trim())
      return res.status(400).json({ message: "Project name is required" });
    const project = await Project.create({
      name: req.body.name.trim(),
      description: req.body.description || "",
      owner: req.user._id,
      members: [req.user._id],
    });
    res.status(201).json(await project.populate(["owner", "members"]));
  } catch (e) {
    next(e);
  }
});
router.post("/:projectId/members", async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.projectId);
    if (!project) return res.status(404).json({ message: "Project not found" });
    if (!project.owner.equals(req.user._id))
      return res
        .status(403)
        .json({ message: "Only the project owner can add members" });
    const user = await User.findOne({
      email: (req.body.email || "").toLowerCase().trim(),
    });
    if (!user)
      return res
        .status(404)
        .json({ message: "No registered user found with that email" });
    if (!project.members.some((id) => id.equals(user._id)))
      project.members.push(user._id);
    await project.save();
    res.json(await project.populate(["owner", "members"]));
  } catch (e) {
    next(e);
  }
});
router.delete("/:projectId", async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.projectId);
    if (!project) return res.status(404).json({ message: "Project not found" });
    if (!project.owner.equals(req.user._id))
      return res
        .status(403)
        .json({ message: "Only the owner can delete this project" });
    await Task.deleteMany({ project: project._id });
    await project.deleteOne();
    res.json({ message: "Project deleted" });
  } catch (e) {
    next(e);
  }
});
export default router;
