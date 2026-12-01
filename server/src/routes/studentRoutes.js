import { Router } from "express";
import Student from "../models/Student.js";
import Attendance from "../models/Attendance.js";

const router = Router();

router.get("/", async (_req, res, next) => {
  try {
    const students = await Student.find().sort({ name: 1 });
    res.json(students);
  } catch (error) { next(error); }
});

router.post("/", async (req, res, next) => {
  try {
    const { name, rollNumber, className } = req.body;
    if (!name?.trim() || !rollNumber?.trim() || !className?.trim()) {
      return res.status(400).json({ message: "Name, roll number and class are required." });
    }
    const student = await Student.create({ name, rollNumber, className });
    res.status(201).json(student);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "That roll number already exists." });
    next(error);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const student = await Student.findByIdAndDelete(req.params.id);
    if (!student) return res.status(404).json({ message: "Student not found." });
    await Attendance.deleteMany({ student: student._id });
    res.json({ message: "Student and attendance records deleted." });
  } catch (error) { next(error); }
});

export default router;
