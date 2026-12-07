
import mongoose from "mongoose";

const reportSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    category: { type: String, default: "" },
    location: { type: String, default: "" },
    date: { type: String, default: "" },
    reporter: { type: String, default: "" },
    contact: { type: String, default: "" },
    description: { type: String, default: "" },
    status: {
      type: String,
      enum: ["lost", "found", "returned"],
      default: "lost"
    },
    image: { type: String, default: "" },
    imagePublicId: { type: String, default: "" }
  },
  { timestamps: true }
);

export default mongoose.model("Report", reportSchema);
