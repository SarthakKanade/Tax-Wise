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

// Default services data
const DEFAULT_SERVICES = [
  {
    name: 'Tax Consultation',
    description: 'Professional tax advice from certified experts. Get personalized guidance on tax planning, deductions, and compliance.',
    creditCost: 50,
    category: 'consultation',
    duration: '1 hour',
    features: ['One-on-one consultation', 'Tax planning advice', 'Deduction optimization', 'Compliance guidance'],
    isActive: true,
    popularity: 85
  },
  {
    name: 'Tax Analysis Report',
    description: 'Comprehensive analysis of your tax situation with detailed recommendations and optimization strategies.',
    creditCost: 75,
    category: 'analysis',
    duration: '2-3 business days',
    features: ['Detailed tax analysis', 'Optimization recommendations', 'Savings identification', 'Written report'],
    isActive: true,
    popularity: 92
  },
  {
    name: 'Tax Filing Service',
    description: 'Complete tax return preparation and filing service. We handle everything from data collection to submission.',
    creditCost: 100,
    category: 'filing',
    duration: '5-7 business days',
    features: ['Complete tax preparation', 'E-filing service', 'Document review', 'Filing confirmation'],
    isActive: true,
    popularity: 98
  },
  {
    name: 'Tax Planning Strategy',
    description: 'Strategic planning for future tax optimization. Long-term tax planning to minimize your tax burden.',
    creditCost: 125,
    category: 'planning',
    duration: '1-2 weeks',
    features: ['Strategic tax planning', 'Multi-year projections', 'Investment advice', 'Quarterly reviews'],
    isActive: true,
    popularity: 78
  },
  {
    name: 'Business Tax Advisory',
    description: 'Specialized tax advisory services for businesses. GST, corporate tax, and compliance management.',
    creditCost: 150,
    category: 'consultation',
    duration: '2 hours',
    features: ['Business tax consultation', 'GST advisory', 'Corporate compliance', 'Tax structure optimization'],
    isActive: true,
    popularity: 88
  },
  {
    name: 'Investment Tax Planning',
    description: 'Tax-efficient investment planning and portfolio optimization for maximum after-tax returns.',
    creditCost: 90,
    category: 'planning',
    duration: '1.5 hours',
    features: ['Investment tax planning', 'Portfolio optimization', 'Tax-loss harvesting', 'LTCG planning'],
    isActive: true,
    popularity: 82
  }
];

// Seed or update available services (admin only)
exports.populateServicesData = functions.https.onCall(async (data, context) => {
  assertAdmin(context);
  const services = data?.services || DEFAULT_SERVICES;

  try {
    const batch = db.batch();
    services.forEach((svc) => {
      const ref = db.collection('availableServices').doc();
      batch.set(ref, {
        ...svc,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        totalPurchases: 0,
        averageRating: 0,
        ratingCount: 0
      });
    });
    await batch.commit();
    return { success: true, count: services.length, message: 'Services populated successfully' };
  } catch (error) {
    console.error('Error populating services:', error);
    throw new functions.https.HttpsError('internal', 'Failed to populate services');
  }
});

// Initialize services if collection is empty (public function for setup)
exports.initializeServices = functions.https.onCall(async (data, context) => {
  try {
    const servicesSnapshot = await db.collection('availableServices').limit(1).get();
    
    if (servicesSnapshot.empty) {
      const batch = db.batch();
      DEFAULT_SERVICES.forEach((svc) => {
        const ref = db.collection('availableServices').doc();
        batch.set(ref, {
          ...svc,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          totalPurchases: 0,
          averageRating: 0,
          ratingCount: 0
        });
      });
      await batch.commit();
      return { success: true, count: DEFAULT_SERVICES.length, message: 'Services initialized successfully' };
    } else {
      return { success: true, count: 0, message: 'Services already exist' };
    }
  } catch (error) {
    console.error('Error initializing services:', error);
    throw new functions.https.HttpsError('internal', 'Failed to initialize services');
  }
});

// Public: list all available services
exports.getAllServices = functions.https.onCall(async (data, context) => {
  try {
    const snap = await db.collection('availableServices')
      .where('isActive', '==', true)
      .orderBy('popularity', 'desc')
      .get();
    
    const services = snap.docs.map((d) => ({ 
      id: d.id, 
      ...d.data(),
      createdAt: d.data().createdAt?.toDate?.() || null,
      updatedAt: d.data().updatedAt?.toDate?.() || null
    }));
    
    return { success: true, services };
  } catch (error) {
    console.error('Error getting services:', error);
    throw new functions.https.HttpsError('internal', 'Failed to get services');
  }
});

// Public: list services by category
exports.getServicesByCategory = functions.https.onCall(async (data, context) => {
  try {
    const category = data?.category || '';
    let ref = db.collection('availableServices').where('isActive', '==', true);
    
    if (category && category !== 'all') {
      ref = ref.where('category', '==', category);
    }
    
    const snap = await ref.orderBy('popularity', 'desc').get();
    const services = snap.docs.map((d) => ({ 
      id: d.id, 
      ...d.data(),
      createdAt: d.data().createdAt?.toDate?.() || null,
      updatedAt: d.data().updatedAt?.toDate?.() || null
    }));
    
    return { success: true, services };
  } catch (error) {
    console.error('Error getting services by category:', error);
    throw new functions.https.HttpsError('internal', 'Failed to get services by category');
  }
});

// Get single service details
exports.getServiceDetails = functions.https.onCall(async (data, context) => {
  try {
    const { serviceId } = data || {};
    if (!serviceId) {
      throw new functions.https.HttpsError('invalid-argument', 'serviceId is required');
    }

    const serviceDoc = await db.collection('availableServices').doc(serviceId).get();
    
    if (!serviceDoc.exists) {
      throw new functions.https.HttpsError('not-found', 'Service not found');
    }

    const serviceData = serviceDoc.data();
    return { 
      success: true, 
      service: {
        id: serviceDoc.id,
        ...serviceData,
        createdAt: serviceData.createdAt?.toDate?.() || null,
        updatedAt: serviceData.updatedAt?.toDate?.() || null
      }
    };
  } catch (error) {
    console.error('Error getting service details:', error);
    throw new functions.https.HttpsError('internal', 'Failed to get service details');
  }
});

// Admin: Create new service
exports.createService = functions.https.onCall(async (data, context) => {
  assertAdmin(context);
  
  try {
    const { service } = data || {};
    if (!service || !service.name || !service.description) {
      throw new functions.https.HttpsError('invalid-argument', 'Service name and description are required');
    }

    const serviceData = {
      name: service.name,
      description: service.description,
      creditCost: service.creditCost || 50,
      category: service.category || 'consultation',
      duration: service.duration || '1 hour',
      features: service.features || [],
      isActive: service.isActive !== false,
      popularity: service.popularity || 50,
      totalPurchases: 0,
      averageRating: 0,
      ratingCount: 0,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };

    const docRef = await db.collection('availableServices').add(serviceData);
    return { success: true, serviceId: docRef.id, message: 'Service created successfully' };
  } catch (error) {
    console.error('Error creating service:', error);
    throw new functions.https.HttpsError('internal', 'Failed to create service');
  }
});

// Admin: Update service
exports.updateService = functions.https.onCall(async (data, context) => {
  assertAdmin(context);
  
  try {
    const { serviceId, updates } = data || {};
    if (!serviceId || !updates) {
      throw new functions.https.HttpsError('invalid-argument', 'serviceId and updates are required');
    }

    const updateData = {
      ...updates,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };

    await db.collection('availableServices').doc(serviceId).update(updateData);
    return { success: true, message: 'Service updated successfully' };
  } catch (error) {
    console.error('Error updating service:', error);
    throw new functions.https.HttpsError('internal', 'Failed to update service');
  }
});

// Admin: Delete service (soft delete by setting isActive to false)
exports.deleteService = functions.https.onCall(async (data, context) => {
  assertAdmin(context);
  
  try {
    const { serviceId } = data || {};
    if (!serviceId) {
      throw new functions.https.HttpsError('invalid-argument', 'serviceId is required');
    }

    await db.collection('availableServices').doc(serviceId).update({
      isActive: false,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    
    return { success: true, message: 'Service deleted successfully' };
  } catch (error) {
    console.error('Error deleting service:', error);
    throw new functions.https.HttpsError('internal', 'Failed to delete service');
  }
});

// Auth required: Purchase a service
exports.purchaseService = functions.https.onCall(async (data, context) => {
  if (!context.auth) throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
  
  try {
    const { serviceId, serviceName, creditCost } = data || {};
    if (!serviceId || !creditCost) {
      throw new functions.https.HttpsError('invalid-argument', 'serviceId and creditCost are required');
    }

    const userId = context.auth.uid;

    // Check if service exists and is active
    const serviceDoc = await db.collection('availableServices').doc(serviceId).get();
    if (!serviceDoc.exists || !serviceDoc.data().isActive) {
      throw new functions.https.HttpsError('not-found', 'Service not available');
    }

    // Check user's credit balance
    const userDoc = await db.collection('users').doc(userId).get();
    const userData = userDoc.data() || {};
    const currentBalance = userData.creditBalance || 0;

    if (currentBalance < creditCost) {
      throw new functions.https.HttpsError('failed-precondition', 'Insufficient credits');
    }

    // Create purchase record and update user balance in a transaction
    await db.runTransaction(async (transaction) => {
      // Deduct credits from user
      transaction.update(db.collection('users').doc(userId), {
        creditBalance: admin.firestore.FieldValue.increment(-creditCost),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      // Create purchase record
      const purchaseRef = db.collection('servicePurchases').doc();
      transaction.set(purchaseRef, {
        userId,
        serviceId,
        serviceName: serviceName || serviceDoc.data().name,
        creditCost,
        status: 'purchased',
        purchaseDate: admin.firestore.FieldValue.serverTimestamp(),
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      // Update service purchase count
      transaction.update(db.collection('availableServices').doc(serviceId), {
        totalPurchases: admin.firestore.FieldValue.increment(1),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });
    });

    return { success: true, message: 'Service purchased successfully' };
  } catch (error) {
    console.error('Error purchasing service:', error);
    if (error.code) throw error; // Re-throw Firebase errors
    throw new functions.https.HttpsError('internal', 'Failed to purchase service');
  }
});

// Auth required: Rate a service
exports.rateService = functions.https.onCall(async (data, context) => {
  if (!context.auth) throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
  
  try {
    const { serviceId, rating, feedback = '' } = data || {};
    if (!serviceId || !rating || rating < 1 || rating > 5) {
      throw new functions.https.HttpsError('invalid-argument', 'serviceId and rating (1-5) are required');
    }

    const userId = context.auth.uid;

    // Check if user has purchased this service
    const purchaseQuery = await db.collection('servicePurchases')
      .where('userId', '==', userId)
      .where('serviceId', '==', serviceId)
      .limit(1)
      .get();

    if (purchaseQuery.empty) {
      throw new functions.https.HttpsError('failed-precondition', 'You must purchase this service before rating it');
    }

    // Update service rating in a transaction
    await db.runTransaction(async (transaction) => {
      const serviceRef = db.collection('availableServices').doc(serviceId);
      const serviceDoc = await transaction.get(serviceRef);
      
      if (!serviceDoc.exists) {
        throw new functions.https.HttpsError('not-found', 'Service not found');
      }

      const serviceData = serviceDoc.data();
      const currentTotal = (serviceData.averageRating || 0) * (serviceData.ratingCount || 0);
      const newCount = (serviceData.ratingCount || 0) + 1;
      const newAverage = (currentTotal + rating) / newCount;

      transaction.update(serviceRef, {
        averageRating: newAverage,
        ratingCount: newCount,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      // Create rating record
      const ratingRef = db.collection('serviceRatings').doc();
      transaction.set(ratingRef, {
        userId,
        serviceId,
        rating,
        feedback,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });
    });

    return { success: true, message: 'Service rated successfully' };
  } catch (error) {
    console.error('Error rating service:', error);
    if (error.code) throw error; // Re-throw Firebase errors
    throw new functions.https.HttpsError('internal', 'Failed to rate service');
  }
});
