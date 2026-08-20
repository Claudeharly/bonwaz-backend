const express = require("express");
const router = express.Router();
const User = require("../models/User");
const Rating = require("../models/Rating");
const Product = require("../models/Product");
const upload = require("../middleware/upload");
const protect = require("../middleware/auth");

// GET profil public d'un utilisateur (avec ses annonces + ses notes)
router.get("/:id", async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select("-password");
    if (!user) return res.status(404).json({ message: "Utilisateur introuvable." });

    const products = await Product.find({ seller: req.params.id }).sort({ createdAt: -1 });
    const ratings = await Rating.find({ target: req.params.id })
      .populate("author", "name avatar")
      .sort({ createdAt: -1 });

    res.json({ user, products, ratings });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT modifier mon profil (nom, bio, téléphone, avatar)
router.put("/me", protect, upload.single("avatar"), async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "Utilisateur introuvable." });

    const { name, bio, phone } = req.body;
    user.name = name ?? user.name;
    user.bio = bio ?? user.bio;
    user.phone = phone ?? user.phone;
    if (req.file) {
      user.avatar = `/uploads/${req.file.filename}`;
    }

    await user.save();
    res.json({
      id: user._id,
      name: user.name,
      email: user.email,
      bio: user.bio,
      phone: user.phone,
      avatar: user.avatar,
    });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// POST noter un utilisateur (créé ou met à jour ma note existante)
router.post("/:id/rate", protect, async (req, res) => {
  try {
    const { score, comment } = req.body;

    if (String(req.params.id) === String(req.userId)) {
      return res.status(400).json({ message: "Tu ne peux pas te noter toi-même." });
    }

    const rating = await Rating.findOneAndUpdate(
      { target: req.params.id, author: req.userId },
      { score, comment },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    // Recalcule la moyenne
    const allRatings = await Rating.find({ target: req.params.id });
    const avg = allRatings.reduce((sum, r) => sum + r.score, 0) / allRatings.length;

    await User.findByIdAndUpdate(req.params.id, {
      ratingAverage: avg,
      ratingCount: allRatings.length,
    });

    res.status(201).json(rating);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

module.exports = router;