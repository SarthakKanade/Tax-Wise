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

    async getUserProfile(userId = null) {
        return await this.callFunction('getUserProfile', { userId });
    }

    async updateUserProfile(profileData) {
        return await this.callFunction('updateUserProfile', profileData);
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

    async addCredits(amount) {
        return await this.callFunction('addCredits', { amount });
    }

    // ============================================================================
    // SERVICE FUNCTIONS
    // ============================================================================

    async getAvailableServices() {
        return await this.callFunction('getAvailableServices');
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
        return await this.callFunction('getAllUsers');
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
