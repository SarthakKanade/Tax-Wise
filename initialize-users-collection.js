// Initialize Users Collection Script
// Run this in browser console or as a separate script

async function initializeUsersCollection() {
  try {
    console.log('🔥 Initializing users collection...');

    // Firebase configuration (same as in your app)
    const firebaseConfig = {
      apiKey: "AIzaSyD6DbWsD9ABC2OdpHIrfuULi5A0TqcGs0E",
      authDomain: "taxwise-964ef.firebaseapp.com",
      projectId: "taxwise-964ef",
      storageBucket: "taxwise-964ef.appspot.com",
      messagingSenderId: "186815207803",
      appId: "1:186815207803:web:1bf2c360d3a813672c85de"
    };

    // Initialize Firebase if not already done
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }

    const db = firebase.firestore();
    const auth = firebase.auth();

    console.log('✅ Firebase initialized');

    // Test Firestore connectivity
    try {
      const testRef = db.collection('test').doc('connectivity-test');
      await testRef.set({ timestamp: new Date(), test: 'Firestore connectivity test' });
      console.log('✅ Firestore connectivity confirmed');
      await testRef.delete(); // Clean up test document
    } catch (error) {
      console.error('❌ Firestore connectivity failed:', error);
      return;
    }

    // Create users collection with a sample document
    const sampleUserId = 'sample-user-' + Date.now();
    const sampleUserData = {
      uid: sampleUserId,
      email: 'sample@taxwise.com',
      displayName: 'Sample User',
      photoURL: '',
      role: 'user',
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      creditBalance: 100,
      totalCreditsEarned: 100,
      totalCreditsSpent: 0,
      personalInfo: {
        firstName: 'Sample',
        lastName: 'User',
        phone: '',
        dateOfBirth: '',
        gender: '',
        address: '',
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      },
      taxInfo: {
        annualIncome: '',
        employmentType: '',
        filingStatus: 'individual',
        panNumber: '',
        taxRegime: '',
        previousYearFiling: '',
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      },
      investmentPreferences: {
        investmentGoals: '',
        investmentHorizon: '',
        monthlyInvestment: '',
        riskTolerance: '',
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      },
      notificationPreferences: {
        notifyDeadlines: true,
        notifyInvestments: true,
        notifyReferrals: true,
        notifyServices: true,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }
    };

    console.log('📝 Creating sample user document...');
    const userRef = db.collection('users').doc(sampleUserId);
    await userRef.set(sampleUserData);

    console.log('✅ Sample user document created successfully');

    // Verify the document exists
    const doc = await userRef.get();
    if (doc.exists) {
      console.log('✅ Users collection verified with document:', doc.data().email);
      console.log('📋 Collection structure confirmed');
    } else {
      console.error('❌ Failed to create users collection');
      return;
    }

    // Clean up sample document (optional)
    console.log('🧹 Cleaning up sample document...');
    await userRef.delete();
    console.log('✅ Sample document cleaned up');

    console.log('🎉 Users collection successfully initialized!');
    console.log('📍 You can now signup users and their profiles will be stored in the users collection');

    return true;

  } catch (error) {
    console.error('❌ Error initializing users collection:', error);
    return false;
  }
}

// Auto-run if in browser console
if (typeof window !== 'undefined' && window.firebase) {
  console.log('🚀 Run this function: initializeUsersCollection()');
  window.initializeUsersCollection = initializeUsersCollection;
}
