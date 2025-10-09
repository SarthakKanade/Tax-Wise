// ===========================================================================
// Tax Wise Advisor - User-Only Authentication System
// Separate from admin authentication to prevent session conflicts
// ===========================================================================

(function() {
    const USER_SESSION_KEY = 'taxwise_user_session';
    const ADMIN_SESSION_KEY = 'taxwise_admin_session';

    function isValidEmail(email) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').toLowerCase());
    }

    async function ensureFirebase() {
        if (!window.fb || !fb.auth) {
            throw new Error('Firebase not initialized');
        }
        return fb;
    }

    // Clear admin session when user logs in
    function clearAdminSession() {
        localStorage.removeItem(ADMIN_SESSION_KEY);
        sessionStorage.removeItem(ADMIN_SESSION_KEY);
    }

    // Check if current session is admin (to prevent conflicts)
    function isCurrentSessionAdmin() {
        return localStorage.getItem(ADMIN_SESSION_KEY) || sessionStorage.getItem(ADMIN_SESSION_KEY);
    }

    async function login({ email, password }) {
        if (!isValidEmail(email) || !password) {
            throw new Error('Please provide a valid email and password');
        }

        // Clear any admin session
        clearAdminSession();

        const app = await ensureFirebase();
        let cred;
        
        try {
            // Try to sign in first
            cred = await app.auth.signInWithEmailAndPassword(email, password);
        } catch (e) {
            if (e && e.code === 'auth/user-not-found') {
                // Create new user account
                cred = await app.auth.createUserWithEmailAndPassword(email, password);
                
                // Create user document
                await app.db.collection('users').doc(cred.user.uid).set({
                    uid: cred.user.uid,
                    email: email,
                    displayName: '',
                    photoURL: cred.user.photoURL || '',
                    role: 'user',
                    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
                    creditBalance: 100,
                    totalCreditsEarned: 100,
                    totalCreditsSpent: 0,
                    personalInfo: {
                        firstName: '',
                        lastName: '',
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
                }, { merge: true });
            } else {
                throw e;
            }
        }

        // Verify this is not an admin account
        const idTokenResult = await cred.user.getIdTokenResult();
        if (idTokenResult.claims && idTokenResult.claims.admin === true) {
            await app.auth.signOut();
            throw new Error('Admin accounts cannot log in to the user portal. Please use the admin login.');
        }

        // Store user session
        const userSession = {
            email,
            role: 'user',
            loggedInAt: new Date().toISOString(),
            uid: cred.user.uid
        };
        
        localStorage.setItem(USER_SESSION_KEY, JSON.stringify(userSession));

        return userSession;
    }

    async function logout() {
        const app = await ensureFirebase();
        await app.auth.signOut();
        localStorage.removeItem(USER_SESSION_KEY);
        sessionStorage.removeItem(USER_SESSION_KEY);
    }

    function getSession() {
        // Don't return session if admin is logged in
        if (isCurrentSessionAdmin()) {
            return null;
        }

        const user = (window.fb && fb.auth) ? fb.auth.currentUser : null;
        if (!user) return null;

        const storedSession = localStorage.getItem(USER_SESSION_KEY);
        if (storedSession) {
            try {
                return JSON.parse(storedSession);
            } catch (e) {
                localStorage.removeItem(USER_SESSION_KEY);
                return null;
            }
        }

        return { email: user.email, role: 'user', loggedInAt: '' };
    }

    function isLoggedIn() {
        // Don't consider logged in if admin session exists
        if (isCurrentSessionAdmin()) {
            return false;
        }
        
        return !!(window.fb && fb.auth && fb.auth.currentUser && getSession());
    }

    async function isAdmin() {
        // Users can never be admin in this context
        return false;
    }

    function currentPathFile() {
        return window.location.pathname.split('/').pop() || 'index.html';
    }

    function getBasePath() {
        const path = window.location.pathname;
        if (path.includes('/user/')) return '../';
        if (path.includes('/admin/')) return '../';
        return './';
    }

    function redirectToLogin() {
        const currentFile = currentPathFile();
        if (currentFile !== 'login-simple.html' && currentFile !== 'signup-simple.html') {
            window.location.href = 'login-simple.html';
        }
    }

    function requireAuth(options = {}) {
        const { redirect = true } = options;
        
        if (!isLoggedIn()) {
            if (redirect) {
                redirectToLogin();
            }
            return false;
        }
        return true;
    }

    function onAuthStateChanged(callback) {
        if (!window.fb || !fb.auth) {
            console.error('Firebase not initialized');
            return;
        }

        return fb.auth.onAuthStateChanged(async (user) => {
            // Only call callback if this is not an admin session
            if (user && !isCurrentSessionAdmin()) {
                // Verify user is not admin
                try {
                    const idTokenResult = await user.getIdTokenResult();
                    if (idTokenResult.claims && idTokenResult.claims.admin === true) {
                        // This is an admin, sign out from user context
                        await fb.auth.signOut();
                        localStorage.removeItem(USER_SESSION_KEY);
                        callback(null);
                        return;
                    }
                } catch (e) {
                    console.warn('Error checking admin status:', e);
                }
            }
            
            callback(user && !isCurrentSessionAdmin() ? user : null);
        });
    }

    // Export the user auth API
    window.TaxWiseUserAuth = {
        login,
        logout,
        getSession,
        isLoggedIn,
        isAdmin,
        requireAuth,
        redirectToLogin,
        onAuthStateChanged,
        currentPathFile,
        getBasePath
    };

    console.log('User Auth initialized');
})();
