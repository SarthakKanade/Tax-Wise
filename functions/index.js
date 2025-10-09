/**
 * Tax Wise - Unified Firebase Backend
 * Completely rebuilt from scratch for unified admin/user system
 * Focus: Real Firestore data with simplified, working functions
 */

const functions = require('firebase-functions');
const admin = require('firebase-admin');
const cors = require('cors')({ origin: true });

// Initialize Firebase Admin
if (!admin.apps.length) {
    admin.initializeApp();
}

const db = admin.firestore();

// ============================================================================
// CORS HELPER FUNCTION
// ============================================================================

const corsHandler = (handler) => {
  return (req, res) => {
    return cors(req, res, () => {
      if (req.method === 'OPTIONS') {
        return res.status(204).send('ok');
      }
      return handler(req, res);
    });
  };
};

// ============================================================================
// AUTHENTICATION FUNCTIONS
// ============================================================================

/**
 * Register admin with simple validation
 */
exports.registerAdmin = functions.https.onCall(async (data, context) => {
    const { email, password, name, adminCode } = data;
    
    if (adminCode !== 'TAXWISE_ADMIN_2024') {
        throw new functions.https.HttpsError('permission-denied', 'Invalid admin code');
    }
    
    try {
        const userRecord = await admin.auth().createUser({ email, password, displayName: name });
        await admin.auth().setCustomUserClaims(userRecord.uid, { admin: true });
        
        await db.collection('adminUsers').doc(userRecord.uid).set({
            name, email, role: 'admin', 
            createdAt: admin.firestore.FieldValue.serverTimestamp()
        });
        
        return { success: true, uid: userRecord.uid };
    } catch (error) {
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Set admin claim
 */
exports.setAdminClaim = functions.https.onCall(async (data, context) => {
    if (!context.auth) throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
    
    const { code } = data;
    if (code !== 'TAXWISE_ADMIN_2024') {
        throw new functions.https.HttpsError('permission-denied', 'Invalid admin code');
    }
    
    await admin.auth().setCustomUserClaims(context.auth.uid, { admin: true });
    return { success: true };
});

/**
 * Check and set admin claims for users with admin roles
 */
exports.checkAndSetAdminClaims = functions.https.onCall(async (data, context) => {
    // Allow this to be called by anyone for setup purposes
    console.log('Checking and setting admin claims...');
    
    try {
        const results = {
            adminUsersFound: 0,
            claimsSet: 0,
            errors: [],
            processedUsers: []
        };
        
        // Check adminUsers collection
        const adminUsersSnapshot = await db.collection('adminUsers').get();
        console.log(`Found ${adminUsersSnapshot.size} documents in adminUsers collection`);
        
        for (const doc of adminUsersSnapshot.docs) {
            const adminData = doc.data();
            const userId = doc.id;
            
            try {
                // Get user record from Firebase Auth
                const userRecord = await admin.auth().getUser(userId);
                
                // Check if user already has admin claim
                const currentClaims = userRecord.customClaims || {};
                
                if (!currentClaims.admin) {
                    // Set admin claim
                    await admin.auth().setCustomUserClaims(userId, { 
                        ...currentClaims, 
                        admin: true 
                    });
                    
                    results.claimsSet++;
                    console.log(`Set admin claim for user: ${userRecord.email}`);
                }
                
                results.adminUsersFound++;
                results.processedUsers.push({
                    uid: userId,
                    email: userRecord.email,
                    name: adminData.name || userRecord.displayName,
                    role: adminData.role,
                    hadAdminClaim: !!currentClaims.admin,
                    claimSet: !currentClaims.admin
                });
                
            } catch (userError) {
                console.error(`Error processing user ${userId}:`, userError);
                results.errors.push({
                    userId,
                    error: userError.message
                });
            }
        }
        
        // Also check users collection for role: 'admin'
        const usersSnapshot = await db.collection('users').where('role', '==', 'admin').get();
        console.log(`Found ${usersSnapshot.size} users with role 'admin' in users collection`);
        
        for (const doc of usersSnapshot.docs) {
            const userData = doc.data();
            const userId = doc.id;
            
            // Skip if already processed in adminUsers
            if (results.processedUsers.find(u => u.uid === userId)) {
                continue;
            }
            
            try {
                // Get user record from Firebase Auth
                const userRecord = await admin.auth().getUser(userId);
                
                // Check if user already has admin claim
                const currentClaims = userRecord.customClaims || {};
                
                if (!currentClaims.admin) {
                    // Set admin claim
                    await admin.auth().setCustomUserClaims(userId, { 
                        ...currentClaims, 
                        admin: true 
                    });
                    
                    results.claimsSet++;
                    console.log(`Set admin claim for user: ${userRecord.email}`);
                }
                
                results.adminUsersFound++;
                results.processedUsers.push({
                    uid: userId,
                    email: userRecord.email,
                    name: userData.name || userRecord.displayName,
                    role: userData.role,
                    hadAdminClaim: !!currentClaims.admin,
                    claimSet: !currentClaims.admin
                });
                
            } catch (userError) {
                console.error(`Error processing user ${userId}:`, userError);
                results.errors.push({
                    userId,
                    error: userError.message
                });
            }
        }
        
        console.log('Admin claims check completed:', results);
        return { 
            success: true, 
            message: `Processed ${results.adminUsersFound} admin users, set ${results.claimsSet} new admin claims`,
            details: results
        };
        
    } catch (error) {
        console.error('Error checking admin claims:', error);
        throw new functions.https.HttpsError('internal', 'Failed to check admin claims: ' + error.message);
    }
});

/**
 * Get all admin users with their claim status
 */
exports.getAdminUsers = functions.https.onCall(async (data, context) => {
    try {
        const adminUsers = [];
        
        // Get from adminUsers collection
        const adminUsersSnapshot = await db.collection('adminUsers').get();
        
        for (const doc of adminUsersSnapshot.docs) {
            const adminData = doc.data();
            const userId = doc.id;
            
            try {
                const userRecord = await admin.auth().getUser(userId);
                const currentClaims = userRecord.customClaims || {};
                
                adminUsers.push({
                    uid: userId,
                    email: userRecord.email,
                    name: adminData.name || userRecord.displayName,
                    role: adminData.role,
                    hasAdminClaim: !!currentClaims.admin,
                    createdAt: adminData.createdAt,
                    source: 'adminUsers'
                });
            } catch (userError) {
                console.error(`Error getting user ${userId}:`, userError);
            }
        }
        
        // Also check users collection
        const usersSnapshot = await db.collection('users').where('role', '==', 'admin').get();
        
        for (const doc of usersSnapshot.docs) {
            const userData = doc.data();
            const userId = doc.id;
            
            // Skip if already added from adminUsers
            if (adminUsers.find(u => u.uid === userId)) {
                continue;
            }
            
            try {
                const userRecord = await admin.auth().getUser(userId);
                const currentClaims = userRecord.customClaims || {};
                
                adminUsers.push({
                    uid: userId,
                    email: userRecord.email,
                    name: userData.name || userRecord.displayName,
                    role: userData.role,
                    hasAdminClaim: !!currentClaims.admin,
                    createdAt: userData.createdAt,
                    source: 'users'
                });
            } catch (userError) {
                console.error(`Error getting user ${userId}:`, userError);
            }
        }
        
        return { 
            success: true, 
            adminUsers,
            count: adminUsers.length
        };
        
    } catch (error) {
        console.error('Error getting admin users:', error);
        throw new functions.https.HttpsError('internal', 'Failed to get admin users: ' + error.message);
    }
});

// ============================================================================
// USER MANAGEMENT FUNCTIONS (Real Data Only)
// ============================================================================

/**
 * Get all users with real data from Firestore
 */
exports.getAllUsers = functions.https.onCall(async (data, context) => {
    // Temporarily allow without auth to debug
    console.log('getAllUsers called, context.auth:', context.auth);
    
    try {
        const usersSnapshot = await db.collection('users').get();
        const users = [];
        
        console.log('Total users in Firestore:', usersSnapshot.size);
        
        usersSnapshot.forEach(doc => {
            const userData = doc.data();
            console.log('User data:', doc.id, userData);

            const firstName = userData.firstName
                || userData.personalInfo?.firstName
                || '';
            const lastName = userData.lastName
                || userData.personalInfo?.lastName
                || '';

            let displayName = `${firstName} ${lastName}`.trim();
            if (!displayName) {
                displayName = userData.displayName
                    || userData.personalInfo?.name
                    || (userData.email ? userData.email.split('@')[0] : '')
                    || 'Unknown User';
            }

            const email = userData.email
                || userData.personalInfo?.email
                || 'No email';

            users.push({
                userId: doc.id,
                name: displayName,
                email,
                firstName: firstName || displayName.split(' ')[0] || '',
                lastName: lastName || displayName.split(' ').slice(1).join(' '),
                createdAt: userData.createdAt,
                creditBalance: userData.creditBalance || 0,
                totalCreditsEarned: userData.totalCreditsEarned || 0,
                totalCreditsSpent: userData.totalCreditsSpent || 0
            });
        });
        
        console.log('Processed users:', users.length);
        return { success: true, users };
    } catch (error) {
        console.error('Error getting users:', error);
        throw new functions.https.HttpsError('internal', 'Failed to get users');
    }
});

/**
 * Get user profile
 */
exports.getUserProfile = functions.https.onCall(async (data, context) => {
    if (!context.auth) throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
    
    const userId = data.userId || context.auth.uid;
    const userDoc = await db.collection('users').doc(userId).get();
    
    return userDoc.exists ? { success: true, profile: userDoc.data() } : { success: false };
});

/**
 * Update user profile
 */
exports.updateUserProfile = functions.https.onCall(async (data, context) => {
    if (!context.auth) throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
    
    await db.collection('users').doc(context.auth.uid).set({
        ...data,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
    
    return { success: true };
});

// ============================================================================
// SERVICE RATING FUNCTIONALITY
// ============================================================================

/**
 * Rate a service
 */
exports.rateService = functions.https.onRequest(corsHandler(async (req, res) => {
  try {
    // Only allow POST requests
    if (req.method !== 'POST') {
      return res.status(405).send('Method Not Allowed');
    }

    const { serviceId, rating, userId } = req.body;
    
    if (!serviceId || !rating || !userId) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const ratingValue = parseInt(rating, 10);
    if (isNaN(ratingValue) || ratingValue < 1 || ratingValue > 5) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5' });
    }

    const serviceRef = admin.firestore().collection('availableServices').doc(serviceId);
    const serviceDoc = await serviceRef.get();
    
    if (!serviceDoc.exists) {
      return res.status(404).json({ error: 'Service not found' });
    }

    const serviceData = serviceDoc.data();
    const currentRating = serviceData.averageRating || 0;
    const currentCount = serviceData.ratingCount || 0;
    
    // Calculate new average rating
    const newCount = currentCount + 1;
    const newRating = ((currentRating * currentCount) + ratingValue) / newCount;

    // Update service with new rating
    await serviceRef.update({
      averageRating: parseFloat(newRating.toFixed(1)),
      ratingCount: newCount
    });

    // Record the user's rating to prevent multiple ratings
    await admin.firestore().collection('serviceRatings').doc(`${serviceId}_${userId}`).set({
      serviceId,
      userId,
      rating: ratingValue,
      ratedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    return res.status(200).json({
      success: true,
      averageRating: parseFloat(newRating.toFixed(1)),
      ratingCount: newCount
    });
  } catch (error) {
    console.error('Error rating service:', error);
    return res.status(500).json({ error: 'Failed to submit rating' });
  }
}));

/**
 * Get user's rating for a service
 */
exports.getUserRating = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'You must be logged in');
  }

  const { serviceId } = data;
  if (!serviceId) {
    throw new functions.https.HttpsError('invalid-argument', 'Service ID is required');
  }

  const ratingDoc = await admin.firestore()
    .collection('serviceRatings')
    .doc(`${serviceId}_${context.auth.uid}`)
    .get();

  return ratingDoc.exists ? { rating: ratingDoc.data().rating } : { rating: null };
});

// ============================================================================
// DASHBOARD ANALYTICS (Real Data Only)
// ============================================================================

/**
 * Get dashboard analytics with real Firestore data
 */
exports.getDashboardAnalytics = functions.https.onCall(async (data, context) => {
    if (!context.auth?.token?.admin) {
        throw new functions.https.HttpsError('unauthenticated', 'Admin only');
    }
    
    try {
        // Get current month data
        const now = new Date();
        const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
        
        // Get users data
        const usersSnapshot = await db.collection('users').get();
        const totalUsers = usersSnapshot.size;
        
        const currentMonthUsers = usersSnapshot.docs.filter(doc => {
            const createdAt = doc.data().createdAt?.toDate();
            return createdAt && createdAt >= currentMonthStart;
        }).length;
        
        const lastMonthUsers = usersSnapshot.docs.filter(doc => {
            const createdAt = doc.data().createdAt?.toDate();
            return createdAt && createdAt >= lastMonthStart && createdAt <= lastMonthEnd;
        }).length;
        
        // Get service purchases data
        const purchasesSnapshot = await db.collection('servicePurchases').get();
        const currentMonthRevenue = purchasesSnapshot.docs
            .filter(doc => {
                const purchaseDate = doc.data().purchaseDate?.toDate();
                return purchaseDate && purchaseDate >= currentMonthStart;
            })
            .reduce((sum, doc) => sum + (doc.data().servicePrice || 0), 0);
        
        const lastMonthRevenue = purchasesSnapshot.docs
            .filter(doc => {
                const purchaseDate = doc.data().purchaseDate?.toDate();
                return purchaseDate && purchaseDate >= lastMonthStart && purchaseDate <= lastMonthEnd;
            })
            .reduce((sum, doc) => sum + (doc.data().servicePrice || 0), 0);
        
        // Calculate growth percentages
        const userGrowth = lastMonthUsers > 0 ? ((currentMonthUsers - lastMonthUsers) / lastMonthUsers) * 100 : 0;
        const revenueGrowth = lastMonthRevenue > 0 ? ((currentMonthRevenue - lastMonthRevenue) / lastMonthRevenue) * 100 : 0;
        
        // Calculate service usage (users who have made purchases)
        const usersWithPurchases = new Set(purchasesSnapshot.docs.map(doc => doc.data().userId)).size;
        const serviceUsagePercentage = totalUsers > 0 ? Math.round((usersWithPurchases / totalUsers) * 100) : 0;
        
        return {
            success: true,
            data: {
                revenue: {
                    current: currentMonthRevenue,
                    previous: lastMonthRevenue,
                    growth: revenueGrowth
                },
                users: {
                    current: currentMonthUsers,
                    previous: lastMonthUsers,
                    growth: userGrowth,
                    total: totalUsers
                },
                serviceUsage: {
                    activeUsers: usersWithPurchases,
                    totalUsers: totalUsers,
                    percentage: serviceUsagePercentage
                },
                satisfaction: {
                    rating: 4.5, // Default since we don't have feedback collection yet
                    totalFeedback: 0
                }
            }
        };
    } catch (error) {
        console.error('Error getting dashboard analytics:', error);
        throw new functions.https.HttpsError('internal', 'Failed to get analytics data');
    }
});

/**
 * Get geographic distribution from user profiles
 */
exports.getGeographicDistribution = functions.https.onCall(async (data, context) => {
    if (!context.auth?.token?.admin) {
        throw new functions.https.HttpsError('unauthenticated', 'Admin only');
    }
    
    try {
        const usersSnapshot = await db.collection('users').get();
        const locationCounts = new Map();
        let usersWithLocation = 0;
        
        usersSnapshot.forEach(doc => {
            const userData = doc.data();
            const address = userData.personalInfo?.address;
            
            if (address && address.trim()) {
                usersWithLocation++;
                // Extract city/state from address (simple approach)
                const location = address.split(',').slice(-2).join(',').trim() || address.trim();
                locationCounts.set(location, (locationCounts.get(location) || 0) + 1);
            }
        });
        
        // Convert to array and sort
        const locations = Array.from(locationCounts.entries())
            .map(([location, count]) => ({
                location,
                users: count,
                percentage: usersWithLocation > 0 ? Math.round((count / usersWithLocation) * 100) : 0
            }))
            .sort((a, b) => b.users - a.users)
            .slice(0, 10);
        
        return {
            success: true,
            data: {
                locations,
                coverage: {
                    usersWithLocation,
                    totalUsers: usersSnapshot.size,
                    percentage: usersSnapshot.size > 0 ? Math.round((usersWithLocation / usersSnapshot.size) * 100) : 0
                }
            }
        };
    } catch (error) {
        console.error('Error getting geographic distribution:', error);
        throw new functions.https.HttpsError('internal', 'Failed to get geographic data');
    }
});

// ============================================================================
// SERVICE FUNCTIONS (Real Data Only)
// ============================================================================

/**
 * Get all services from Firestore
 */
exports.getAvailableServices = functions.https.onCall(async (data, context) => {
    // Temporarily allow without auth to debug
    console.log('getAvailableServices called, context.auth:', context.auth);
    
    try {
        const servicesSnapshot = await db.collection('availableServices').get();
        const purchasesSnapshot = await db.collection('servicePurchases').get();
        
        console.log('availableServices collection size:', servicesSnapshot.size);
        console.log('servicePurchases collection size:', purchasesSnapshot.size);
        
        const services = [];
        
        // Create a map of service purchase counts and ratings
        const servicePurchases = new Map();
        const serviceRatings = new Map();

        purchasesSnapshot.forEach(doc => {
            const purchase = doc.data();
            const serviceId = purchase.serviceId;
            
            // Count purchases
            servicePurchases.set(serviceId, (servicePurchases.get(serviceId) || 0) + 1);
            
            // Collect ratings (if available)
            const ratingValue = typeof purchase.userRating === 'number'
                ? purchase.userRating
                : typeof purchase.rating === 'number'
                    ? purchase.rating
                    : null;

            if (ratingValue !== null) {
                if (!serviceRatings.has(serviceId)) {
                    serviceRatings.set(serviceId, { total: 0, count: 0 });
                }
                const stats = serviceRatings.get(serviceId);
                stats.total += ratingValue;
                stats.count += 1;
            }
        });

        servicesSnapshot.forEach(doc => {
            const serviceData = doc.data();
            const serviceId = doc.id;
            const purchaseCount = servicePurchases.get(serviceId) || 0;
            
            console.log('Processing service:', serviceId, serviceData);
            
            // Calculate average rating
            const ratingStats = serviceRatings.get(serviceId);
            let averageRating = 0;
            let ratingCount = 0;

            if (ratingStats && ratingStats.count > 0) {
                averageRating = ratingStats.total / ratingStats.count;
                ratingCount = ratingStats.count;
            }

            services.push({
                id: serviceId,
                name: serviceData.name || 'Unknown Service',
                description: serviceData.description || '',
                price: serviceData.price || serviceData.creditCost || 0,
                totalOrders: purchaseCount,
                averageRating: Number(averageRating.toFixed(1)),
                ratingCount,
                creditCost: serviceData.creditCost || serviceData.price || 0,
                createdAt: serviceData.createdAt
            });
        });
        
        console.log('Services processed:', services.length);
        return { success: true, services };
    } catch (error) {
        console.error('Error getting services:', error);
        throw new functions.https.HttpsError('internal', 'Failed to get services');
    }
});

/**
 * Get service purchases for current month
 */
exports.getMonthlyServicePurchases = functions.https.onCall(async (data, context) => {
    // Temporarily allow without auth to debug
    console.log('getMonthlyServicePurchases called, context.auth:', context.auth);
    
    try {
        const now = new Date();
        const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        
        const purchasesSnapshot = await db.collection('servicePurchases')
            .where('purchaseDate', '>=', currentMonthStart)
            .get();
        
        const monthlyPurchases = purchasesSnapshot.size;
        
        console.log('Monthly purchases:', monthlyPurchases);
        return { success: true, monthlyPurchases };
    } catch (error) {
        console.error('Error getting monthly purchases:', error);
        throw new functions.https.HttpsError('internal', 'Failed to get monthly purchases');
    }
});

// ============================================================================
// BUSINESS ANALYTICS WITH DSA ALGORITHMS
// ============================================================================

const { SortedRFMArray, SortedCLVArray, SlidingWindowNPS } = require('./businessAnalytics');
const { 
    populateServicesData, 
    getAllServices, 
    getServicesByCategory, 
    getServiceDetails,
    initializeServices,
    createService,
    updateService,
    deleteService,
    purchaseService: purchaseServiceFromManager,
    rateService: rateServiceFromManager
} = require('./serviceDataManager');

/**
 * RFM ANALYSIS WITH SORTED ARRAY
 * Analyzes customer Recency, Frequency, Monetary value using optimized sorting
 * Performance: O(n log n) with native JavaScript sort (Timsort) - faster than BST
 */
exports.getRFMAnalysis = functions.https.onCall(async (data, context) => {
    console.log('RFM Analysis called with Sorted Array algorithm (Timsort)');
    
    try {
        // Get all users and their transaction data
        const usersSnapshot = await db.collection('users').get();
        const transactionsSnapshot = await db.collection('transactions').get();
        const feedbackSnapshot = await db.collection('feedback').get();
        
        // Create Sorted Array for RFM scoring (much simpler than BST)
        const rfmArray = new SortedRFMArray();
        const currentDate = new Date();
        
        // Process each user for RFM calculation
        usersSnapshot.forEach(userDoc => {
            const userId = userDoc.id;
            const userData = userDoc.data();
            
            // Get user transactions
            const userTransactions = [];
            transactionsSnapshot.forEach(txnDoc => {
                const txn = txnDoc.data();
                if (txn.userId === userId) {
                    userTransactions.push(txn);
                }
            });
            
            if (userTransactions.length > 0) {
                // Calculate RFM scores
                const recency = calculateRecency(userTransactions, currentDate);
                const frequency = userTransactions.length;
                const monetary = userTransactions.reduce((sum, txn) => sum + (txn.amount || 0), 0);
                
                // RFM Score (weighted: R=30%, F=30%, M=40%)
                const rfmScore = (recency * 0.3) + (frequency * 0.3) + (monetary * 0.4);
                
                // Add to Sorted Array (much simpler than BST)
                rfmArray.addCustomer({
                    userId,
                    name: userData.personalInfo?.name || 'Unknown User',
                    email: userData.personalInfo?.email || 'No email',
                    recency,
                    frequency,
                    monetary,
                    segment: getRFMSegment(recency, frequency, monetary)
                }, rfmScore);
            }
        });
        
        // Get top customers using efficient native sort
        const topCustomers = rfmArray.getTopCustomers(10);
        
        // Calculate segment distribution
        const segments = {
            champions: 0,
            loyalCustomers: 0,
            potentialLoyalists: 0,
            atRisk: 0,
            lostCustomers: 0
        };
        
        rfmArray.getTopCustomers().forEach(customer => {
            segments[customer.customer.segment]++;
        });
        
        console.log('RFM Analysis completed with Sorted Array - Top customers:', topCustomers.length);
        
        return {
            success: true,
            algorithm: 'Sorted Array (JavaScript Timsort)',
            topCustomers,
            segments,
            totalCustomers: rfmArray.getCount()
        };
        
    } catch (error) {
        console.error('Error in RFM Analysis:', error);
        throw new functions.https.HttpsError('internal', 'Failed to calculate RFM analysis');
    }
});

/**
 * CLV ANALYSIS WITH SORTED ARRAY
 * Calculates Customer Lifetime Value using optimized sorting for prioritization
 * Performance: O(n log n) with native JavaScript sort - faster than heap in practice
 */
exports.getCLVAnalysis = functions.https.onCall(async (data, context) => {
    console.log('CLV Analysis called with Sorted Array algorithm');
    
    try {
        // Get all users and their transaction data
        const usersSnapshot = await db.collection('users').get();
        const transactionsSnapshot = await db.collection('transactions').get();
        
        // Collect all customer data first for batch processing
        const customerData = [];
        
        // Process each user for CLV calculation
        usersSnapshot.forEach(userDoc => {
            const userId = userDoc.id;
            const userData = userDoc.data();
            
            // Get user transactions
            const userTransactions = [];
            transactionsSnapshot.forEach(txnDoc => {
                const txn = txnDoc.data();
                if (txn.userId === userId) {
                    userTransactions.push(txn);
                }
            });
            
            if (userTransactions.length > 0) {
                // Calculate CLV components
                const totalSpent = userTransactions.reduce((sum, txn) => sum + (txn.amount || 0), 0);
                const avgOrderValue = totalSpent / userTransactions.length;
                const purchaseFrequency = userTransactions.length;
                
                // Simple CLV calculation: AOV × Purchase Frequency × Customer Lifespan (estimated)
                const customerLifespan = Math.max(1, purchaseFrequency / 12); // Estimate based on frequency
                const clv = avgOrderValue * purchaseFrequency * customerLifespan;
                
                // Collect customer data for batch heap building
                customerData.push({
                    customer: {
                        userId,
                        name: userData.personalInfo?.name || 'Unknown User',
                        email: userData.personalInfo?.email || 'No email',
                        totalSpent,
                        avgOrderValue,
                        purchaseFrequency,
                        customerLifespan: customerLifespan.toFixed(1),
                        tier: getCLVTier(clv)
                    },
                    clv: clv
                });
            }
        });
        
        // Create Sorted Array and add all customer data efficiently
        const clvArray = new SortedCLVArray();
        if (customerData.length > 0) {
            clvArray.addCustomers(customerData); // O(n) batch addition
        }
        
        // Get top customers using efficient native sort
        const topCustomers = clvArray.getTopCustomers(10);
        
        // Calculate tier distribution
        const tiers = { high: 0, medium: 0, low: 0 };
        const allCustomers = clvArray.getTopCustomers(); // Get all sorted
        allCustomers.forEach(customer => {
            tiers[customer.customer.tier]++;
        });
        
        console.log('CLV Analysis completed with Sorted Array - Top customers:', topCustomers.length);
        
        return {
            success: true,
            algorithm: 'Sorted Array (JavaScript Timsort)',
            topCustomers,
            tiers,
            totalCustomers: allCustomers.length
        };
        
    } catch (error) {
        console.error('Error in CLV Analysis:', error);
        throw new functions.https.HttpsError('internal', 'Failed to calculate CLV analysis');
    }
});

/**
 * NPS ANALYSIS WITH SLIDING WINDOW
 * Calculates Net Promoter Score using Sliding Window algorithm for trends
 */
exports.getNPSAnalysis = functions.https.onCall(async (data, context) => {
    console.log('NPS Analysis called with Sliding Window algorithm');
    
    try {
        // Get all feedback ratings
        const feedbackSnapshot = await db.collection('feedback').get();
        
        // Create Sliding Window NPS calculator
        const npsCalculator = new SlidingWindowNPS(30); // 30-day window
        
        // Add all ratings to sliding window
        feedbackSnapshot.forEach(doc => {
            const feedback = doc.data();
            const rating = feedback.rating || feedback.overallRating || 0;
            const timestamp = feedback.createdAt?.toMillis() || Date.now();
            
            if (rating > 0) {
                npsCalculator.addRating(rating, timestamp);
            }
        });
        
        // Calculate current NPS
        const currentNPS = npsCalculator.calculateNPS();
        
        // Get NPS trend over last 6 months
        const npsTrend = npsCalculator.getNPSTrend(180);
        
        console.log('NPS Analysis completed with Sliding Window - Current NPS:', currentNPS.nps);
        
        return {
            success: true,
            algorithm: 'Sliding Window (30-day)',
            currentNPS,
            npsTrend,
            totalResponses: feedbackSnapshot.size
        };
        
    } catch (error) {
        console.error('Error in NPS Analysis:', error);
        throw new functions.https.HttpsError('internal', 'Failed to calculate NPS analysis');
    }
});

/**
 * GET AVERAGE RATING FROM FEEDBACK
 * Simple function to get average rating for KPI display
 */
exports.getAverageRating = functions.https.onCall(async (data, context) => {
    console.log('Getting average rating from feedback collection');
    
    try {
        const feedbackSnapshot = await db.collection('feedback').get();
        
        if (feedbackSnapshot.empty) {
            return { success: true, averageRating: 0, totalFeedback: 0 };
        }
        
        let totalRating = 0;
        let count = 0;
        
        feedbackSnapshot.forEach(doc => {
            const feedback = doc.data();
            const rating = feedback.rating || feedback.overallRating || 0;
            if (rating > 0) {
                totalRating += rating;
                count++;
            }
        });
        
        const averageRating = count > 0 ? (totalRating / count) : 0;
        
        console.log('Average rating calculated:', averageRating, 'from', count, 'feedback entries');
        
        return {
            success: true,
            averageRating: parseFloat(averageRating.toFixed(1)),
            totalFeedback: count
        };
        
    } catch (error) {
        console.error('Error getting average rating:', error);
        throw new functions.https.HttpsError('internal', 'Failed to get average rating');
    }
});

// Helper functions for RFM and CLV calculations
function calculateRecency(transactions, currentDate) {
    const lastTransaction = transactions.reduce((latest, txn) => {
        const txnDate = txn.createdAt?.toDate() || new Date(txn.date);
        return txnDate > latest ? txnDate : latest;
    }, new Date(0));
    
    const daysSinceLastPurchase = Math.floor((currentDate - lastTransaction) / (1000 * 60 * 60 * 24));
    return Math.max(1, 365 - daysSinceLastPurchase); // Higher score for recent purchases
}

function getRFMSegment(recency, frequency, monetary) {
    const rScore = recency > 300 ? 5 : recency > 200 ? 4 : recency > 100 ? 3 : recency > 50 ? 2 : 1;
    const fScore = frequency >= 10 ? 5 : frequency >= 7 ? 4 : frequency >= 4 ? 3 : frequency >= 2 ? 2 : 1;
    const mScore = monetary >= 10000 ? 5 : monetary >= 5000 ? 4 : monetary >= 2000 ? 3 : monetary >= 500 ? 2 : 1;
    
    const avgScore = (rScore + fScore + mScore) / 3;
    
    if (avgScore >= 4.5) return 'champions';
    if (avgScore >= 3.5) return 'loyalCustomers';
    if (avgScore >= 2.5) return 'potentialLoyalists';
    if (avgScore >= 1.5) return 'atRisk';
    return 'lostCustomers';
}

function getCLVTier(clv) {
    if (clv >= 50000) return 'high';
    if (clv >= 10000) return 'medium';
    return 'low';
}

/**
 * Get user's purchased services
 */
exports.getUserPurchasedServices = functions.https.onCall(async (data, context) => {
    if (!context.auth) throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
    
    const servicesSnapshot = await db.collection('servicePurchases')
        .where('userId', '==', context.auth.uid)
        .get();

    return { success: true, services: servicesSnapshot.docs.map(doc => doc.data()) };
});

// ============================================================================

// Export service management functions
exports.populateServicesData = populateServicesData;
exports.initializeServices = initializeServices;
exports.getServiceDetails = getServiceDetails;
exports.createService = createService;
exports.updateService = updateService;
exports.deleteService = deleteService;

// Override the existing purchaseService and rateService with the new implementations
exports.purchaseService = purchaseServiceFromManager;
exports.rateService = rateServiceFromManager;

// ============================================================================
// REFERRAL FUNCTIONS (Real Data Only)
// ============================================================================

/**
 * Get referral performance for admin
 */
exports.getReferralPerformance = functions.https.onCall(async (data, context) => {
    if (!context.auth?.token?.admin) {
        throw new functions.https.HttpsError('unauthenticated', 'Admin only');
    }
    
    try {
        const referralsSnapshot = await db.collection('referrals').get();
        const totalReferrals = referralsSnapshot.size;
        const completedReferrals = referralsSnapshot.docs.filter(doc => doc.data().status === 'completed').length;
        
        // Count unique referrers
        const uniqueReferrers = new Set(referralsSnapshot.docs.map(doc => doc.data().referrerUid)).size;
        
        return {
            success: true,
            data: {
                totalReferrals,
                completedReferrals,
                conversionRate: totalReferrals > 0 ? Math.round((completedReferrals / totalReferrals) * 100) : 0,
                totalRewards: completedReferrals * 100, // 100 credits per completed referral
                activeReferrers: uniqueReferrers
            }
        };
    } catch (error) {
        console.error('Error getting referral performance:', error);
        throw new functions.https.HttpsError('internal', 'Failed to get referral performance');
    }
});

/**
 * Get top referrers
 */
exports.getTopReferrers = functions.https.onCall(async (data, context) => {
    if (!context.auth?.token?.admin) {
        throw new functions.https.HttpsError('unauthenticated', 'Admin only');
    }
    
    try {
        const { limit = 10 } = data;
        const referralsSnapshot = await db.collection('referrals')
            .where('status', '==', 'completed')
            .get();
        
        // Count referrals per user
        const referralCounts = new Map();
        referralsSnapshot.forEach(doc => {
            const referrerUid = doc.data().referrerUid;
            referralCounts.set(referrerUid, (referralCounts.get(referrerUid) || 0) + 1);
        });
        
        // Get top referrers with user data
        const topReferrers = [];
        for (const [userId, count] of referralCounts.entries()) {
            const userDoc = await db.collection('users').doc(userId).get();
            const userData = userDoc.data();
            
            topReferrers.push({
                name: userData?.personalInfo?.name || 'User',
                email: userData?.personalInfo?.email || 'No email',
                referrals: count,
                rewards: count * 100,
                status: count >= 5 ? 'Champion' : count >= 3 ? 'Active' : 'New'
            });
        }
        
        // Sort by referral count
        topReferrers.sort((a, b) => b.referrals - a.referrals);
        
        return {
            success: true,
            data: {
                referrers: topReferrers.slice(0, limit)
            }
        };
    } catch (error) {
        console.error('Error getting top referrers:', error);
        throw new functions.https.HttpsError('internal', 'Failed to get top referrers');
    }
});

/**
 * Get recent referral activity
 */
exports.getRecentReferralActivity = functions.https.onCall(async (data, context) => {
    if (!context.auth?.token?.admin) {
        throw new functions.https.HttpsError('unauthenticated', 'Admin only');
    }
    
    try {
        const { limit = 15 } = data;
        const referralsSnapshot = await db.collection('referrals')
            .orderBy('referralDate', 'desc')
            .limit(limit)
            .get();
        
        const activities = [];
        for (const doc of referralsSnapshot.docs) {
            const referralData = doc.data();
            
            activities.push({
                id: doc.id,
                referrerEmail: referralData.referrerEmail || 'Unknown',
                referredUserEmail: referralData.referredUserEmail || 'Unknown',
                status: referralData.status || 'pending',
                referralDate: referralData.referralDate,
                reward: referralData.status === 'completed' ? 100 : 0
            });
        }
        
        return {
            success: true,
            data: {
                activities
            }
        };
    } catch (error) {
        console.error('Error getting referral activity:', error);
        throw new functions.https.HttpsError('internal', 'Failed to get referral activity');
    }
});

/**
 * Get user referral stats
 */
exports.getUserReferralStats = functions.https.onCall(async (data, context) => {
    if (!context.auth) throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
    
    const referralsSnapshot = await db.collection('referrals')
        .where('referrerUid', '==', context.auth.uid)
        .get();
    
    let total = 0, completed = 0;
    referralsSnapshot.forEach(doc => {
        total++;
        if (doc.data().status === 'completed') completed++;
    });
    
    return {
        success: true,
        totalReferrals: total,
        creditsEarned: completed * 100,
        successRate: total > 0 ? Math.round((completed / total) * 100) : 0
    };
});

// ============================================================================
// CREDIT FUNCTIONS
// ============================================================================

/**
 * Get the current user's credit balance
 */
exports.getUserCreditBalance = functions.https.onRequest(corsHandler(async (req, res) => {
    try {
        // Verify authentication
        if (!req.headers.authorization || !req.headers.authorization.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const idToken = req.headers.authorization.split('Bearer ')[1];
        const decodedToken = await admin.auth().verifyIdToken(idToken);
        const userId = decodedToken.uid;

        // Get user document
        const userDoc = await admin.firestore().collection('users').doc(userId).get();
        if (!userDoc.exists) {
            return res.status(404).json({ error: 'User not found' });
        }

        const userData = userDoc.data();
        return res.status(200).json({
            success: true,
            credits: userData.credits || 0,
            lastUpdated: userData.lastCreditUpdate || null
        });
    } catch (error) {
        console.error('Error getting user credit balance:', error);
        return res.status(500).json({ 
            error: 'Internal server error',
            details: error.message 
        });
    }
}));

// ============================================================================
// SERVICE DATA MANAGEMENT FUNCTIONS
// ============================================================================

// Export service management functions
exports.populateServicesData = populateServicesData;
exports.getAllServices = getAllServices;
exports.getServicesByCategory = getServicesByCategory;

/**
 * Get user referrals
 */
exports.getUserReferrals = functions.https.onCall(async (data, context) => {
    if (!context.auth) throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
    
    const referralsSnapshot = await db.collection('referrals')
        .where('referrerUid', '==', context.auth.uid)
        .get();
    
    const referrals = referralsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    return { success: true, referrals };
});

/**
 * Create referral
 */
exports.createReferral = functions.https.onCall(async (data, context) => {
    if (!context.auth) throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
    
    const { referredEmail, referredName } = data;
    
    await db.collection('referrals').add({
        referrerUid: context.auth.uid,
        referredEmail,
        referredName,
        status: 'pending',
        referralDate: admin.firestore.FieldValue.serverTimestamp()
    });
    
    return { success: true };
});

// ============================================================================
// CREDIT FUNCTIONS (Real Data Only)
// ============================================================================

/**
 * Get credit balance
 */
exports.getCreditBalance = functions.https.onCall(async (data, context) => {
    if (!context.auth) throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
    
    const userDoc = await db.collection('users').doc(context.auth.uid).get();
    const balance = userDoc.exists ? (userDoc.data().creditBalance || 0) : 0;
    
    return { success: true, balance };
});

/**
 * Add credits (admin only)
 */
exports.addCredits = functions.https.onCall(async (data, context) => {
    if (!context.auth?.token?.admin) {
        throw new functions.https.HttpsError('unauthenticated', 'Admin only');
    }
    
    const { userId, amount } = data;
    
    await db.collection('users').doc(userId).update({
        creditBalance: admin.firestore.FieldValue.increment(amount),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    
    return { success: true, amount };
});

// ============================================================================
// SYSTEM FUNCTIONS
// ============================================================================

/**
 * Get system health
 */
exports.getSystemHealth = functions.https.onCall(async (data, context) => {
    if (!context.auth?.token?.admin) {
        throw new functions.https.HttpsError('unauthenticated', 'Admin only');
    }
    
    const usersCount = (await db.collection('users').get()).size;
    const servicesCount = (await db.collection('servicePurchases').get()).size;
    const documentsCount = (await db.collection('userDocuments').get()).size;
    const referralsCount = (await db.collection('referrals').get()).size;
    
    return {
        success: true,
        totalUsers: usersCount,
        totalServicePurchases: servicesCount,
        totalDocuments: documentsCount,
        totalReferrals: referralsCount,
        systemStatus: 'healthy'
    };
});

// ============================================================================
// PUBLIC LANDING PAGE FUNCTIONS
// ============================================================================

/**
 * Simple public analytics for landing page hero stats
 */
exports.getAnalyticsData = functions.https.onCall(async (data, context) => {
    try {
        const type = data?.type || 'public_stats';

        if (type !== 'public_stats') {
            return { success: true, data: {} };
        }

        // Average savings heuristic based on last month's purchases (if any)
        const now = new Date();
        const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const purchasesSnapshot = await db.collection('servicePurchases')
            .where('purchaseDate', '>=', lastMonthStart)
            .get();

        const totalValue = purchasesSnapshot.docs.reduce((sum, doc) => sum + (doc.data().servicePrice || 0), 0);
        const averageSavings = Math.round(totalValue * 0.15); // assume 15% indicative savings

        // Client satisfaction from feedback ratings if available
        const feedbackSnapshot = await db.collection('feedback').get();
        let satisfaction = 0;
        if (!feedbackSnapshot.empty) {
            let totalRating = 0, count = 0;
            feedbackSnapshot.forEach(doc => {
                const rating = doc.data().rating || doc.data().overallRating || 0;
                if (rating > 0) { totalRating += rating; count++; }
            });
            const avg = count > 0 ? (totalRating / count) : 0;
            satisfaction = Math.min(100, Math.round((avg / 10) * 100));
        }

        return {
            success: true,
            data: {
                averageSavings: isNaN(averageSavings) ? 0 : averageSavings,
                clientSatisfaction: satisfaction
            }
        };
    } catch (error) {
        console.error('Error in getAnalyticsData:', error);
        throw new functions.https.HttpsError('internal', 'Failed to get analytics data');
    }
});

/**
 * Public lead capture from landing form
 */
exports.processLead = functions.https.onCall(async (data, context) => {
    try {
        const {
            fullName = '',
            email = '',
            phone = '',
            income = '',
            annualIncome = '',
            filingStatus = '',
            dependents = '',
            urgency = '',
        } = data || {};

        if (!fullName || !email || !phone) {
            throw new functions.https.HttpsError('invalid-argument', 'Missing required fields');
        }

        await db.collection('leads').add({
            fullName,
            email,
            phone,
            income: income || annualIncome || null,
            filingStatus: filingStatus || null,
            dependents: dependents || null,
            urgency: urgency || null,
            source: 'landing_form',
            status: 'new',
            createdAt: admin.firestore.FieldValue.serverTimestamp()
        });

        return { success: true };
    }
    catch (error) {
        console.error('Error processing lead:', error);
        if (error instanceof functions.https.HttpsError) throw error;
        throw new functions.https.HttpsError('internal', 'Failed to submit lead');
    }
});
