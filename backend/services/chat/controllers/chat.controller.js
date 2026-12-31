import Conversation from "../models/coversation.model.js"
import Message from "../models/message.model.js"

export const createConversation = async (req, res) => {
  try {
    const userId = req.headers["x-user-id"]
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" })
    }
    const conversation = await Conversation.create({
      userId,
    })

    return res.status(200).json(conversation)
  } catch (error) {
    return res.status(500).json({ message: `create conversation error ${error}` })
  }
}

export const getConversations = async (req, res) => {
  try {
    const userId = req.headers["x-user-id"]
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" })
    }
    const conversations = await Conversation.find({
      userId,
    }).sort({ updatedAt: -1 })

    return res.status(200).json(conversations)
  } catch (error) {
    return res.status(500).json({ message: `get conversation error ${error}` })
  }
}

export const updateConversation = async (req, res) => {
  try {
    const userId = req.headers["x-user-id"]
    const { id, title } = req.body
    const conversation = await Conversation.findOneAndUpdate(
      { _id: id, userId },
      { title },
      { new: true }
    )
    if (!conversation) {
      return res.status(404).json({ message: "Conversation not found" })
    }

    return res.status(200).json(conversation)
  } catch (error) {
    return res.status(500).json({ message: `update conversation error ${error}` })
  }
}

export const saveMessage = async (req, res) => {
  try {
    const { conversationId, role, content, images, artifacts } = req.body
    const message = await Message.create({
      conversationId,
      content,
      role,
      images,
      artifacts,
    })
    return res.status(200).json(message)
  } catch (error) {
    return res.status(500).json({ message: `save message error ${error}` })
  }
}

export const getMessages = async (req, res) => {
  try {
    const userId = req.headers["x-user-id"]
    if (userId) {
      const owned = await Conversation.findOne({
        _id: req.params.conversationId,
        userId,
      })
      if (!owned) {
        return res.status(404).json({ message: "Conversation not found" })
      }
    }

    const messages = await Message.find({
      conversationId: req.params.conversationId,
    })
    return res.status(200).json(messages)
  } catch (error) {
    return res.status(500).json({ message: `get messages error ${error}` })
  }
}

export const claimGuestConversations = async (req, res) => {
  try {
    const { guestId, userId } = req.body
    if (!guestId || !userId || !String(guestId).startsWith("guest_")) {
      return res.status(400).json({ message: "Invalid migration identifiers" })
    }

    const result = await Conversation.updateMany(
      { userId: String(guestId) },
      { $set: { userId: String(userId) } }
    )

    return res.status(200).json({
      success: true,
      migratedCount: result.modifiedCount || 0,
    })
  } catch (error) {
    return res.status(500).json({ message: `claim guest conversations error ${error}` })
  }
}
