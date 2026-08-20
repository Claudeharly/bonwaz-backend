const express = require("express");
const router = express.Router();
const Product = require("../models/Product");
const upload = require("../middleware/upload");
const protect = require("../middleware/auth");

router.get("/categories/liste", (req, res) => {
  res.json(Product.CATEGORIES);
});

// GET tous les produits (avec recherche + filtres)
router.get("/", async (req, res) => {
  try {
    const { search, location, minPrice, maxPrice, category } = req.query;
    const filter = {};

    if (search) filter.title = { $regex: search, $options: "i" };
    if (location) filter.location = { $regex: location, $options: "i" };
    if (category) filter.category = category;
    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = Number(minPrice);
      if (maxPrice) filter.price.$lte = Number(maxPrice);
    }

    const products = await Product.find(filter)
      .sort({ createdAt: -1 })
      .populate("seller", "name");
    res.json(products);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get("/mine/liste", protect, async (req, res) => {
  try {
    const products = await Product.find({ seller: req.userId }).sort({ createdAt: -1 });
    res.json(products);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).populate("seller", "name email phone");
    if (!product) return res.status(404).json({ message: "Annonce introuvable" });
    res.json(product);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST créer un produit (jusqu'à 5 images)
router.post("/", protect, upload.array("images", 5), async (req, res) => {
  try {
    const { title, price, location, description, category } = req.body;
    const images = req.files ? req.files.map((f) => `/uploads/${f.filename}`) : [];

    const product = new Product({
      title,
      price,
      location,
      description,
      category,
      images,
      seller: req.userId,
    });
    const saved = await product.save();
    res.status(201).json(saved);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// PUT modifier une annonce (ajoute les nouvelles images à la suite des existantes)
router.put("/:id", protect, upload.array("images", 5), async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: "Annonce introuvable." });

    if (String(product.seller) !== String(req.userId)) {
      return res.status(403).json({ message: "Tu ne peux modifier que tes propres annonces." });
    }

    const { title, price, location, description, category, keepImages } = req.body;
    product.title = title ?? product.title;
    product.price = price ?? product.price;
    product.location = location ?? product.location;
    product.description = description ?? product.description;
    product.category = category ?? product.category;

    // keepImages = liste JSON des anciennes images que l'utilisateur garde
    const kept = keepImages ? JSON.parse(keepImages) : product.images;
    const newImages = req.files ? req.files.map((f) => `/uploads/${f.filename}`) : [];
    product.images = [...kept, ...newImages].slice(0, 5);

    const updated = await product.save();
    res.json(updated);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.delete("/:id", protect, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: "Annonce introuvable." });

    if (String(product.seller) !== String(req.userId)) {
      return res.status(403).json({ message: "Tu ne peux supprimer que tes propres annonces." });
    }

    await product.deleteOne();
    res.json({ message: "Annonce supprimée." });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;