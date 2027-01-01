const mongoose = require("mongoose");

const stateDocSchema = new mongoose.Schema(
  {
    collectionName: { type: String, required: true, index: true },
    docId: { type: String, required: true },
    data: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

stateDocSchema.index({ collectionName: 1, docId: 1 }, { unique: true });

module.exports = mongoose.model("StateDoc", stateDocSchema);
