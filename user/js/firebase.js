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
        db.enablePersistence({ synchronizeTabs: true }).catch(function(err) {
            console.warn('Firestore persistence not enabled:', err && err.code);
        });
    }

    // Expose a stable global used across scripts
    window.fb = { auth, db, functions, storage, rtdb };
})();


