const express = require("express");
const router = express.Router();
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const Product = require("../models/Product");
const protect = require("../middleware/auth");

// GET toutes mes conversations
router.get("/", protect, async (req, res) => {
  try {
    const conversations = await Conversation.find({ participants: req.userId })
      .populate("product", "title image price")
      .populate("participants", "name")
      .sort({ lastMessageAt: -1 });
    res.json(conversations);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET nombre total de messages non lus (pour le badge Navbar)
router.get("/unread-count", protect, async (req, res) => {
  try {
    const myConversations = await Conversation.find({ participants: req.userId }).select("_id");
    const conversationIds = myConversations.map((c) => c._id);

    const count = await Message.countDocuments({
      conversation: { $in: conversationIds },
      sender: { $ne: req.userId },
      read: false,
    });

    res.json({ count });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST démarrer (ou récupérer) une conversation à propos d'un produit
router.post("/start", protect, async (req, res) => {
  try {
    const { productId } = req.body;

    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ message: "Annonce introuvable." });

    if (!product.seller) {
      return res.status(400).json({ message: "Cette annonce n'a pas de vendeur associé." });
    }

    if (String(product.seller) === String(req.userId)) {
      return res.status(400).json({ message: "Tu ne peux pas te contacter toi-même." });
    }

    let conversation = await Conversation.findOne({
      product: productId,
      participants: { $all: [req.userId, product.seller] },
    });

    if (!conversation) {
      conversation = new Conversation({
        product: productId,
        participants: [req.userId, product.seller],
      });
      await conversation.save();
    }

    res.json(conversation);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET messages d'une conversation (+ marque comme lus automatiquement)
router.get("/:id/messages", protect, async (req, res) => {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation || !conversation.participants.some((p) => String(p) === String(req.userId))) {
      return res.status(403).json({ message: "Accès refusé." });
    }

    const messages = await Message.find({ conversation: req.params.id })
      .populate("sender", "name")
      .sort({ createdAt: 1 });

    // Marque comme lus tous les messages reçus (pas envoyés par moi)
    await Message.updateMany(
      { conversation: req.params.id, sender: { $ne: req.userId }, read: false },
      { $set: { read: true } }
    );

    res.json(messages);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST envoyer un message
router.post("/:id/messages", protect, async (req, res) => {
  try {
    const { text } = req.body;

    const conversation = await Conversation.findById(req.params.id);
    if (!conversation || !conversation.participants.some((p) => String(p) === String(req.userId))) {
      return res.status(403).json({ message: "Accès refusé." });
    }

    const message = new Message({
      conversation: req.params.id,
      sender: req.userId,
      text,
    });
    await message.save();

    conversation.lastMessage = text;
    conversation.lastMessageAt = new Date();
    await conversation.save();

    const populated = await message.populate("sender", "name");
    res.status(201).json(populated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;