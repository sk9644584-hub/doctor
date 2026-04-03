import mongoose, { Schema, Document } from "mongoose";

export interface IAnalysis extends Document {
  type: "report" | "prescription" | "symptoms";
  input: string; // description of input (filename or symptom text preview)
  result: Record<string, unknown>;
  createdAt: Date;
}

const AnalysisSchema = new Schema<IAnalysis>(
  {
    type: {
      type: String,
      enum: ["report", "prescription", "symptoms"],
      required: true,
    },
    input: {
      type: String,
      required: true,
    },
    result: {
      type: Schema.Types.Mixed,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

export const Analysis =
  mongoose.models.Analysis ||
  mongoose.model<IAnalysis>("Analysis", AnalysisSchema);
