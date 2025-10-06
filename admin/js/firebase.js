// Firebase Configuration for Tax Wise Admin
const firebaseConfig = {
    apiKey: "AIzaSyD6DbWsD9ABC2OdpHIrfuULi5A0TqcGs0E",
    authDomain: "taxwise-964ef.firebaseapp.com",
    projectId: "taxwise-964ef",
    storageBucket: "taxwise-964ef.appspot.com",
    messagingSenderId: "186815207803",
    appId: "1:186815207803:web:1bf2c360d3a813672c85de",
    measurementId: "G-WRFQWV6MXR"
};

// Initialize Firebase
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
    console.log('🔥 Firebase initialized successfully for Tax Wise Admin');
} else {
    console.log('🔥 Firebase already initialized');
}

// Export for global access
window.firebaseConfig = firebaseConfig;
