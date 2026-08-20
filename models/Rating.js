const mongoose = require("mongoose");

const ratingSchema = new mongoose.Schema(
  {
    target: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }, // celui qu'on note
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }, // celui qui note
    score: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: "" },
  },
  { timestamps: true }
);

// Un utilisateur ne peut noter qu'une seule fois le même profil (il peut modifier après)
ratingSchema.index({ target: 1, author: 1 }, { unique: true });

module.exports = mongoose.model("Rating", ratingSchema);