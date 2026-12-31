import mongoose from "mongoose"

const guestSchema = new mongoose.Schema(
  {
    guestId: {
      type: String,
      unique: true,
      required: true,
      index: true,
    },
    tokenHash: {
      type: String,
      unique: true,
      required: true,
      index: true,
    },
    credits: {
      type: Number,
      required: true,
      min: 0,
    },
    totalCredits: {
      type: Number,
      required: true,
      min: 1,
    },
    migratedToUserId: {
      type: String,
      default: null,
    },
    lastActiveAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
)

const Guest = mongoose.model("Guest", guestSchema)
export default Guest
