const mongoose = require("mongoose");

const CATEGORIES = [
  "Électronique",
  "Mode",
  "Maison & Meubles",
  "Véhicules",
  "Téléphones",
  "Loisirs & Sport",
  "Autres",
];

const productSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    price: { type: Number, required: true },
    location: { type: String, required: true },
    description: { type: String, default: "" },
    images: { type: [String], default: [] },
    category: { type: String, enum: CATEGORIES, default: "Autres" },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

productSchema.statics.CATEGORIES = CATEGORIES;

module.exports = mongoose.model("Product", productSchema);