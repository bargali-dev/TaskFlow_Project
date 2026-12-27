import { Router } from "express";
import Task from "../models/Task.js";
import Project from "../models/Project.js";
import auth from "../middleware/auth.js";
import { projectAccess } from "../middleware/access.js";
const router = Router();
router.use(auth);
router.get("/project/:projectId", projectAccess, async (req, res, next) => {
  try {
    const tasks = await Task.find({ project: req.project._id })
      .populate("assignee", "name email")
      .populate("createdBy", "name email")
      .populate("comments.author", "name email")
      .sort({ updatedAt: -1 });
    res.json(tasks);
  } catch (e) {
    next(e);
  }
});
router.post("/", projectAccess, async (req, res, next) => {
  try {
    const { title, description, status, priority, assignee, dueDate } =
      req.body;
    if (!title?.trim())
      return res.status(400).json({ message: "Task title is required" });
    if (assignee && !req.project.members.some((id) => id.equals(assignee)))
      return res
        .status(400)
        .json({ message: "Assignee must be a project member" });
    const task = await Task.create({
      project: req.project._id,
      title: title.trim(),
      description,
      status,
      priority,
      assignee: assignee || null,
      dueDate: dueDate || null,
      createdBy: req.user._id,
    });
    const result = await task.populate(["assignee", "createdBy"]);
    req.app
      .get("io")
      .to(`project:${req.project._id}`)
      .emit("task-changed", { projectId: String(req.project._id) });
    res.status(201).json(result);
  } catch (e) {
    next(e);
  }
});
router.patch("/:taskId", async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.taskId);
    if (!task) return res.status(404).json({ message: "Task not found" });
    const project = await Project.findById(task.project);
    if (
      !project ||
      !(
        project.owner.equals(req.user._id) ||
        project.members.some((id) => id.equals(req.user._id))
      )
    )
      return res.status(403).json({ message: "Access denied" });
    const allowed = [
      "title",
      "description",
      "status",
      "priority",
      "dueDate",
      "assignee",
    ];
    for (const key of allowed)
      if (key in req.body)
        task[key] =
          req.body[key] ||
          (key === "assignee" || key === "dueDate" ? null : req.body[key]);
    if (
      task.assignee &&
      !project.members.some((id) => id.equals(task.assignee))
    )
      return res
        .status(400)
        .json({ message: "Assignee must be a project member" });
    await task.save();
    const result = await task.populate([
      "assignee",
      "createdBy",
      "comments.author",
    ]);
    req.app
      .get("io")
      .to(`project:${project._id}`)
      .emit("task-changed", { projectId: String(project._id) });
    res.json(result);
  } catch (e) {
    next(e);
  }
});
router.delete("/:taskId", async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.taskId);
    if (!task) return res.status(404).json({ message: "Task not found" });
    const project = await Project.findById(task.project);
    if (
      !project ||
      !(
        project.owner.equals(req.user._id) ||
        project.members.some((id) => id.equals(req.user._id))
      )
    )
      return res.status(403).json({ message: "Access denied" });
    await task.deleteOne();
    req.app
      .get("io")
      .to(`project:${project._id}`)
      .emit("task-changed", { projectId: String(project._id) });
    res.json({ message: "Task deleted" });
  } catch (e) {
    next(e);
  }
});
router.post("/:taskId/comments", async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.taskId);
    if (!task) return res.status(404).json({ message: "Task not found" });
    const project = await Project.findById(task.project);
    if (
      !project ||
      !(
        project.owner.equals(req.user._id) ||
        project.members.some((id) => id.equals(req.user._id))
      )
    )
      return res.status(403).json({ message: "Access denied" });
    if (!req.body.text?.trim())
      return res.status(400).json({ message: "Comment cannot be empty" });
    task.comments.push({ author: req.user._id, text: req.body.text.trim() });
    await task.save();
    const result = await task.populate([
      "assignee",
      "createdBy",
      "comments.author",
    ]);
    req.app
      .get("io")
      .to(`project:${project._id}`)
      .emit("task-changed", { projectId: String(project._id) });
    res.status(201).json(result);
  } catch (e) {
    next(e);
  }
});
export default router;
