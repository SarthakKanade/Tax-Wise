const functions = require('firebase-functions');
const admin = require('firebase-admin');

// ============================================================================
// BUSINESS ANALYTICS WITH DSA ALGORITHMS
// ============================================================================

/**
 * BALANCED BST IMPLEMENTATION FOR RFM ANALYSIS
 * Algorithm: Self-balancing Binary Search Tree for customer ranking
 * Use Case: Rank customers by RFM scores for segmentation
 */
class BalancedBST {
    constructor() {
        this.root = null;
    }

    // Node structure for BST
    createNode(customer, rfmScore) {
        return {
            customer: customer,
            rfmScore: rfmScore,
            left: null,
            right: null,
            height: 1
        };
    }

    // Get height of node
    getHeight(node) {
        return node ? node.height : 0;
    }

    // Get balance factor
    getBalance(node) {
        return node ? this.getHeight(node.left) - this.getHeight(node.right) : 0;
    }

    // Right rotate for AVL balancing
    rightRotate(y) {
        const x = y.left;
        const T2 = x.right;

        x.right = y;
        y.left = T2;

        y.height = Math.max(this.getHeight(y.left), this.getHeight(y.right)) + 1;
        x.height = Math.max(this.getHeight(x.left), this.getHeight(x.right)) + 1;

        return x;
    }

    // Left rotate for AVL balancing
    leftRotate(x) {
        const y = x.right;
        const T2 = y.left;

        y.left = x;
        x.right = T2;

        x.height = Math.max(this.getHeight(x.left), this.getHeight(x.right)) + 1;
        y.height = Math.max(this.getHeight(y.left), this.getHeight(y.right)) + 1;

        return y;
    }

    // Insert customer with RFM score
    insert(node, customer, rfmScore) {
        // Standard BST insertion
        if (!node) {
            return this.createNode(customer, rfmScore);
        }

        if (rfmScore < node.rfmScore) {
            node.left = this.insert(node.left, customer, rfmScore);
        } else if (rfmScore > node.rfmScore) {
            node.right = this.insert(node.right, customer, rfmScore);
        } else {
            return node; // Equal scores, no insertion
        }

        // Update height
        node.height = 1 + Math.max(this.getHeight(node.left), this.getHeight(node.right));

        // Get balance factor
        const balance = this.getBalance(node);

        // Left Left Case
        if (balance > 1 && rfmScore < node.left.rfmScore) {
            return this.rightRotate(node);
        }

        // Right Right Case
        if (balance < -1 && rfmScore > node.right.rfmScore) {
            return this.leftRotate(node);
        }

        // Left Right Case
        if (balance > 1 && rfmScore > node.left.rfmScore) {
            node.left = this.leftRotate(node.left);
            return this.rightRotate(node);
        }

        // Right Left Case
        if (balance < -1 && rfmScore < node.right.rfmScore) {
            node.right = this.rightRotate(node.right);
            return this.leftRotate(node);
        }

        return node;
    }

    // Add customer to BST
    addCustomer(customer, rfmScore) {
        this.root = this.insert(this.root, customer, rfmScore);
    }

    // In-order traversal to get sorted customers (highest RFM first)
    getTopCustomers(node = this.root, result = []) {
        if (node) {
            this.getTopCustomers(node.right, result); // Right first for descending order
            result.push({
                customer: node.customer,
                rfmScore: node.rfmScore
            });
            this.getTopCustomers(node.left, result);
        }
        return result;
    }
}

/**
 * MAX HEAP IMPLEMENTATION FOR CLV ANALYSIS
 * Algorithm: Max Heap for customer lifetime value prioritization
 * Use Case: Identify highest value customers for retention strategies
 */
class MaxHeap {
    constructor() {
        this.heap = [];
    }

    // Get parent index
    getParentIndex(index) {
        return Math.floor((index - 1) / 2);
    }

    // Get left child index
    getLeftChildIndex(index) {
        return 2 * index + 1;
    }

    // Get right child index
    getRightChildIndex(index) {
        return 2 * index + 2;
    }

    // Swap elements
    swap(index1, index2) {
        [this.heap[index1], this.heap[index2]] = [this.heap[index2], this.heap[index1]];
    }

    // Heapify up (maintain max heap property)
    heapifyUp(index) {
        if (index === 0) return;

        const parentIndex = this.getParentIndex(index);
        if (this.heap[parentIndex].clv < this.heap[index].clv) {
            this.swap(parentIndex, index);
            this.heapifyUp(parentIndex);
        }
    }

    // Heapify down (maintain max heap property)
    heapifyDown(index) {
        const leftIndex = this.getLeftChildIndex(index);
        const rightIndex = this.getRightChildIndex(index);
        let maxIndex = index;

        if (leftIndex < this.heap.length && this.heap[leftIndex].clv > this.heap[maxIndex].clv) {
            maxIndex = leftIndex;
        }

        if (rightIndex < this.heap.length && this.heap[rightIndex].clv > this.heap[maxIndex].clv) {
            maxIndex = rightIndex;
        }

        if (maxIndex !== index) {
            this.swap(index, maxIndex);
            this.heapifyDown(maxIndex);
        }
    }

    // Insert customer with CLV
    insert(customer, clv) {
        const customerData = { customer, clv };
        this.heap.push(customerData);
        this.heapifyUp(this.heap.length - 1);
    }

    // Extract max CLV customer
    extractMax() {
        if (this.heap.length === 0) return null;
        if (this.heap.length === 1) return this.heap.pop();

        const max = this.heap[0];
        this.heap[0] = this.heap.pop();
        this.heapifyDown(0);
        return max;
    }

    // Get top N customers by CLV
    getTopCustomers(n) {
        const result = [];
        const tempHeap = [...this.heap]; // Copy for non-destructive operation

        for (let i = 0; i < Math.min(n, this.heap.length); i++) {
            const max = this.extractMax();
            if (max) result.push(max);
        }

        this.heap = tempHeap; // Restore original heap
        return result;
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
    BalancedBST,
    MaxHeap,
    SlidingWindowNPS
};
