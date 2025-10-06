/**
 * Tax Wise User Authentication Manager
 * Handles authentication state across all user pages
 * Prevents redirect flashing and provides smooth user experience
 */

class AuthManager {
    constructor() {
        this.user = null;
        this.authReady = false;
        this.authCallbacks = [];
        this.initPromise = null;
    }

    /**
     * Initialize authentication
     */
    async init() {
        if (this.initPromise) {
            return this.initPromise;
        }

        this.initPromise = new Promise((resolve) => {
            // Firebase Configuration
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

            // Initialize Firebase if not already done
            if (!firebase.apps.length) {
                firebase.initializeApp(firebaseConfig);
            }

            // Listen for auth state changes
            firebase.auth().onAuthStateChanged((user) => {
                console.log('Auth state changed:', user ? `User: ${user.email}` : 'No user');
                this.user = user;
                this.authReady = true;

                // Execute any pending callbacks
                this.authCallbacks.forEach(callback => {
                    try {
                        callback(user);
                    } catch (error) {
                        console.error('Error in auth callback:', error);
                    }
                });
                this.authCallbacks = [];

                resolve(user);
            });
        });

        return this.initPromise;
    }

    /**
     * Check if user is authenticated
     */
    isAuthenticated() {
        return this.user !== null;
    }

    /**
     * Get current user
     */
    getCurrentUser() {
        return this.user;
    }

    /**
     * Wait for auth to be ready and execute callback
     */
    onAuthReady(callback) {
        if (this.authReady) {
            callback(this.user);
        } else {
            this.authCallbacks.push(callback);
        }
    }

    /**
     * Require authentication for a page
     * Shows loading state while checking auth
     */
    requireAuth(options = {}) {
        const {
            redirectTo = 'login-simple.html',
            showLoading = true,
            onAuthenticated = null,
            onUnauthenticated = null
        } = options;

        // Show loading state
        if (showLoading) {
            this.showAuthLoading();
        }

        // Wait for auth to be ready
        this.onAuthReady((user) => {
            // Hide loading state
            if (showLoading) {
                this.hideAuthLoading();
            }

            if (!user) {
                console.log('User not authenticated, redirecting to:', redirectTo);
                if (onUnauthenticated) {
                    onUnauthenticated();
                } else {
                    window.location.href = redirectTo;
                }
                return;
            }

            // Check if user has admin claims (users should not have admin claims)
            user.getIdTokenResult().then(idTokenResult => {
                if (idTokenResult.claims.admin) {
                    console.log('Admin user detected, redirecting to admin portal');
                    window.location.href = '../admin/dashboard.html';
                    return;
                }

                console.log('User authenticated successfully');
                if (onAuthenticated) {
                    onAuthenticated(user);
                }
            }).catch(error => {
                console.error('Error checking user claims:', error);
                // If there's an error checking claims, still proceed
                console.log('Proceeding without admin claim check');
                if (onAuthenticated) {
                    onAuthenticated(user);
                }
            });
        });
    }

    /**
     * Show loading state while checking authentication
     */
    showAuthLoading() {
        // Create loading overlay if it doesn't exist
        if (!document.getElementById('auth-loading')) {
            const loadingOverlay = document.createElement('div');
            loadingOverlay.id = 'auth-loading';
            loadingOverlay.innerHTML = `
                <div style="
                    position: fixed;
                    top: 0;
                    left: 0;
                    width: 100%;
                    height: 100%;
                    background: rgba(15, 23, 42, 0.9);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    z-index: 9999;
                    color: white;
                    font-family: 'Inter', sans-serif;
                ">
                    <div style="text-align: center;">
                        <div style="
                            width: 40px;
                            height: 40px;
                            border: 3px solid rgba(59, 130, 246, 0.3);
                            border-top: 3px solid #3b82f6;
                            border-radius: 50%;
                            animation: spin 1s linear infinite;
                            margin: 0 auto 1rem;
                        "></div>
                        <div>Loading...</div>
                    </div>
                </div>
                <style>
                    @keyframes spin {
                        0% { transform: rotate(0deg); }
                        100% { transform: rotate(360deg); }
                    }
                </style>
            `;
            document.body.appendChild(loadingOverlay);
        }
    }

    /**
     * Hide loading state
     */
    hideAuthLoading() {
        const loadingOverlay = document.getElementById('auth-loading');
        if (loadingOverlay) {
            loadingOverlay.remove();
        }
    }

    /**
     * Sign out user
     */
    async signOut() {
        try {
            await firebase.auth().signOut();
            localStorage.removeItem('taxwise_user_session');
            console.log('User signed out successfully');
            return true;
        } catch (error) {
            console.error('Error signing out:', error);
            return false;
        }
    }

    /**
     * Update user display in navigation
     */
    updateUserDisplay(user) {
        // Update user name
        const userNameEl = document.getElementById('userName');
        if (userNameEl) {
            userNameEl.textContent = user.displayName || user.email.split('@')[0] || 'User';
        }

        // Update user avatar
        const userAvatarEl = document.getElementById('userAvatar');
        if (userAvatarEl) {
            const name = user.displayName || user.email.split('@')[0] || 'User';
            userAvatarEl.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=2563eb&color=fff`;
        }

        // Update user email if element exists
        const userEmailEl = document.getElementById('userEmail');
        if (userEmailEl) {
            userEmailEl.textContent = user.email;
        }
    }
}

// Create global auth manager instance
window.authManager = new AuthManager();

// Global logout function
function logout() {
    window.authManager.signOut().then(() => {
        window.location.href = 'login-simple.html';
    });
}

// Auto-initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.authManager.init();
    
    // Setup logout button
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }
});
