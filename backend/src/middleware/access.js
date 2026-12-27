import Project from "../models/Project.js";
export async function projectAccess(req, res, next) {
  try {
    const project = await Project.findById(
      req.params.projectId || req.body.projectId || req.query.projectId,
    );
    if (!project) return res.status(404).json({ message: "Project not found" });
    const allowed =
      project.owner.equals(req.user._id) ||
      project.members.some((id) => id.equals(req.user._id));
    if (!allowed)
      return res
        .status(403)
        .json({ message: "You are not a member of this project" });
    req.project = project;
    next();
  } catch (e) {
    next(e);
  }
}
