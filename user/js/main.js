// ==========================================================================
// Tax Wise Advisor - Main Landing Page JavaScript
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
    loadHeroStats();
    setupLeadCaptureForm();
});

// Load Hero Statistics from Backend
async function loadHeroStats() {
    try {
        if (!window.fb || !fb.functions) {
            console.log('Firebase functions not available');
            return;
        }

        // Load analytics data for hero stats
        const getAnalyticsData = fb.functions.httpsCallable('getAnalyticsData');
        const result = await getAnalyticsData({ type: 'public_stats' });
        
        if (result.data) {
            const stats = result.data;
            
            // Update average savings
            const averageSavingsElement = document.getElementById('averageSavings');
            if (averageSavingsElement && stats.averageSavings) {
                averageSavingsElement.textContent = `₹${stats.averageSavings.toLocaleString()}`;
            }
            
            // Update client satisfaction
            const clientSatisfactionElement = document.getElementById('clientSatisfaction');
            if (clientSatisfactionElement && stats.clientSatisfaction) {
                clientSatisfactionElement.textContent = `${stats.clientSatisfaction}%`;
            }
        }

    } catch (error) {
        console.log('Hero stats not available:', error);
        // Keep default 0 values
    }
}

// Setup Lead Capture Form
function setupLeadCaptureForm() {
    const form = document.getElementById('leadCaptureForm');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const formData = new FormData(form);
        const leadData = {
            fullName: formData.get('fullName'),
            email: formData.get('email'),
            phone: formData.get('phone'),
            income: formData.get('income'),
            filingStatus: formData.get('filingStatus'),
            timestamp: new Date()
        };

        try {
            if (!window.fb || !fb.functions) {
                alert('Service temporarily unavailable. Please try again later.');
                return;
            }

            // Submit lead to backend
            const processLead = fb.functions.httpsCallable('processLead');
            await processLead(leadData);
            
            // Show success modal
            showSuccessModal();
            form.reset();

        } catch (error) {
            console.error('Error submitting lead:', error);
            alert('There was an error submitting your request. Please try again.');
        }
    });
}

// Show success modal
function showSuccessModal() {
    const modal = document.getElementById('successModal');
    if (modal) {
        modal.style.display = 'flex';
    }
}

// Close success modal
function closeSuccessModal() {
    const modal = document.getElementById('successModal');
    if (modal) {
        modal.style.display = 'none';
    }
}

// Mobile menu toggle
const mobileMenuToggle = document.getElementById('mobileMenuToggle');
const navLinks = document.getElementById('navLinks');

if (mobileMenuToggle && navLinks) {
    mobileMenuToggle.addEventListener('click', () => {
        navLinks.classList.toggle('active');
        mobileMenuToggle.classList.toggle('active');
    });
}
