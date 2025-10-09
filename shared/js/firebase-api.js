/**
 * Tax Wise - Unified Firebase API Client
 * Simplified for College Project
 * Connects to our unified backend functions
 */

class TaxWiseAPI {
    constructor() {
        this.functions = null;
        this.auth = null;
        this.firestore = null;
        this.initialized = false;
    }

    /**
     * Initialize Firebase connection
     */
    async initialize() {
        if (this.initialized) return;

        try {
            // Check if Firebase is available
            if (typeof firebase === 'undefined') {
                throw new Error('Firebase not loaded');
            }

            this.functions = firebase.functions();
            this.auth = firebase.auth();
            this.firestore = firebase.firestore();
            this.initialized = true;

            console.log('TaxWise API initialized successfully');
        } catch (error) {
            console.error('Failed to initialize TaxWise API:', error);
            throw error;
        }
    }

    /**
     * Call Firebase function with error handling
     */
    async callFunction(functionName, data = {}) {
        if (!this.initialized) {
            await this.initialize();
        }

        try {
            const callable = this.functions.httpsCallable(functionName);
            const result = await callable(data);
            return result.data;
        } catch (error) {
            console.error(`Error calling ${functionName}:`, error);
            throw error;
        }
    }

    // ============================================================================
    // AUTHENTICATION FUNCTIONS
    // ============================================================================

    async registerAdmin(adminData) {
        return await this.callFunction('registerAdmin', adminData);
    }

    async setAdminClaim(code) {
        return await this.callFunction('setAdminClaim', { code });
    }

    // ============================================================================
    // USER PROFILE FUNCTIONS
    // ============================================================================

    async getUserProfile() {
        console.log('getUserProfile called');
        
        if (!this.initialized) {
            console.log('Initializing Firebase...');
            await this.initialize();
        }
        
        if (!this.auth.currentUser) {
            console.error('User not authenticated');
            throw new Error('User not authenticated');
        }
        
        const userId = this.auth.currentUser.uid;
        const userEmail = this.auth.currentUser.email || '';
        const userDisplayName = this.auth.currentUser.displayName || userEmail.split('@')[0] || 'User';
        
        console.group('=== Profile Debug Info ===');
        console.log('User ID:', userId);
        console.log('User Email:', userEmail);
        console.log('Display Name:', userDisplayName);
        console.log('Is Anonymous:', this.auth.currentUser.isAnonymous);
        console.log('Auth State:', this.auth.currentUser);
        
        // Default profile structure that matches what the UI expects
        const defaultProfile = {
            uid: userId,
            email: userEmail,
            displayName: userDisplayName,
            photoURL: this.auth.currentUser.photoURL || '',
            personalInfo: {
                firstName: userDisplayName.split(' ')[0] || '',
                lastName: userDisplayName.split(' ').slice(1).join(' ') || '',
                name: userDisplayName,
                email: userEmail,
                phone: '',
                dateOfBirth: '',
                gender: '',
                address: '',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            },
            taxInfo: {
                panNumber: '',
                annualIncome: '',
                employmentType: '',
                filingStatus: 'individual',
                previousYearFiling: '',
                taxRegime: '',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            },
            investmentPreferences: {
                riskTolerance: '',
                investmentGoals: '',
                investmentHorizon: '',
                monthlyInvestment: '',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            },
            notificationPreferences: {
                notifyDeadlines: true,
                notifyInvestments: true,
                notifyServices: true,
                notifyReferrals: true,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            },
            creditBalance: 100,
            totalCreditsEarned: 100,
            totalCreditsSpent: 0,
            role: 'user',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        
        try {
            console.log('Querying userProfiles collection...');
            const userProfileRef = this.firestore.collection('userProfiles').doc(userId);
            console.log('Profile reference created:', userProfileRef.path);
            
            const userDoc = await userProfileRef.get({
                source: 'server' // Force network request
            });
            
            console.log('Profile document exists:', userDoc.exists);
            
            if (!userDoc.exists) {
                console.log('No existing profile found in userProfiles, creating new profile');
                console.log('Default profile data:', JSON.stringify(defaultProfile, null, 2));
                
                // First, try to get basic user info from the users collection
                try {
                    const basicUserDoc = await this.firestore.collection('users').doc(userId).get();
                    if (basicUserDoc.exists) {
                        const basicUserData = basicUserDoc.data();
                        // Merge basic user data with default profile
                        defaultProfile.displayName = basicUserData.displayName || defaultProfile.displayName;
                        defaultProfile.email = basicUserData.email || defaultProfile.email;
                        defaultProfile.photoURL = basicUserData.photoURL || defaultProfile.photoURL;
                        defaultProfile.personalInfo.firstName = basicUserData.personalInfo?.firstName || defaultProfile.personalInfo.firstName;
                        defaultProfile.personalInfo.lastName = basicUserData.personalInfo?.lastName || defaultProfile.personalInfo.lastName;
                        defaultProfile.personalInfo.name = basicUserData.personalInfo?.name || basicUserData.displayName || defaultProfile.personalInfo.name;
                        defaultProfile.personalInfo.email = basicUserData.personalInfo?.email || basicUserData.email || defaultProfile.personalInfo.email;
                        defaultProfile.personalInfo.phone = basicUserData.personalInfo?.phone || defaultProfile.personalInfo.phone;
                        defaultProfile.personalInfo.dateOfBirth = basicUserData.personalInfo?.dateOfBirth || defaultProfile.personalInfo.dateOfBirth;
                        defaultProfile.personalInfo.gender = basicUserData.personalInfo?.gender || defaultProfile.personalInfo.gender;
                        defaultProfile.personalInfo.address = basicUserData.personalInfo?.address || defaultProfile.personalInfo.address;
                    }
                } catch (error) {
                    console.warn('Error fetching basic user data:', error);
                }
                
                console.log('Creating new profile in userProfiles...');
                try {
                    await userProfileRef.set(defaultProfile);
                    console.log('New profile created successfully in userProfiles');
                    
                    // Verify the document was created
                    const createdDoc = await userProfileRef.get();
                    console.log('Verification - Document exists after creation:', createdDoc.exists);
                    console.log('Verification - Document data:', createdDoc.data());
                } catch (createError) {
                    console.error('Error creating profile document:', createError);
                    throw createError; // Re-throw to be caught by the outer try-catch
                }
                
                return { 
                    success: true, 
                    profile: defaultProfile,
                    isNewProfile: true
                };
            }
            
            // Get existing profile data and ensure all required fields exist
            const existingData = userDoc.data();
            const mergedProfile = {
                ...defaultProfile,
                ...existingData,
                // Ensure nested objects exist and merge them properly
                personalInfo: {
                    ...defaultProfile.personalInfo,
                    ...(existingData.personalInfo || {})
                },
                taxInfo: {
                    ...defaultProfile.taxInfo,
                    ...(existingData.taxInfo || {})
                },
                investmentPreferences: {
                    ...defaultProfile.investmentPreferences,
                    ...(existingData.investmentPreferences || {})
                },
                notificationPreferences: {
                    ...defaultProfile.notificationPreferences,
                    ...(existingData.notificationPreferences || {})
                },
                // Preserve important fields
                uid: userId,  // Ensure UID is always correct
                updatedAt: new Date().toISOString()
            };
            
            // If any required fields are missing in the existing profile, update it
            const needsUpdate = JSON.stringify(mergedProfile) !== JSON.stringify(existingData);
            if (needsUpdate) {
                console.log('Updating profile with default values for missing fields');
                await userProfileRef.set(mergedProfile, { merge: true });
            }
            
            console.log('Returning merged profile data');
            console.groupEnd();
            
            return { 
                success: true, 
                profile: mergedProfile,
                isNewProfile: false
            };
            
        } catch (error) {
            console.error('Error in getUserProfile:', {
                error: error.message,
                stack: error.stack,
                userId: userId
            });
            throw error;
        }
    }

    async updateUserProfile(profileData) {
        if (!this.initialized) {
            await this.initialize();
        }
        
        if (!this.auth.currentUser) {
            throw new Error('User not authenticated');
        }
        
        const userId = this.auth.currentUser.uid;
        const updateData = {
            ...profileData,
            updatedAt: new Date().toISOString()
        };
        
        try {
            // Update the user profile in the userProfiles collection
            const userProfileRef = this.firestore.collection('userProfiles').doc(userId);
            await userProfileRef.set(updateData, { merge: true });
            
            // Also update the basic user document in the users collection
            const basicUserUpdate = {
                displayName: profileData.personalInfo?.name || this.auth.currentUser.displayName,
                email: profileData.personalInfo?.email || this.auth.currentUser.email,
                photoURL: profileData.photoURL || this.auth.currentUser.photoURL,
                personalInfo: {
                    firstName: profileData.personalInfo?.firstName || '',
                    lastName: profileData.personalInfo?.lastName || '',
                    name: profileData.personalInfo?.name || '',
                    email: profileData.personalInfo?.email || '',
                    phone: profileData.personalInfo?.phone || '',
                    dateOfBirth: profileData.personalInfo?.dateOfBirth || '',
                    gender: profileData.personalInfo?.gender || '',
                    address: profileData.personalInfo?.address || '',
                    updatedAt: new Date().toISOString()
                },
                updatedAt: new Date().toISOString()
            };
            
            await this.firestore.collection('users').doc(userId).set(basicUserUpdate, { merge: true });
            
            // If name was updated, also update the displayName in the user's auth profile
            if (profileData.personalInfo?.name) {
                await this.auth.currentUser.updateProfile({
                    displayName: profileData.personalInfo.name
                });
            }
            
            return { 
                success: true, 
                message: 'Profile updated successfully' 
            };
        } catch (error) {
            console.error('Error updating profile:', error);
            return { 
                success: false, 
                error: error.message 
            };
        }
    }

    // ============================================================================
    // CREDIT FUNCTIONS
    // ============================================================================

    async getCreditBalance() {
        return await this.callFunction('getCreditBalance');
    }

    async purchaseCredits(credits) {
        return await this.callFunction('purchaseCredits', { credits });
    }

    async getUserCreditBalance() {
        return await this.callFunction('getUserCreditBalance');
    }

    // ============================================================================
    // ADMIN MANAGEMENT FUNCTIONS
    // ============================================================================

    async checkAndSetAdminClaims() {
        return await this.callFunction('checkAndSetAdminClaims');
    }

    async getAdminUsers() {
        return await this.callFunction('getAdminUsers');
    }

    async setAdminClaim(code) {
        return await this.callFunction('setAdminClaim', { code });
    }

    async getServicesByCategory(category) {
        return await this.callFunction('getServicesByCategory', { category });
    }

    async getServiceDetails(serviceId) {
        return await this.callFunction('getServiceDetails', { serviceId });
    }

    async initializeServices() {
        return await this.callFunction('initializeServices');
    }

    async purchaseService(serviceData) {
        return await this.callFunction('purchaseService', serviceData);
    }

    async getUserPurchasedServices() {
        return await this.callFunction('getUserPurchasedServices');
    }

    async rateService(serviceId, rating, feedback = '') {
        return await this.callFunction('rateService', { serviceId, rating, feedback });
    }

    // Admin service management functions
    async createService(service) {
        return await this.callFunction('createService', { service });
    }

    async updateService(serviceId, updates) {
        return await this.callFunction('updateService', { serviceId, updates });
    }

    async deleteService(serviceId) {
        return await this.callFunction('deleteService', { serviceId });
    }

    async populateServicesData(services = null) {
        return await this.callFunction('populateServicesData', { services });
    }

    // ============================================================================
    // TAX ANALYSIS FUNCTIONS
    // ============================================================================

    async performTaxAnalysis(analysisData) {
        return await this.callFunction('performTaxAnalysis', analysisData);
    }

    // ============================================================================
    // REFERRAL FUNCTIONS
    // ============================================================================

    async getUserReferralStats() {
        return await this.callFunction('getUserReferralStats');
    }

    async getUserReferrals(filter = {}) {
        return await this.callFunction('getUserReferrals', filter);
    }

    async getReferralLeaderboard(options = {}) {
        return await this.callFunction('getReferralLeaderboard', options);
    }

    async createReferral(referralData) {
        return await this.callFunction('createReferral', referralData);
    }

    // ============================================================================
    // DOCUMENT FUNCTIONS
    // ============================================================================

    async getUserDocuments() {
        return await this.callFunction('getUserDocuments');
    }

    // ============================================================================
    // ADMIN FUNCTIONS (Real Data Only)
    // ============================================================================

    async getSystemHealth() {
        return await this.callFunction('getSystemHealth');
    }

    async getAllUsers() {
        const result = await this.callFunction('getAllUsers');

        if (result?.success && Array.isArray(result.users)) {
            result.users = result.users.map((user) => {
                const firstName = user.firstName || '';
                const lastName = user.lastName || '';
                const displayName = user.name || `${firstName} ${lastName}`.trim() || 'Unknown User';
                const email = user.email || 'No email';

                return {
                    ...user,
                    name: displayName,
                    email,
                    firstName: firstName || displayName.split(' ')[0] || '',
                    lastName: lastName || displayName.split(' ').slice(1).join(' '),
                    basicInfo: {
                        displayName,
                        email,
                        firstName: firstName || displayName.split(' ')[0] || '',
                        lastName: lastName || displayName.split(' ').slice(1).join(' ')
                    }
                };
            });
        }

        return result;
    }

    async getDashboardAnalytics() {
        return await this.callFunction('getDashboardAnalytics');
    }

    async getGeographicDistribution() {
        return await this.callFunction('getGeographicDistribution');
    }

    async getAvailableServices() {
        return await this.callFunction('getAvailableServices');
    }

    async getMonthlyServicePurchases() {
        return await this.callFunction('getMonthlyServicePurchases');
    }

    async getAllDocuments(options = {}) {
        return await this.callFunction('getAllDocuments', options);
    }

    async getReferralPerformance() {
        return await this.callFunction('getReferralPerformance');
    }

    async getTopReferrers(options = {}) {
        return await this.callFunction('getTopReferrers', options);
    }

    // DSA Algorithm-powered Analytics Functions
    async getRFMAnalysis() {
        return await this.callFunction('getRFMAnalysis');
    }

    async getCLVAnalysis() {
        return await this.callFunction('getCLVAnalysis');
    }

    async getNPSAnalysis() {
        return await this.callFunction('getNPSAnalysis');
    }

    async getAverageRating() {
        return await this.callFunction('getAverageRating');
    }

    async getRecentReferralActivity(options = {}) {
        return await this.callFunction('getRecentReferralActivity', options);
    }

    async addCredits(userId, amount) {
        return await this.callFunction('addCredits', { userId, amount });
    }

    // ============================================================================
    // UTILITY FUNCTIONS
    // ============================================================================

    async processLead(leadData) {
        return await this.callFunction('processLead', leadData);
    }

    async submitFeedback(feedbackData) {
        return await this.callFunction('submitFeedback', feedbackData);
    }

    async getAnalyticsData(type = 'public_stats') {
        return await this.callFunction('getAnalyticsData', { type });
    }

    // ============================================================================
    // HELPER FUNCTIONS
    // ============================================================================

    /**
     * Get current user
     */
    getCurrentUser() {
        return this.auth ? this.auth.currentUser : null;
    }

    /**
     * Check if user is authenticated
     */
    isAuthenticated() {
        return this.getCurrentUser() !== null;
    }

    /**
     * Sign out user
     */
    async signOut() {
        if (this.auth) {
            await this.auth.signOut();
        }
    }

    /**
     * Show loading state
     */
    showLoading(element, message = 'Loading...') {
        if (element) {
            element.innerHTML = `<div class="loading-spinner">${message}</div>`;
        }
    }

    /**
     * Show error message
     */
    showError(element, message) {
        if (element) {
            element.innerHTML = `<div class="error-message">${message}</div>`;
        }
    }

    /**
     * Format currency
     */
    formatCurrency(amount) {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR'
        }).format(amount);
    }

    /**
     * Format date
     */
    formatDate(date) {
        if (!date) return 'N/A';
        
        if (date.toDate) {
            date = date.toDate(); // Firestore timestamp
        }
        
        return new Intl.DateTimeFormat('en-IN', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        }).format(new Date(date));
    }
}

// Create global instance
window.TaxWiseAPI = new TaxWiseAPI();

// Auto-initialize when DOM is ready
document.addEventListener('DOMContentLoaded', async () => {
    try {
        await window.TaxWiseAPI.initialize();
    } catch (error) {
        console.error('Failed to auto-initialize TaxWise API:', error);
    }
});
