import { Router } from "express";
import mongoose from "mongoose";
import Attendance from "../models/Attendance.js";
import Student from "../models/Student.js";

const router = Router();
const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || "");

router.get("/", async (req, res, next) => {
  try {
    const date = req.query.date;
    if (!validDate(date)) return res.status(400).json({ message: "A valid date (YYYY-MM-DD) is required." });
    const records = await Attendance.find({ date }).populate("student").sort({ createdAt: 1 });
    res.json(records);
  } catch (error) { next(error); }
});

router.get("/summary", async (req, res, next) => {
  try {
    const date = req.query.date;
    if (!validDate(date)) return res.status(400).json({ message: "A valid date (YYYY-MM-DD) is required." });
    const [total, records] = await Promise.all([
      Student.countDocuments(),
      Attendance.find({ date })
    ]);
    const present = records.filter((r) => r.status === "Present").length;
    const absent = records.filter((r) => r.status === "Absent").length;
    res.json({ total, present, absent, unmarked: Math.max(total - records.length, 0),
      percentage: total ? Math.round((present / total) * 100) : 0 });
  } catch (error) { next(error); }
});

router.post("/bulk", async (req, res, next) => {
  try {
    const { date, records } = req.body;
    if (!validDate(date) || !Array.isArray(records)) {
      return res.status(400).json({ message: "Provide a date and an array of attendance records." });
    }
    const operations = records.map(({ studentId, status }) => {
      if (!mongoose.isValidObjectId(studentId) || !["Present", "Absent"].includes(status)) {
        throw Object.assign(new Error("Each record needs a valid studentId and Present/Absent status."), { status: 400 });
      }
      return { updateOne: { filter: { student: studentId, date }, update: { $set: { status } }, upsert: true } };
    });
    if (operations.length) await Attendance.bulkWrite(operations);
    const saved = await Attendance.find({ date }).populate("student").sort({ createdAt: 1 });
    res.json(saved);
  } catch (error) { next(error); }
});

export default router;
