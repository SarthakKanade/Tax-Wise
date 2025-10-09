const functions = require('firebase-functions');
const admin = require('firebase-admin');
// ============================================================================
// BUSINESS ANALYTICS WITH DSA ALGORITHMS
// ============================================================================

/**
 * SORTED ARRAY IMPLEMENTATION FOR RFM ANALYSIS
 * Algorithm: JavaScript native sort (Timsort) - O(n log n) but highly optimized
 * Use Case: Rank customers by RFM scores for segmentation
 * Benefits: Much simpler code, better performance, easier to debug
 */
class SortedRFMArray {
    constructor() {
        this.customers = [];
    }

    // Add customer with RFM score
    // Time Complexity: O(1) - just push to array
    addCustomer(customer, rfmScore) {
        this.customers.push({
            customer: customer,
            rfmScore: rfmScore
        });
    }

    // Add multiple customers at once (batch operation)
    // Time Complexity: O(k) where k is number of customers
    addCustomers(customerArray) {
        customerArray.forEach(item => {
            this.addCustomer(item.customer, item.rfmScore);
        });
    }

    // Get sorted customers (highest RFM first)
    // Time Complexity: O(n log n) - JavaScript's native sort (Timsort)
    // Space Complexity: O(1) - sorts in place
    getTopCustomers(limit = null) {
        // Sort by RFM score in descending order (highest first)
        this.customers.sort((a, b) => b.rfmScore - a.rfmScore);
        
        // Return all customers or limited number
        return limit ? this.customers.slice(0, limit) : this.customers;
    }

    // Get customers by RFM score range
    // Time Complexity: O(n log n + k) where k is results
    getCustomersByRange(minScore, maxScore) {
        return this.getTopCustomers().filter(item => 
            item.rfmScore >= minScore && item.rfmScore <= maxScore
        );
    }

    // Get total number of customers
    // Time Complexity: O(1)
    getCount() {
        return this.customers.length;
    }

    // Clear all customers
    // Time Complexity: O(1)
    clear() {
        this.customers = [];
    }
}

/**
 * SORTED CLV ARRAY - OPTIMIZED FOR REAL-WORLD PERFORMANCE
 * Algorithm: JavaScript native sort (Timsort) - O(n log n) but highly optimized
 * Use Case: Identify highest value customers for retention strategies
 * Benefits: Simpler code, better cache performance, native optimization
 */
class SortedCLVArray {
    constructor() {
        this.customers = [];
    }

    // Add customer with CLV - O(1)
    addCustomer(customer, clv) {
        this.customers.push({ customer, clv });
    }

    // Batch add multiple customers - O(k) where k = number of customers
    addCustomers(customerArray) {
        customerArray.forEach(item => {
            this.customers.push({
                customer: item.customer,
                clv: item.clv
            });
        });
    }

    // Get top N customers by CLV - O(n log n) but very fast in practice
    getTopCustomers(n = 10) {
        // Sort by CLV descending (highest first)
        this.customers.sort((a, b) => b.clv - a.clv);
        return n ? this.customers.slice(0, n) : this.customers;
    }

    // Get customer with maximum CLV - O(n log n) but can be optimized to O(n)
    getMaxCustomer() {
        if (this.customers.length === 0) return null;
        return this.customers.reduce((max, current) => 
            current.clv > max.clv ? current : max
        );
    }

    // Get customers by CLV range - O(n log n + k)
    getCustomersByRange(minCLV, maxCLV) {
        return this.getTopCustomers().filter(item => 
            item.clv >= minCLV && item.clv <= maxCLV
        );
    }

    // Get total count - O(1)
    getCount() {
        return this.customers.length;
    }

    // Clear all customers - O(1)
    clear() {
        this.customers = [];
    }
}

/**
 * SLIDING WINDOW IMPLEMENTATION FOR NPS ANALYSIS
 * Algorithm: Sliding Window for rolling NPS calculations
 * Use Case: Track Net Promoter Score trends over time periods
 */
class SlidingWindowNPS {
    constructor(windowSize = 30) { // 30-day window
        this.windowSize = windowSize;
        this.ratings = [];
    }

    // Add rating with timestamp
    addRating(rating, timestamp) {
        this.ratings.push({ rating, timestamp });
        this.cleanOldRatings();
    }

    // Remove ratings outside window
    cleanOldRatings() {
        const cutoffTime = Date.now() - (this.windowSize * 24 * 60 * 60 * 1000);
        this.ratings = this.ratings.filter(r => r.timestamp >= cutoffTime);
    }

    // Calculate NPS for current window
    calculateNPS() {
        if (this.ratings.length === 0) return 0;

        let promoters = 0;
        let passives = 0;
        let detractors = 0;

        this.ratings.forEach(r => {
            if (r.rating >= 9) promoters++;
            else if (r.rating >= 7) passives++;
            else detractors++;
        });

        const total = this.ratings.length;
        const nps = ((promoters - detractors) / total) * 100;
        
        return {
            nps: Math.round(nps),
            promoters,
            passives,
            detractors,
            total
        };
    }

    // Get NPS trend over multiple windows
    getNPSTrend(days = 180) {
        const trend = [];
        const endTime = Date.now();
        
        for (let i = days; i >= 0; i -= this.windowSize) {
            const windowEnd = endTime - (i * 24 * 60 * 60 * 1000);
            const windowStart = windowEnd - (this.windowSize * 24 * 60 * 60 * 1000);
            
            const windowRatings = this.ratings.filter(r => 
                r.timestamp >= windowStart && r.timestamp <= windowEnd
            );

            if (windowRatings.length > 0) {
                let promoters = 0, detractors = 0;
                windowRatings.forEach(r => {
                    if (r.rating >= 9) promoters++;
                    else if (r.rating <= 6) detractors++;
                });
                
                const nps = ((promoters - detractors) / windowRatings.length) * 100;
                trend.push({
                    date: new Date(windowEnd).toISOString().split('T')[0],
                    nps: Math.round(nps),
                    responses: windowRatings.length
                });
            }
        }
        
        return trend;
    }
}

module.exports = {
    SortedRFMArray,
    SortedCLVArray,
    SlidingWindowNPS
};
