import mongoose from 'mongoose';

const assistantConversationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    messages: { type: [mongoose.Schema.Types.Mixed], default: [] },
    expireAt: { type: Date, required: true },
  },
  { timestamps: true, minimize: false },
);

assistantConversationSchema.index({ user: 1 });
// Index TTL : MongoDB supprime le document quand expireAt est passé (24 h après la dernière activité).
assistantConversationSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });

export const AssistantConversation = mongoose.model('AssistantConversation', assistantConversationSchema);