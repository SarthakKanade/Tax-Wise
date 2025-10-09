/**
 * Tax Wise User Dashboard - Simplified & Unified
 * Uses unified Firebase API for all backend calls
 */

class UserDashboard {
    constructor() {
        this.api = window.TaxWiseAPI;
        this.currentUser = null;
        this.userProfile = null;
    }

    /**
     * Initialize dashboard
     */
    async init() {
        try {
            // Ensure API is initialized so auth is available
            if (this.api && !this.api.initialized) {
                await this.api.initialize();
            }

            // Wait for Firebase auth to resolve to avoid false unauthenticated state
            await new Promise((resolve) => {
                if (this.api && this.api.auth) {
                    this.api.auth.onAuthStateChanged((user) => {
                        this.currentUser = user;
                        resolve();
                    });
                } else {
                    resolve();
                }
            });

            // If we just logged in, give auth a moment to settle
            const justLoggedIn = sessionStorage.getItem('just_logged_in');
            if (justLoggedIn) {
                console.log('Just logged in, giving auth time to settle...');
                sessionStorage.removeItem('just_logged_in');
                // Wait a moment for auth to fully propagate
                await new Promise(resolve => setTimeout(resolve, 500));
                // Refresh current user
                this.currentUser = this.api.auth.currentUser;
            }

            // Redirect to simple login if not authenticated
            if (!this.currentUser) {
                console.log('No authenticated user, redirecting to login');
                window.location.href = 'login-simple.html';
                return;
            }
            
            console.log('User authenticated:', this.currentUser.email);
            
            // Load all dashboard data
            await this.loadUserProfile();
            await this.loadCreditBalance();
            await this.loadRecentActivity();
            
            // Setup event listeners
            this.setupEventListeners();
            
            console.log('Dashboard initialized successfully');
        } catch (error) {
            console.error('Dashboard initialization failed:', error);
            this.showError('Failed to load dashboard');
        }
    }

    /**
     * Load user profile
     */
    async loadUserProfile() {
        try {
            console.log('Fetching user profile from Firestore...');
            const result = await this.api.getUserProfile();
            console.log('Profile fetch result:', result);
            
            if (result && result.success) {
                console.log('Profile data received:', result.profile);
                this.userProfile = result.profile;
                this.displayUserProfile();
            } else {
                console.log('No profile found, creating default profile');
                // Try to create a default profile
                await this.createDefaultProfile();
            }
        } catch (error) {
            console.error('Error loading profile:', error);
            // Show a user-friendly error message
            this.showError('Failed to load profile. Please try again later.');
        }
    }

    /**
     * Create a default user profile
     */
    async createDefaultProfile() {
        try {
            if (!this.currentUser) {
                console.error('Cannot create profile: No current user');
                return;
            }
            
            const defaultProfile = {
                uid: this.currentUser.uid,
                email: this.currentUser.email || '',
                displayName: this.currentUser.displayName || this.currentUser.email.split('@')[0],
                photoURL: this.currentUser.photoURL || '',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                isDefaultProfile: true  // Add a flag to identify default profiles
            };
            
            console.log('Creating default profile:', defaultProfile);
            
            // Save the default profile
            await this.api.firestore.collection('users').doc(this.currentUser.uid).set(defaultProfile);
            console.log('Default profile saved to Firestore');
            
            // Update the local profile
            this.userProfile = defaultProfile;
            this.displayUserProfile();
            
        } catch (error) {
            console.error('Error creating default profile:', error);
            this.showError('Failed to create profile. Please try again.');
        }
    }

    /**
     * Display user profile
     */
    displayUserProfile() {
        if (!this.userProfile) {
            console.log('No profile data to display');
            return;
        }
        
        const profile = this.userProfile;
        console.log('Displaying profile data:', JSON.stringify(profile, null, 2));
        
        // Update profile display
        const nameElement = document.getElementById('userName');
        const emailElement = document.getElementById('userEmail');
        const avatarElement = document.getElementById('userAvatar');
        
        // Update name
        if (nameElement) {
            nameElement.textContent = profile.displayName || 'User';
        }
        
        // Update email
        if (emailElement) {
            emailElement.textContent = profile.email || '';
        }
        
        // Update avatar if available
        if (avatarElement) {
            if (profile.photoURL) {
                avatarElement.src = profile.photoURL;
                avatarElement.style.display = 'block';
            } else {
                // Show initials if no photo
                const name = profile.displayName || profile.email || 'U';
                const initials = name.charAt(0).toUpperCase();
                avatarElement.textContent = initials;
                avatarElement.style.display = 'flex';
                avatarElement.style.alignItems = 'center';
                avatarElement.style.justifyContent = 'center';
                avatarElement.style.backgroundColor = '#4a6bff';
                avatarElement.style.color = 'white';
                avatarElement.style.borderRadius = '50%';
                avatarElement.style.fontWeight = 'bold';
            }
        }

        // Update profile completion
        this.updateProfileCompletion();
    }

    /**
     * Show welcome message for new users
     */
    showWelcomeMessage() {
        const nameElement = document.getElementById('userName');
        const emailElement = document.getElementById('userEmail');
        
        if (nameElement) {
            nameElement.textContent = this.currentUser?.displayName || 'Welcome!';
        }
        
        if (emailElement) {
            emailElement.textContent = this.currentUser?.email || 'New User';
        }
    }

    /**
     * Update profile completion percentage
     */
    updateProfileCompletion() {
        const profile = this.userProfile;
        let completionScore = 0;
        let totalFields = 6;

        if (profile?.personalInfo?.name) completionScore++;
        if (profile?.personalInfo?.email) completionScore++;
        if (profile?.personalInfo?.phone) completionScore++;
        if (profile?.taxInfo?.income) completionScore++;
        if (profile?.taxInfo?.filingStatus) completionScore++;
        if (profile?.taxInfo?.employmentType) completionScore++;

        const percentage = Math.round((completionScore / totalFields) * 100);
        
        const progressBar = document.getElementById('profileProgress');
        const progressText = document.getElementById('profilePercentage');
        
        if (progressBar) {
            progressBar.style.width = `${percentage}%`;
        }
        
        if (progressText) {
            progressText.textContent = `${percentage}%`;
        }
    }

    /**
     * Load credit balance
     */
    async loadCreditBalance() {
        try {
            const result = await this.api.getCreditBalance();
            
            if (result.success) {
                const balanceElement = document.getElementById('creditBalance');
                if (balanceElement) {
                    balanceElement.textContent = result.balance || 0;
                }
            }
        } catch (error) {
            console.error('Error loading credit balance:', error);
        }
    }

    /**
     * Load recent activity (simplified)
     */
    async loadRecentActivity() {
        const activityList = document.getElementById('activityList');
        if (!activityList) return;

        // Show welcome activity for new users
        this.addActivity('Welcome to Tax Wise!', 'Your account has been created successfully');
    }

    /**
     * Add activity to the list
     */
    addActivity(title, description) {
        const activityList = document.getElementById('activityList');
        if (!activityList) return;
        
        const activityItem = document.createElement('div');
        activityItem.className = 'activity-item';
        activityItem.innerHTML = `
            <div class="activity-icon">
                <i class="fas fa-check-circle"></i>
            </div>
            <div class="activity-content">
                <h4>${title}</h4>
                <p>${description}</p>
                <span class="activity-time">Just now</span>
            </div>
        `;
        
        activityList.insertBefore(activityItem, activityList.firstChild);
    }

    /**
     * Update user profile
     */
    async updateUserProfile(formData) {
        try {
            const result = await this.api.updateUserProfile(formData);
            
            if (result.success) {
                this.addActivity('Profile Updated', 'Your profile information has been updated');
                await this.loadUserProfile(); // Refresh profile display
                return true;
            }
            
            return false;
        } catch (error) {
            console.error('Error updating profile:', error);
            return false;
        }
    }

    /**
     * Perform tax analysis
     */
    async performTaxAnalysis(analysisData) {
        try {
            // Show progress steps
            this.showAnalysisProgress();
            
            const result = await this.api.performTaxAnalysis(analysisData);
            
            if (result.success) {
                this.displayTaxResults(result);
                this.addActivity('Tax Analysis Completed', `Potential savings: ₹${result.potentialSavings?.toLocaleString()}`);
                return true;
            }
            
            return false;
        } catch (error) {
            console.error('Error performing tax analysis:', error);
            return false;
        }
    }

    /**
     * Show analysis progress
     */
    showAnalysisProgress() {
        const steps = ['step1', 'step2', 'step3'];
        const messages = [
            'Collecting information',
            'Analyzing tax scenarios', 
            'Generating recommendations'
        ];

        steps.forEach((stepId, index) => {
            setTimeout(() => {
                const stepElement = document.getElementById(stepId);
                if (stepElement) {
                    stepElement.classList.add('active');
                    stepElement.innerHTML = `<i class="fas fa-check"></i> ${messages[index]}`;
                }
            }, (index + 1) * 1000);
        });
    }

    /**
     * Display tax analysis results
     */
    displayTaxResults(results) {
        const resultsContainer = document.getElementById('taxResults');
        if (!resultsContainer) return;

        resultsContainer.innerHTML = `
            <div class="tax-results">
                <h3>Tax Analysis Results</h3>
                <div class="results-grid">
                    <div class="result-card">
                        <h4>Current Tax</h4>
                        <p class="amount">₹${results.currentTax?.toLocaleString()}</p>
                    </div>
                    <div class="result-card">
                        <h4>Optimized Tax</h4>
                        <p class="amount">₹${results.optimizedTax?.toLocaleString()}</p>
                    </div>
                    <div class="result-card highlight">
                        <h4>Potential Savings</h4>
                        <p class="amount savings">₹${results.potentialSavings?.toLocaleString()}</p>
                    </div>
                </div>
                ${this.generateRecommendationsHTML(results.recommendations)}
            </div>
        `;
    }

    /**
     * Generate recommendations HTML
     */
    generateRecommendationsHTML(recommendations) {
        if (!recommendations || recommendations.length === 0) {
            return '<p>No recommendations available.</p>';
        }

        const recommendationsHTML = recommendations.map(rec => `
            <div class="recommendation-item">
                <h5>${rec.title}</h5>
                <p>${rec.description || 'Tax saving opportunity'}</p>
                <span class="saving-amount">Save up to ₹${rec.saving?.toLocaleString()}</span>
            </div>
        `).join('');

        return `
            <div class="recommendations">
                <h4>Recommendations</h4>
                ${recommendationsHTML}
            </div>
        `;
    }

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Profile form submission
        const profileForm = document.getElementById('profileForm');
        if (profileForm) {
            profileForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                
                const formData = new FormData(profileForm);
                const profileData = {
                    personalInfo: {
                        name: formData.get('name'),
                        email: formData.get('email'),
                        phone: formData.get('phone')
                    },
                    taxInfo: {
                        income: formData.get('income'),
                        filingStatus: formData.get('filingStatus'),
                        employmentType: formData.get('employmentType')
                    }
                };

                const success = await this.updateUserProfile(profileData);
                if (success) {
                    this.showMessage('Profile updated successfully!', 'success');
                } else {
                    this.showMessage('Failed to update profile', 'error');
                }
            });
        }

        // Tax analysis form
        const taxForm = document.getElementById('taxAnalysisForm');
        if (taxForm) {
            taxForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                
                const formData = new FormData(taxForm);
                const analysisData = {
                    income: formData.get('annualIncome'),
                    age: formData.get('age'),
                    filingStatus: formData.get('filingStatus'),
                    employmentType: formData.get('employmentType')
                };

                const success = await this.performTaxAnalysis(analysisData);
                if (!success) {
                    this.showMessage('Tax analysis failed', 'error');
                }
            });
        }

        // Logout button
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', async () => {
                await this.api.signOut();
                window.location.href = 'login.html';
            });
        }
    }

    /**
     * Show message to user
     */
    showMessage(message, type = 'info') {
        const messageContainer = document.getElementById('messageContainer') || document.body;
        
        const messageElement = document.createElement('div');
        messageElement.className = `message message-${type}`;
        messageElement.textContent = message;
        
        messageContainer.appendChild(messageElement);
        
        setTimeout(() => {
            messageElement.remove();
        }, 3000);
    }

    /**
     * Show error message
     */
    showError(message) {
        this.showMessage(message, 'error');
    }
}

// Initialize dashboard when DOM is ready
document.addEventListener('DOMContentLoaded', async () => {
    const dashboard = new UserDashboard();
    await dashboard.init();
    
    // Make dashboard globally available for debugging
    window.userDashboard = dashboard;
});
