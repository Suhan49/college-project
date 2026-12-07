
import express from "express";
import multer from "multer";
import { v2 as cloudinary } from "cloudinary";
import Report from "../models/Report.js";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed."));
    }
  }
});

function uploadImage(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "campusfind" },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      }
    );

    stream.end(buffer);
  });
}

// GET all reports
router.get("/", async (req, res) => {
  try {
    const reports = await Report.find().sort({ createdAt: -1 });
    res.json(reports);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// CREATE report
router.post("/", upload.single("imageFile"), async (req, res) => {
  try {
    const {
      name, category, location, date,
      reporter, contact, description, status
    } = req.body;

    if (!name?.trim()) {
      return res.status(400).json({ message: "Item name is required." });
    }

    let image = "";
    let imagePublicId = "";

    if (req.file) {
      const uploaded = await uploadImage(req.file.buffer);
      image = uploaded.secure_url;
      imagePublicId = uploaded.public_id;
    }

    const report = await Report.create({
      name, category, location, date,
      reporter, contact, description, status,
      image, imagePublicId
    });

    res.status(201).json(report);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// UPDATE report or status
router.put("/:id", upload.none(), async (req, res) => {
  try {
    const report = await Report.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true }
    );

    if (!report) {
      return res.status(404).json({ message: "Report not found." });
    }

    res.json(report);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// DELETE report
router.delete("/:id", async (req, res) => {
  try {
    const report = await Report.findById(req.params.id);

    if (!report) {
      return res.status(404).json({ message: "Report not found." });
    }

    if (report.imagePublicId) {
      await cloudinary.uploader.destroy(report.imagePublicId);
    }

    await report.deleteOne();
    res.json({ message: "Report deleted." });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
