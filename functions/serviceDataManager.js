const functions = require('firebase-functions');
const admin = require('firebase-admin');

// Ensure admin is initialized if this file is invoked standalone
if (!admin.apps.length) {
  admin.initializeApp();
}
const db = admin.firestore();

// Admin check helper
function assertAdmin(context) {
  if (!context.auth?.token?.admin) {
    throw new functions.https.HttpsError('unauthenticated', 'Admin only');
  }
}

// Seed or update available services (admin only)
exports.populateServicesData = functions.https.onCall(async (data, context) => {
  assertAdmin(context);
  const services = data?.services || [
    { name: 'Tax Filing (Individual)', description: 'End-to-end filing support', price: 1999, category: 'filing' },
    { name: 'Business Advisory Session', description: '1-hour consultation', price: 2999, category: 'advisory' },
  ];

  const batch = db.batch();
  services.forEach((svc) => {
    const ref = db.collection('availableServices').doc();
    batch.set(ref, {
      ...svc,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  });
  await batch.commit();
  return { success: true, count: services.length };
});

// Public: list all available services
exports.getAllServices = functions.https.onCall(async (data, context) => {
  const snap = await db.collection('availableServices').get();
  const services = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  return { success: true, services };
});

// Public: list services by category
exports.getServicesByCategory = functions.https.onCall(async (data, context) => {
  const category = data?.category || '';
  let ref = db.collection('availableServices');
  if (category) ref = ref.where('category', '==', category);
  const snap = await ref.get();
  const services = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  return { success: true, services };
});

// Auth required: allow users to submit a rating for a service (simple aggregate)
exports.updateServiceRating = functions.https.onCall(async (data, context) => {
  if (!context.auth) throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
  const { serviceId, rating = 0 } = data || {};
  if (!serviceId || rating <= 0) {
    throw new functions.https.HttpsError('invalid-argument', 'serviceId and rating are required');
  }

  const ref = db.collection('availableServices').doc(serviceId);
  await db.runTransaction(async (tx) => {
    const doc = await tx.get(ref);
    const cur = doc.exists ? doc.data() : {};
    const total = (cur._ratingTotal || 0) + Number(rating);
    const count = (cur._ratingCount || 0) + 1;
    const avg = total / count;
    tx.set(ref, { _ratingTotal: total, _ratingCount: count, averageRating: avg }, { merge: true });
  });

  return { success: true };
});
