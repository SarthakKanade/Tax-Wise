// ===========================================================================
// Firebase Bootstrap for Tax Wise Advisor
// - Loads config, initializes App/Auth/Firestore/Functions/Storage
// - Exposes a stable global `window.fb` used by other scripts
// - Enables Firestore offline persistence
// ===========================================================================

(function() {
    // IMPORTANT: Replace these placeholders with your actual Firebase config
    // from Firebase Console → Project Settings → General → Your apps → Web app
    const firebaseConfig = {
        apiKey: "AIzaSyD6DbWsD9ABC2OdpHIrfuULi5A0TqcGs0E",
        authDomain: "taxwise-964ef.firebaseapp.com",
        projectId: "taxwise-964ef",
        storageBucket: "taxwise-964ef.appspot.com",
        messagingSenderId: "186815207803",
        appId: "1:186815207803:web:1bf2c360d3a813672c85de",
        measurementId: "G-WRFQWV6MXR",
        databaseURL: "https://taxwise-964ef-default-rtdb.asia-southeast1.firebasedatabase.app"
      };

    if (!window.firebase) {
        console.error('Firebase SDK not loaded. Ensure CDN scripts are included before js/firebase.js');
    }
    try {
        // Initialize Firebase
        firebase.initializeApp(firebaseConfig);

        // Use production Firebase for all operations
        // (Emulators disabled for easier development)
        
        // Make Firebase available globally
        window.firebase = firebase;
        window.fb = {
            auth: firebase.auth(),
            firestore: firebase.firestore(),
            functions: firebase.functions(),
            storage: firebase.storage ? firebase.storage() : null
        };

        console.log('Firebase initialized successfully');
    } catch (error) {
        console.error('Firebase initialization failed:', error);
        // Provide fallback
        window.fb = null;
    }

    // Only set these if Firebase initialized successfully
    const auth = window.fb ? window.fb.auth : null;
    const db = window.fb ? window.fb.firestore : null;
    const functions = window.fb ? window.fb.functions : null;
    const storage = window.fb ? window.fb.storage : null;
    const rtdb = firebase.database ? firebase.database() : null;

    // Enable offline persistence for Firestore if available
    if (db && db.enablePersistence) {
        console.log('Attempting to enable Firestore persistence...');
        db.enablePersistence({synchronizeTabs: true})
            .then(() => {
                console.log('Firestore persistence enabled successfully');
            })
            .catch((err) => {
                console.warn('Firestore persistence not enabled:', {
                    code: err.code,
                    message: err.message,
                    name: err.name,
                    stack: err.stack
                });
                
                // If persistence fails, try with the new settings API
                if (db.settings) {
                    console.log('Trying with new Firestore settings API...');
                    db.settings({
                        cache: {
                            kind: 'persistent'
                        }
                    });
                    console.log('Firestore settings updated to use persistent cache');
                }
            });
    }

    // Expose a stable global used across scripts
    window.fb = { 
        auth, 
        db, 
        functions, 
        storage, 
        rtdb,
        // Add a helper function to manually create a profile
        createProfile: async function() {
            try {
                console.log('Attempting to manually create profile...');
                const user = auth.currentUser;
                if (!user) {
                    console.error('No user is currently signed in');
                    return { success: false, error: 'No user signed in' };
                }
                
                const profileData = {
                    uid: user.uid,
                    email: user.email,
                    displayName: user.displayName || user.email.split('@')[0] || 'User',
                    photoURL: user.photoURL || '',
                    personalInfo: {
                        name: user.displayName || user.email.split('@')[0] || 'User',
                        email: user.email,
                        phone: ''
                    },
                    taxInfo: {
                        income: '',
                        filingStatus: '',
                        employmentType: ''
                    },
                    notificationPreferences: {
                        email: true,
                        sms: false,
                        push: true
                    },
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                };
                
                console.log('Creating profile with data:', profileData);
                
                // Try direct Firestore access
                const result = await db.collection('userProfiles').doc(user.uid).set(profileData);
                console.log('Profile creation result:', result);
                
                return { success: true, profile: profileData };
            } catch (error) {
                console.error('Error in createProfile:', {
                    code: error.code,
                    message: error.message,
                    name: error.name,
                    stack: error.stack
                });
                return { success: false, error: error.message };
            }
        }
    };
})();


