const { isDBConnected } = require("../db");
const StateDoc = require("../models/StateDoc");
const store = require("../store");

const COLLECTIONS = [
  { name: "bookings", target: () => store.bookings },
  { name: "halls", target: () => store.halls },
  { name: "showtimes", target: () => store.showtimes },
  { name: "reviews", target: () => store.reviews },
  { name: "notifications", target: () => store.notifications },
  { name: "reports", target: () => store.reports },
];

async function saveDoc(collectionName, doc) {
  if (!isDBConnected() || !doc?.id) return;
  try {
    await StateDoc.findOneAndUpdate(
      { collectionName, docId: doc.id },
      { $set: { data: doc } },
      { upsert: true }
    );
  } catch (err) {
    console.warn(`MongoDB persist failed (${collectionName}/${doc.id}): ${err.message}`);
  }
}

async function deleteDoc(collectionName, docId) {
  if (!isDBConnected() || !docId) return;
  try {
    await StateDoc.deleteOne({ collectionName, docId });
  } catch (err) {
    console.warn(`MongoDB delete failed (${collectionName}/${docId}): ${err.message}`);
  }
}

async function saveWatchlist(userId, movieIdSet) {
  if (!isDBConnected() || !userId) return;
  try {
    await StateDoc.findOneAndUpdate(
      { collectionName: "watchlists", docId: userId },
      { $set: { data: { userId, movieIds: Array.from(movieIdSet) } } },
      { upsert: true }
    );
  } catch (err) {
    console.warn(`MongoDB persist failed (watchlists/${userId}): ${err.message}`);
  }
}

async function hydrateStoreFromDB() {
  if (!isDBConnected()) return;

  for (const col of COLLECTIONS) {
    const docs = await StateDoc.find({ collectionName: col.name }).sort({ updatedAt: -1 });
    const arr = col.target();
    if (docs.length > 0) {
      arr.length = 0;
      for (const d of docs) {
        if (d.data) arr.push(d.data);
      }
    } else if (arr.length > 0) {
      // Seed MongoDB with initial defaults on first run
      await Promise.all(arr.map((item) => saveDoc(col.name, item)));
    }
  }

  const wlDocs = await StateDoc.find({ collectionName: "watchlists" });
  for (const d of wlDocs) {
    if (d.data?.userId && Array.isArray(d.data.movieIds)) {
      store.watchlists.set(d.data.userId, new Set(d.data.movieIds));
    }
  }
}

module.exports = {
  saveDoc,
  deleteDoc,
  saveWatchlist,
  hydrateStoreFromDB,
};
